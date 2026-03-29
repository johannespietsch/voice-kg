import { useState, useCallback, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, Pressable, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Audio } from 'expo-av';
import { TranscriptCard } from '../src/components/TranscriptCard';
import { EntityPills } from '../src/components/EntityPills';
import { ClassificationChips } from '../src/components/ClassificationChips';
import { Waveform } from '../src/components/Waveform';
import { fastExtractEntities, fastClassify } from '../src/services/extraction';
import { confirmAndEnqueue } from '../src/services/inngest';
import { supabase } from '../src/lib/supabase';
import type { TranscriptionSegment, EntryClassification, ExtractedEntity } from '../src/lib/types';

export default function ReviewScreen() {
  const params = useLocalSearchParams<{
    uri: string;
    transcript: string;
    averageConfidence: string;
    durationMs: string;
    segments: string;
  }>();

  let segments: TranscriptionSegment[] = [];
  try {
    segments = params.segments ? JSON.parse(params.segments) : [];
  } catch {
    // malformed segments param — fall back to empty
  }
  const averageConfidence = parseFloat(params.averageConfidence ?? '0.8');
  const durationMs = parseInt(params.durationMs ?? '0', 10);

  const [transcript, setTranscript] = useState(params.transcript ?? '');
  const [classification, setClassification] = useState<EntryClassification[]>(() =>
    fastClassify(params.transcript ?? ''),
  );
  const [entities] = useState<ExtractedEntity[]>(() =>
    fastExtractEntities(params.transcript ?? ''),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    return () => {
      sound?.unloadAsync();
    };
  }, [sound]);

  const handlePlayback = useCallback(async () => {
    if (!params.uri) return;

    if (isPlaying && sound) {
      await sound.stopAsync();
      setIsPlaying(false);
      return;
    }

    try {
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: params.uri },
        { shouldPlay: true },
      );
      setSound(newSound);
      setIsPlaying(true);
      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setIsPlaying(false);
        }
      });
    } catch (err) {
      Alert.alert('Playback Error', String(err));
    }
  }, [params.uri, isPlaying, sound]);

  const handleSave = useCallback(async () => {
    if (!transcript.trim()) {
      Alert.alert('Empty transcript', 'Please add some text before saving.');
      return;
    }

    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Not signed in', 'Please sign in to save entries.');
        return;
      }

      await confirmAndEnqueue({
        userId: user.id,
        transcript: transcript.trim(),
        audioDurationMs: durationMs,
        classification,
      });

      router.back();
    } catch (err) {
      Alert.alert('Save failed', String(err));
    } finally {
      setIsSaving(false);
    }
  }, [transcript, classification, durationMs]);

  const handleDiscard = useCallback(() => {
    Alert.alert('Discard entry?', 'This recording will be deleted.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => router.back() },
    ]);
  }, []);

  // Static metering for frozen waveform display
  const frozenMetering = segments.map((s) => -30 + s.confidence * 30);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Waveform replay */}
        <Pressable onPress={handlePlayback} style={styles.waveformRow}>
          <Waveform
            meteringValues={frozenMetering.length > 0 ? frozenMetering : Array(40).fill(-40)}
            isRecording={false}
            activeColor={isPlaying ? '#6366f1' : '#4b5563'}
          />
          <Text style={styles.playLabel}>
            {isPlaying ? '◼ Stop' : '▶ Play'}
          </Text>
        </Pressable>

        {/* Transcript */}
        <TranscriptCard
          text={transcript}
          segments={segments}
          averageConfidence={averageConfidence}
          onChangeText={setTranscript}
        />

        {/* Entities */}
        {entities.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Detected entities</Text>
            <EntityPills entities={entities} />
          </View>
        )}

        {/* Classification */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Categories</Text>
          <ClassificationChips
            selected={classification}
            onChange={setClassification}
          />
        </View>

        {/* Graph preview stub */}
        <View style={styles.graphPreview}>
          <View style={styles.graphPreviewLeft}>
            <Text style={styles.graphPreviewCount}>{entities.length}</Text>
            <Text style={styles.graphPreviewLabel}>
              {entities.length === 1 ? 'node' : 'nodes'} will be updated
            </Text>
          </View>
          <Text style={styles.graphPreviewChevron}>›</Text>
        </View>
      </ScrollView>

      {/* Action row */}
      <View style={styles.actions}>
        <Pressable style={styles.discardBtn} onPress={handleDiscard}>
          <Text style={styles.discardText}>Discard</Text>
        </Pressable>

        <Pressable
          style={[styles.saveBtn, isSaving && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.saveText}>Save to graph</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111827' },
  scroll: { flex: 1 },
  content: { padding: 20, gap: 16, paddingBottom: 32 },

  waveformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0a0a0a',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1f2937',
  },
  playLabel: { color: '#6b7280', fontSize: 13, fontWeight: '600' },

  section: { gap: 10 },
  sectionLabel: {
    color: '#6b7280',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  graphPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0a0a0a',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1f2937',
  },
  graphPreviewLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  graphPreviewCount: { color: '#6366f1', fontSize: 22, fontWeight: '700' },
  graphPreviewLabel: { color: '#9ca3af', fontSize: 14 },
  graphPreviewChevron: { color: '#4b5563', fontSize: 20 },

  actions: {
    flexDirection: 'row',
    gap: 12,
    padding: 20,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: '#1f2937',
  },
  discardBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
  },
  discardText: { color: '#9ca3af', fontSize: 15, fontWeight: '600' },
  saveBtn: {
    flex: 2,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: '#6366f1',
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
