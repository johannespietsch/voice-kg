import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';
import type { RecordingState } from '../lib/types';

interface RecordButtonProps {
  state: RecordingState;
  durationMs: number;
  onPressIn?: () => void;
  onPressOut?: () => void;
  onPress?: () => void;
  mode: 'hold' | 'toggle';
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function RecordButton({
  state,
  durationMs,
  onPressIn,
  onPressOut,
  onPress,
  mode,
}: RecordButtonProps) {
  const ring1Scale = useSharedValue(1);
  const ring2Scale = useSharedValue(1);
  const ring1Opacity = useSharedValue(0);
  const ring2Opacity = useSharedValue(0);
  const buttonScale = useSharedValue(1);

  const isRecording = state === 'recording';
  const isProcessing = state === 'stopping' || state === 'transcribing';

  useEffect(() => {
    if (isRecording) {
      ring1Scale.value = withRepeat(
        withSequence(
          withTiming(1.5, { duration: 1000, easing: Easing.out(Easing.ease) }),
          withTiming(1, { duration: 0 }),
        ),
        -1,
        false,
      );
      ring1Opacity.value = withRepeat(
        withSequence(
          withTiming(0.5, { duration: 200 }),
          withTiming(0, { duration: 800, easing: Easing.out(Easing.ease) }),
        ),
        -1,
        false,
      );
      ring2Scale.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 500 }),
          withTiming(1.8, { duration: 1000, easing: Easing.out(Easing.ease) }),
          withTiming(1, { duration: 0 }),
        ),
        -1,
        false,
      );
      ring2Opacity.value = withRepeat(
        withSequence(
          withTiming(0, { duration: 500 }),
          withTiming(0.3, { duration: 200 }),
          withTiming(0, { duration: 800, easing: Easing.out(Easing.ease) }),
        ),
        -1,
        false,
      );
      buttonScale.value = withTiming(1.05, { duration: 150 });
    } else {
      cancelAnimation(ring1Scale);
      cancelAnimation(ring2Scale);
      cancelAnimation(ring1Opacity);
      cancelAnimation(ring2Opacity);
      ring1Scale.value = withTiming(1, { duration: 200 });
      ring2Scale.value = withTiming(1, { duration: 200 });
      ring1Opacity.value = withTiming(0, { duration: 200 });
      ring2Opacity.value = withTiming(0, { duration: 200 });
      buttonScale.value = withTiming(1, { duration: 150 });
    }
  }, [isRecording]);

  const ring1Style = useAnimatedStyle(() => ({
    transform: [{ scale: ring1Scale.value }],
    opacity: ring1Opacity.value,
  }));

  const ring2Style = useAnimatedStyle(() => ({
    transform: [{ scale: ring2Scale.value }],
    opacity: ring2Opacity.value,
  }));

  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  const handlers =
    mode === 'hold'
      ? { onPressIn, onPressOut }
      : { onPress };

  return (
    <View style={styles.container}>
      {/* Ripple rings */}
      <Animated.View style={[styles.ring, styles.ring1, ring1Style]} />
      <Animated.View style={[styles.ring, styles.ring2, ring2Style]} />

      <Pressable {...handlers}>
        <Animated.View
          style={[
            styles.button,
            isRecording && styles.buttonRecording,
            buttonStyle,
          ]}
        >
          {isProcessing ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : isRecording ? (
            <View style={styles.stopIcon} />
          ) : (
            <MicIcon />
          )}
        </Animated.View>
      </Pressable>

      {isRecording && (
        <Text style={styles.duration}>{formatDuration(durationMs)}</Text>
      )}
    </View>
  );
}

function MicIcon() {
  return (
    <View style={styles.micContainer}>
      <View style={styles.micBody} />
      <View style={styles.micBase} />
      <View style={styles.micStand} />
    </View>
  );
}

const BUTTON_SIZE = 88;
const RING_SIZE = BUTTON_SIZE * 1.6;

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    backgroundColor: '#ef4444',
  },
  ring1: {},
  ring2: {},
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: '#1f2937',
    borderWidth: 2,
    borderColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonRecording: {
    backgroundColor: '#ef4444',
    borderColor: '#ef4444',
  },
  stopIcon: {
    width: 24,
    height: 24,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  duration: {
    marginTop: 20,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
    color: '#ef4444',
    fontWeight: '600',
    letterSpacing: 1,
  },
  micContainer: {
    alignItems: 'center',
    gap: 3,
  },
  micBody: {
    width: 18,
    height: 26,
    borderRadius: 9,
    backgroundColor: '#e5e7eb',
  },
  micBase: {
    width: 26,
    height: 12,
    borderTopLeftRadius: 13,
    borderTopRightRadius: 13,
    borderWidth: 2.5,
    borderColor: '#e5e7eb',
    borderBottomWidth: 0,
  },
  micStand: {
    width: 2.5,
    height: 6,
    backgroundColor: '#e5e7eb',
  },
});
