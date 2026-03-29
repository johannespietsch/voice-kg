import { useRef, useEffect, useCallback } from 'react';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { useRecordingStore } from '../stores/recordingStore';
import { transcribeAudio } from '../services/whisper';
import {
  MAX_RECORDING_DURATION_MS,
  RECORDING_WARNING_AT_MS,
  METERING_INTERVAL_MS,
} from '../lib/constants';

export function useRecording() {
  const store = useRecordingStore();
  const recordingRef = useRef<Audio.Recording | null>(null);
  const meteringIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  function clearTimers() {
    if (meteringIntervalRef.current) clearInterval(meteringIntervalRef.current);
    if (autoStopTimerRef.current) clearTimeout(autoStopTimerRef.current);
    if (warnTimerRef.current) clearTimeout(warnTimerRef.current);
  }

  const startRecording = useCallback(async () => {
    if (store.state !== 'idle') return;

    store.setState('requesting');

    // Request permission
    const { granted } = await Audio.requestPermissionsAsync();
    if (!granted) {
      store.setState('error');
      store.setError('Microphone permission denied');
      return;
    }

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync({
        ...Audio.RecordingOptionsPresets.HIGH_QUALITY,
        isMeteringEnabled: true,
      });
      await recording.startAsync();

      recordingRef.current = recording;
      startTimeRef.current = Date.now();
      store.setState('recording');
      store.setDurationMs(0);

      // Metering interval
      meteringIntervalRef.current = setInterval(async () => {
        try {
          const status = await recording.getStatusAsync();
          if (status.isRecording) {
            const db = status.metering ?? -60;
            store.pushMetering(db);
            store.setDurationMs(Date.now() - startTimeRef.current);
          }
        } catch {
          // ignore
        }
      }, METERING_INTERVAL_MS);

      // Warn at 2:45
      warnTimerRef.current = setTimeout(() => {
        store.setError('Recording will stop in 15 seconds');
      }, RECORDING_WARNING_AT_MS);

      // Auto-stop at 3 minutes
      autoStopTimerRef.current = setTimeout(() => {
        stopRecording();
      }, MAX_RECORDING_DURATION_MS);
    } catch (err) {
      // Clean up the recording if it was started
      if (recordingRef.current) {
        try {
          await recordingRef.current.stopAndUnloadAsync();
        } catch {
          // ignore cleanup errors
        }
        recordingRef.current = null;
      }
      clearTimers();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      store.setState('error');
      store.setError(String(err));
    }
  }, [store]);

  const stopRecording = useCallback(async (): Promise<string | null> => {
    if (store.state !== 'recording') return null;

    store.setState('stopping');
    clearTimers();

    const recording = recordingRef.current;
    if (!recording) {
      store.setState('error');
      return null;
    }

    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      recordingRef.current = null;

      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });

      if (!uri) {
        store.setState('error');
        store.setError('No audio file created');
        return null;
      }

      store.setAudioUri(uri);
      store.setState('transcribing');

      // Run local transcription
      const result = await transcribeAudio(uri);
      store.setTranscriptionResult(result);
      store.setState('done');

      return uri;
    } catch (err) {
      store.setState('error');
      store.setError(String(err));
      return null;
    }
  }, [store]);

  const cancelRecording = useCallback(async () => {
    clearTimers();
    const recording = recordingRef.current;
    if (recording) {
      try {
        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();
        if (uri) await FileSystem.deleteAsync(uri, { idempotent: true });
      } catch {
        // ignore
      }
      recordingRef.current = null;
    }
    await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
    store.reset();
  }, [store]);

  return {
    state: store.state,
    durationMs: store.durationMs,
    meteringValues: store.meteringValues,
    transcriptionResult: store.transcriptionResult,
    audioUri: store.audioUri,
    error: store.error,
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
