import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { CLASSIFICATION_LABELS } from '../lib/constants';
import type { EntryClassification } from '../lib/types';

interface ClassificationChipsProps {
  selected: EntryClassification[];
  onChange: (selected: EntryClassification[]) => void;
}

const ALL: EntryClassification[] = [
  'task', 'relationship', 'reflection', 'finance', 'health', 'work', 'personal',
];

const CHIP_COLORS: Record<EntryClassification, string> = {
  task: '#f59e0b',
  relationship: '#3b82f6',
  reflection: '#8b5cf6',
  finance: '#22c55e',
  health: '#ec4899',
  work: '#6366f1',
  personal: '#64748b',
};

export function ClassificationChips({ selected, onChange }: ClassificationChipsProps) {
  function toggle(cls: EntryClassification) {
    if (selected.includes(cls)) {
      onChange(selected.filter((c) => c !== cls));
    } else {
      onChange([...selected, cls]);
    }
  }

  return (
    <View style={styles.container}>
      {ALL.map((cls) => {
        const isSelected = selected.includes(cls);
        const color = CHIP_COLORS[cls];
        return (
          <Pressable
            key={cls}
            onPress={() => toggle(cls)}
            style={[
              styles.chip,
              isSelected && { backgroundColor: color + '22', borderColor: color },
            ]}
          >
            <Text
              style={[
                styles.label,
                isSelected && { color },
              ]}
            >
              {CLASSIFICATION_LABELS[cls]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#374151',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  label: {
    fontSize: 13,
    color: '#6b7280',
    fontWeight: '500',
  },
});
