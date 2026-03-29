import { useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { RecordButton } from '../../src/components/RecordButton';
import { Waveform } from '../../src/components/Waveform';
import { useRecording } from '../../src/hooks/useRecording';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { useGraphStore } from '../../src/stores/graphStore';
import { supabase } from '../../src/lib/supabase';

export default function RecordScreen() {
  const { state, durationMs, meteringValues, transcriptionResult, audioUri, error,
    startRecording, stopRecording, cancelRecording } = useRecording();

  const recordMode = useSettingsStore((s) => s.recordMode);
  const whisperModelDownloaded = useSettingsStore((s) => s.whisperModelDownloaded);
  const subscribeToUpdates = useGraphStore((s) => s.subscribeToUpdates);
  const unsubscribe = useGraphStore((s) => s.unsubscribe);
  const loadRecentEntries = useGraphStore((s) => s.loadRecentEntries);
  const loadGraphStats = useGraphStore((s) => s.loadGraphStats);

  useEffect(() => {
    // Subscribe to realtime updates when user is authed
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        subscribeToUpdates(data.user.id);
        loadRecentEntries();
        loadGraphStats();
      }
    });
    return () => unsubscribe();
  }, []);

  // Navigate to review once transcription completes
  useEffect(() => {
    if (state === 'done' && transcriptionResult && audioUri) {
      router.push({
        pathname: '/review',
        params: {
          uri: audioUri,
          transcript: transcriptionResult.text,
          averageConfidence: String(transcriptionResult.averageConfidence),
          durationMs: String(transcriptionResult.durationMs),
          segments: JSON.stringify(transcriptionResult.segments),
        },
      });
    }
  }, [state, transcriptionResult, audioUri]);

  useEffect(() => {
    if (state === 'error' && error && !error.includes('15 seconds')) {
      Alert.alert('Recording Error', error);
    }
  }, [state, error]);

  const handlePressIn = useCallback(() => {
    if (recordMode === 'hold') startRecording();
  }, [recordMode, startRecording]);

  const handlePressOut = useCallback(() => {
    if (recordMode === 'hold' && state === 'recording') stopRecording();
  }, [recordMode, state, stopRecording]);

  const handlePress = useCallback(() => {
    if (recordMode === 'toggle') {
      if (state === 'idle') startRecording();
      else if (state === 'recording') stopRecording();
    }
  }, [recordMode, state, startRecording, stopRecording]);

  const isRecording = state === 'recording';
  const isProcessing = state === 'stopping' || state === 'transcribing' || state === 'requesting';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>VoiceKG</Text>
        {!whisperModelDownloaded && (
          <Text style={styles.subtitle}>Downloading speech model…</Text>
        )}
      </View>

      <View style={styles.body}>
        <Waveform
          meteringValues={meteringValues}
          isRecording={isRecording}
        />

        <View style={styles.buttonArea}>
          <RecordButton
            state={state}
            durationMs={durationMs}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            onPress={handlePress}
            mode={recordMode}
          />
        </View>

        <Text style={styles.hint}>
          {isProcessing
            ? state === 'transcribing'
              ? 'Transcribing locally…'
              : 'Processing…'
            : isRecording
            ? recordMode === 'hold'
              ? 'Release to stop'
              : 'Tap to stop'
            : recordMode === 'hold'
            ? 'Hold to record'
            : 'Tap to record'}
        </Text>

        {error && error.includes('15 seconds') && (
          <View style={styles.warnBanner}>
            <Text style={styles.warnText}>{error}</Text>
          </View>
        )}
      </View>

      {isRecording && (
        <Pressable style={styles.cancelBtn} onPress={cancelRecording}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#f9fafb',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 4,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 40,
  },
  buttonArea: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    color: '#6b7280',
    fontSize: 15,
    fontWeight: '500',
  },
  warnBanner: {
    position: 'absolute',
    bottom: 40,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#7c2d12',
    borderRadius: 8,
  },
  warnText: {
    color: '#fca5a5',
    fontSize: 13,
    fontWeight: '500',
  },
  cancelBtn: {
    margin: 24,
    alignItems: 'center',
    paddingVertical: 12,
  },
  cancelText: {
    color: '#6b7280',
    fontSize: 16,
    fontWeight: '500',
  },
});
