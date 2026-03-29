import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { ENTITY_COLORS } from '../lib/constants';
import type { ExtractedEntity, EntityType } from '../lib/types';

interface EntityPillsProps {
  entities: ExtractedEntity[];
  scrollable?: boolean;
}

export function EntityPills({ entities, scrollable = true }: EntityPillsProps) {
  if (entities.length === 0) return null;

  const pills = entities.map((entity, i) => (
    <EntityPill key={`${entity.text}-${i}`} entity={entity} />
  ));

  if (scrollable) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {pills}
      </ScrollView>
    );
  }

  return <View style={styles.wrap}>{pills}</View>;
}

interface EntityPillProps {
  entity: ExtractedEntity;
}

function EntityPill({ entity }: EntityPillProps) {
  const color = ENTITY_COLORS[entity.type as EntityType] ?? '#64748b';

  return (
    <View style={[styles.pill, { borderColor: color }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.label} numberOfLines={1}>
        {entity.text}
      </Text>
      <Text style={[styles.type, { color }]}>{entity.type}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 4,
    gap: 8,
    flexDirection: 'row',
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    color: '#e5e7eb',
    fontSize: 13,
    fontWeight: '500',
    maxWidth: 120,
  },
  type: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});
