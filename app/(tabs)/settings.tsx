import React, { useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, Switch, Alert, Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { useGraphStore } from '../../src/stores/graphStore';
import { exportGraphAsJson } from '../../src/services/graph';
import { supabase } from '../../src/lib/supabase';

const STT_LANGUAGES = [
  { value: 'auto', label: 'Auto-detect' },
  { value: 'en', label: 'English' },
  { value: 'nl', label: 'Dutch' },
  { value: 'de', label: 'German' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
] as const;

export default function SettingsScreen() {
  const settings = useSettingsStore();
  const graphStats = useGraphStore((s) => s.graphStats);
  const pendingResolutions = useGraphStore((s) => s.pendingResolutions);
  const confirmResolution = useGraphStore((s) => s.confirmResolution);
  const loadPendingResolutions = useGraphStore((s) => s.loadPendingResolutions);

  React.useEffect(() => { loadPendingResolutions(); }, []);

  const handleExport = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const json = await exportGraphAsJson(user.id);
    await Share.share({ message: json, title: 'VoiceKG Export' });
  }, []);

  const handleDeleteAccount = useCallback(() => {
    Alert.alert(
      'Delete account?',
      'This will permanently delete all your entries, entities, and relationships. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            await supabase.from('relationships').delete().eq('user_id', user.id);
            await supabase.from('entry_entities').delete().neq('entry_id', '00000000-0000-0000-0000-000000000000');
            await supabase.from('entities').delete().eq('user_id', user.id);
            await supabase.from('entries').delete().eq('user_id', user.id);
            await supabase.auth.signOut();
          },
        },
      ],
    );
  }, []);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>

        {/* Record mode */}
        <Section title="Recording">
          <SegmentControl
            options={[{ value: 'toggle', label: 'Tap to toggle' }, { value: 'hold', label: 'Hold to record' }]}
            value={settings.recordMode}
            onChange={settings.setRecordMode}
          />
        </Section>

        {/* STT language */}
        <Section title="Speech language">
          {STT_LANGUAGES.map((lang) => (
            <Pressable
              key={lang.value}
              style={styles.langRow}
              onPress={() => settings.setSttLanguage(lang.value)}
            >
              <Text style={styles.langLabel}>{lang.label}</Text>
              {settings.sttLanguage === lang.value && (
                <Text style={styles.check}>✓</Text>
              )}
            </Pressable>
          ))}
        </Section>

        {/* Graph stats */}
        <Section title="Graph stats">
          <StatRow label="Entries" value={graphStats.entryCount} />
          <StatRow label="Entities" value={graphStats.entityCount} />
          <StatRow label="Relationships" value={graphStats.relationshipCount} />
        </Section>

        {/* Pending resolutions */}
        {pendingResolutions.length > 0 && (
          <Section title={`Pending (${pendingResolutions.length})`}>
            {pendingResolutions.map((r) => (
              <View key={r.id} style={styles.pendingRow}>
                <View style={styles.pendingInfo}>
                  <Text style={styles.pendingText}>
                    Is <Text style={styles.accent}>"{r.extracted_text}"</Text> the same as an existing{' '}
                    <Text style={styles.accent}>{r.extracted_type}</Text>?
                  </Text>
                  <Text style={styles.pendingScore}>
                    Similarity: {Math.round(r.similarity_score * 100)}%
                  </Text>
                </View>
                <View style={styles.pendingActions}>
                  <Pressable
                    style={[styles.resBtn, styles.resBtnMerge]}
                    onPress={() => confirmResolution(r.id, 'merge', r.candidate_entity_id)}
                  >
                    <Text style={styles.resBtnText}>Merge</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.resBtn, styles.resBtnCreate]}
                    onPress={() => confirmResolution(r.id, 'create')}
                  >
                    <Text style={styles.resBtnTextDark}>New</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </Section>
        )}

        {/* Account */}
        <Section title="Account">
          <Pressable style={styles.actionRow} onPress={handleExport}>
            <Text style={styles.actionLabel}>Export graph as JSON</Text>
            <Text style={styles.actionChevron}>›</Text>
          </Pressable>
          <Pressable
            style={styles.actionRow}
            onPress={() => supabase.auth.signOut()}
          >
            <Text style={styles.actionLabel}>Sign out</Text>
            <Text style={styles.actionChevron}>›</Text>
          </Pressable>
          <Pressable style={[styles.actionRow, styles.dangerRow]} onPress={handleDeleteAccount}>
            <Text style={styles.dangerLabel}>Delete account & data</Text>
          </Pressable>
        </Section>

        <Text style={styles.privacy}>
          🔒 Audio is never uploaded. Only confirmed transcripts leave your device.
        </Text>

      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function StatRow({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.statRow}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value.toLocaleString()}</Text>
    </View>
  );
}

function SegmentControl<T extends string>({
  options, value, onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segment}>
      {options.map((opt) => (
        <Pressable
          key={opt.value}
          style={[styles.segmentOpt, value === opt.value && styles.segmentOptActive]}
          onPress={() => onChange(opt.value)}
        >
          <Text style={[styles.segmentText, value === opt.value && styles.segmentTextActive]}>
            {opt.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },
  content: { padding: 20, gap: 24, paddingBottom: 40 },

  section: { gap: 10 },
  sectionTitle: {
    color: '#6b7280', fontSize: 11, fontWeight: '600',
    textTransform: 'uppercase', letterSpacing: 1,
  },
  sectionBody: {
    backgroundColor: '#111827', borderRadius: 12,
    borderWidth: 1, borderColor: '#1f2937', overflow: 'hidden',
  },

  segment: { flexDirection: 'row', margin: 4, gap: 4 },
  segmentOpt: {
    flex: 1, paddingVertical: 10, alignItems: 'center',
    borderRadius: 8,
  },
  segmentOptActive: { backgroundColor: '#1f2937' },
  segmentText: { color: '#6b7280', fontSize: 14, fontWeight: '500' },
  segmentTextActive: { color: '#f9fafb' },

  langRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 13,
    borderBottomWidth: 1, borderBottomColor: '#1f2937',
  },
  langLabel: { color: '#e5e7eb', fontSize: 15 },
  check: { color: '#6366f1', fontSize: 16, fontWeight: '700' },

  statRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 13,
    borderBottomWidth: 1, borderBottomColor: '#1f2937',
  },
  statLabel: { color: '#9ca3af', fontSize: 15 },
  statValue: { color: '#f9fafb', fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },

  pendingRow: {
    padding: 14, borderBottomWidth: 1, borderBottomColor: '#1f2937', gap: 10,
  },
  pendingInfo: { gap: 3 },
  pendingText: { color: '#d1d5db', fontSize: 14, lineHeight: 20 },
  pendingScore: { color: '#6b7280', fontSize: 12 },
  accent: { color: '#6366f1', fontWeight: '600' },
  pendingActions: { flexDirection: 'row', gap: 8 },
  resBtn: {
    flex: 1, paddingVertical: 8, alignItems: 'center',
    borderRadius: 8, borderWidth: 1,
  },
  resBtnMerge: { backgroundColor: '#6366f122', borderColor: '#6366f1' },
  resBtnCreate: { backgroundColor: '#1f2937', borderColor: '#374151' },
  resBtnText: { color: '#6366f1', fontSize: 13, fontWeight: '600' },
  resBtnTextDark: { color: '#9ca3af', fontSize: 13, fontWeight: '600' },

  actionRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#1f2937',
  },
  actionLabel: { color: '#e5e7eb', fontSize: 15 },
  actionChevron: { color: '#4b5563', fontSize: 18 },
  dangerRow: { borderBottomWidth: 0 },
  dangerLabel: { color: '#ef4444', fontSize: 15 },

  privacy: { color: '#4b5563', fontSize: 12, textAlign: 'center', lineHeight: 18 },
});
