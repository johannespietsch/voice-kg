import React from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import type { TranscriptionSegment } from '../lib/types';

interface TranscriptCardProps {
  text: string;
  segments: TranscriptionSegment[];
  averageConfidence: number;
  onChangeText: (text: string) => void;
}

function ConfidenceBadge({ confidence }: { confidence: number }) {
  const pct = Math.round(confidence * 100);
  const color =
    confidence >= 0.85 ? '#22c55e' : confidence >= 0.7 ? '#f59e0b' : '#ef4444';
  const label =
    confidence >= 0.85 ? 'High' : confidence >= 0.7 ? 'Medium' : 'Low';

  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <View style={[styles.badgeDot, { backgroundColor: color }]} />
      <Text style={[styles.badgeText, { color }]}>
        {label} {pct}%
      </Text>
    </View>
  );
}

export function TranscriptCard({
  text,
  segments,
  averageConfidence,
  onChangeText,
}: TranscriptCardProps) {
  // Build highlighted version: words from low-confidence segments get amber bg
  const lowConfidenceWords = new Set<string>();
  segments.forEach((seg) => {
    if (seg.confidence < 0.7) {
      seg.text
        .trim()
        .split(/\s+/)
        .forEach((w) => lowConfidenceWords.add(w.toLowerCase()));
    }
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Transcript</Text>
        <ConfidenceBadge confidence={averageConfidence} />
      </View>

      {/* Editable transcript */}
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={onChangeText}
        multiline
        textAlignVertical="top"
        placeholder="Transcript will appear here..."
        placeholderTextColor="#4b5563"
        selectionColor="#6366f1"
        autoCorrect={false}
        spellCheck={false}
      />

      {/* Low-confidence word hint */}
      {lowConfidenceWords.size > 0 && averageConfidence < 0.85 && (
        <View style={styles.hint}>
          <View style={styles.hintDot} />
          <Text style={styles.hintText}>
            Some words may be inaccurate — tap to edit
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#111827',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1f2937',
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: '#9ca3af',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  badgeDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  input: {
    color: '#f9fafb',
    fontSize: 16,
    lineHeight: 24,
    minHeight: 80,
    fontFamily: undefined,
  },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#1f2937',
  },
  hintDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#f59e0b',
  },
  hintText: {
    color: '#6b7280',
    fontSize: 12,
  },
});
