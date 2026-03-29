import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, ScrollView,
  Modal, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { useGraphStore } from '../../src/stores/graphStore';
import { EntityPills } from '../../src/components/EntityPills';
import { ENTITY_COLORS, MAX_GRAPH_NODES } from '../../src/lib/constants';
import type { Entity, Entry } from '../../src/lib/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRAPH_HEIGHT = 340;

// ─── Minimal force-sim positions ────────────────────────────────────────────

interface NodePos {
  id: string;
  x: number;
  y: number;
  entity: Entity;
}

function buildLayout(entities: Entity[]): NodePos[] {
  const nodes = entities.slice(0, MAX_GRAPH_NODES);
  const cx = SCREEN_WIDTH / 2;
  const cy = GRAPH_HEIGHT / 2;
  const r = Math.min(cx, cy) - 30;

  return nodes.map((entity, i) => {
    const angle = (2 * Math.PI * i) / nodes.length;
    const spread = 0.3 + 0.7 * (entity.mention_count / Math.max(1, nodes[0].mention_count));
    return {
      id: entity.id,
      x: cx + r * spread * Math.cos(angle),
      y: cy + r * spread * Math.sin(angle),
      entity,
    };
  });
}

// ─── Graph tab ───────────────────────────────────────────────────────────────

function GraphView() {
  const entities = useGraphStore((s) => s.entities);
  const relationships = useGraphStore((s) => s.relationships);
  const [selected, setSelected] = useState<Entity | null>(null);

  const layout = buildLayout(entities);
  const posById = new Map(layout.map((n) => [n.id, n]));

  const edges = relationships.slice(0, 200).flatMap((rel) => {
    const from = posById.get(rel.from_entity_id ?? '');
    const to = posById.get(rel.to_entity_id ?? '');
    if (!from || !to) return [];
    return [{ rel, from, to }];
  });

  return (
    <View style={{ flex: 1 }}>
      <Svg width={SCREEN_WIDTH} height={GRAPH_HEIGHT}>
        {edges.map(({ rel, from, to }) => (
          <Line
            key={rel.id}
            x1={from.x} y1={from.y}
            x2={to.x} y2={to.y}
            stroke="#1f2937"
            strokeWidth={Math.min(3, rel.weight)}
          />
        ))}
        {layout.map((node) => {
          const color = ENTITY_COLORS[node.entity.type] ?? '#64748b';
          const radius = 6 + Math.min(12, node.entity.mention_count * 1.5);
          return (
            <React.Fragment key={node.id}>
              <Circle
                cx={node.x} cy={node.y} r={radius}
                fill={color + '33'}
                stroke={color}
                strokeWidth={1.5}
                onPress={() => setSelected(node.entity)}
              />
              {radius > 10 && (
                <SvgText
                  x={node.x} y={node.y + radius + 10}
                  fontSize={9}
                  fill="#6b7280"
                  textAnchor="middle"
                >
                  {node.entity.name.slice(0, 12)}
                </SvgText>
              )}
            </React.Fragment>
          );
        })}
      </Svg>

      {entities.length === 0 && (
        <View style={styles.emptyGraph}>
          <Text style={styles.emptyText}>
            Record a voice note to start building your graph
          </Text>
        </View>
      )}

      {selected && (
        <EntitySheet entity={selected} onClose={() => setSelected(null)} />
      )}
    </View>
  );
}

// ─── Entity detail sheet ─────────────────────────────────────────────────────

function EntitySheet({ entity, onClose }: { entity: Entity; onClose: () => void }) {
  const relationships = useGraphStore((s) => s.relationships);
  const entities = useGraphStore((s) => s.entities);
  const color = ENTITY_COLORS[entity.type] ?? '#64748b';

  const connected = relationships
    .filter((r) => r.from_entity_id === entity.id || r.to_entity_id === entity.id)
    .slice(0, 10);

  const entityById = new Map(entities.map((e) => [e.id, e]));

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.sheetHandle} />
        <View style={styles.sheetHeader}>
          <View>
            <Text style={[styles.sheetName, { color }]}>{entity.name}</Text>
            <Text style={styles.sheetType}>{entity.type} · {entity.mention_count} mentions</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>✕</Text>
          </Pressable>
        </View>

        <ScrollView style={styles.sheetBody} showsVerticalScrollIndicator={false}>
          {Object.keys(entity.properties).length > 0 && (
            <View style={styles.sheetSection}>
              <Text style={styles.sheetSectionLabel}>Properties</Text>
              {Object.entries(entity.properties).map(([k, v]) => (
                <View key={k} style={styles.propRow}>
                  <Text style={styles.propKey}>{k}</Text>
                  <Text style={styles.propValue}>{String(v)}</Text>
                </View>
              ))}
            </View>
          )}

          {connected.length > 0 && (
            <View style={styles.sheetSection}>
              <Text style={styles.sheetSectionLabel}>Relationships</Text>
              {connected.map((rel) => {
                const otherId =
                  rel.from_entity_id === entity.id ? rel.to_entity_id : rel.from_entity_id;
                const other = entityById.get(otherId ?? '');
                return (
                  <View key={rel.id} style={styles.relRow}>
                    <Text style={styles.relType}>{rel.type}</Text>
                    <Text style={styles.relTarget}>{other?.name ?? '?'}</Text>
                    <Text style={styles.relWeight}>×{rel.weight}</Text>
                  </View>
                );
              })}
            </View>
          )}

          {entity.aliases.length > 0 && (
            <View style={styles.sheetSection}>
              <Text style={styles.sheetSectionLabel}>Also known as</Text>
              <Text style={styles.aliasText}>{entity.aliases.join(', ')}</Text>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─── Recent tab ───────────────────────────────────────────────────────────────

function RecentView() {
  const entries = useGraphStore((s) => s.recentEntries);
  const loadRecentEntries = useGraphStore((s) => s.loadRecentEntries);

  useEffect(() => { loadRecentEntries(); }, []);

  const renderEntry = useCallback(({ item }: { item: Entry }) => (
    <EntryRow entry={item} />
  ), []);

  if (entries.length === 0) {
    return (
      <View style={styles.emptyList}>
        <Text style={styles.emptyText}>No entries yet. Start recording!</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={entries}
      keyExtractor={(e) => e.id}
      renderItem={renderEntry}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
    />
  );
}

function EntryRow({ entry }: { entry: Entry }) {
  const [expanded, setExpanded] = useState(false);
  const date = new Date(entry.created_at).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });

  return (
    <Pressable style={styles.entryCard} onPress={() => setExpanded((v) => !v)}>
      <View style={styles.entryHeader}>
        <Text style={styles.entryDate}>{date}</Text>
        {entry.classification?.length > 0 && (
          <View style={styles.clsBadge}>
            <Text style={styles.clsBadgeText}>{entry.classification[0]}</Text>
          </View>
        )}
      </View>
      <Text
        style={styles.entryText}
        numberOfLines={expanded ? undefined : 2}
      >
        {entry.transcript}
      </Text>
    </Pressable>
  );
}

// ─── Main screen ─────────────────────────────────────────────────────────────

import React from 'react';

export default function GraphScreen() {
  const [tab, setTab] = useState<'recent' | 'graph'>('recent');
  const loadEntities = useGraphStore((s) => s.loadEntities);
  const loadRelationships = useGraphStore((s) => s.loadRelationships);

  useEffect(() => {
    loadEntities();
    loadRelationships();
  }, []);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.tabs}>
        {(['recent', 'graph'] as const).map((t) => (
          <Pressable
            key={t}
            style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'recent' ? 'Recent' : 'Graph'}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'recent' ? <RecentView /> : <GraphView />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#1f2937' },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: '#6366f1' },
  tabText: { color: '#6b7280', fontSize: 15, fontWeight: '600' },
  tabTextActive: { color: '#6366f1' },

  list: { padding: 16, gap: 12 },
  entryCard: {
    backgroundColor: '#111827', borderRadius: 12,
    borderWidth: 1, borderColor: '#1f2937', padding: 14, gap: 8,
  },
  entryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  entryDate: { color: '#6b7280', fontSize: 12, fontWeight: '500' },
  entryText: { color: '#d1d5db', fontSize: 14, lineHeight: 20 },
  clsBadge: {
    paddingHorizontal: 8, paddingVertical: 2,
    backgroundColor: '#1f2937', borderRadius: 8,
  },
  clsBadgeText: { color: '#9ca3af', fontSize: 11, fontWeight: '600' },

  emptyList: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyGraph: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#6b7280', fontSize: 15, textAlign: 'center', paddingHorizontal: 40 },

  // Entity sheet
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    backgroundColor: '#111827', borderTopLeftRadius: 20, borderTopRightRadius: 20,
    maxHeight: '60%', paddingBottom: 32,
  },
  sheetHandle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: '#374151',
    alignSelf: 'center', marginTop: 10, marginBottom: 4,
  },
  sheetHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    paddingHorizontal: 20, paddingVertical: 12,
  },
  sheetName: { fontSize: 20, fontWeight: '700' },
  sheetType: { color: '#6b7280', fontSize: 13, marginTop: 2 },
  closeBtn: { padding: 4 },
  closeBtnText: { color: '#6b7280', fontSize: 18 },
  sheetBody: { paddingHorizontal: 20 },
  sheetSection: { marginBottom: 20 },
  sheetSectionLabel: {
    color: '#6b7280', fontSize: 11, fontWeight: '600',
    textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8,
  },
  propRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  propKey: { color: '#9ca3af', fontSize: 14 },
  propValue: { color: '#e5e7eb', fontSize: 14, fontWeight: '500' },
  relRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#1f2937',
  },
  relType: { color: '#6366f1', fontSize: 12, fontWeight: '600', flex: 1 },
  relTarget: { color: '#e5e7eb', fontSize: 14, flex: 1 },
  relWeight: { color: '#6b7280', fontSize: 12 },
  aliasText: { color: '#9ca3af', fontSize: 14 },
});
