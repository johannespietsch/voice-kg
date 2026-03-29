import React, { useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { WAVEFORM_BAR_COUNT } from '../lib/constants';

interface WaveformProps {
  meteringValues: number[];
  isRecording: boolean;
  activeColor?: string;
  inactiveColor?: string;
}

const BAR_WIDTH = 4;
const BAR_GAP = 3;
const MAX_HEIGHT = 60;
const MIN_HEIGHT = 4;

function dbToHeight(db: number): number {
  // Map -60..0 dB → MIN_HEIGHT..MAX_HEIGHT
  const clamped = Math.max(-60, Math.min(0, db));
  const normalized = (clamped + 60) / 60;
  return MIN_HEIGHT + normalized * (MAX_HEIGHT - MIN_HEIGHT);
}

interface BarProps {
  targetHeight: number;
  isActive: boolean;
  activeColor: string;
  inactiveColor: string;
}

function Bar({ targetHeight, isActive, activeColor, inactiveColor }: BarProps) {
  const heightSV = useSharedValue(targetHeight);

  useEffect(() => {
    heightSV.value = withTiming(targetHeight, {
      duration: 80,
      easing: Easing.out(Easing.quad),
    });
  }, [targetHeight]);

  const style = useAnimatedStyle(() => ({
    height: heightSV.value,
    backgroundColor: isActive ? activeColor : inactiveColor,
    opacity: isActive ? 1 : 0.45,
  }));

  return <Animated.View style={[styles.bar, style]} />;
}

export function Waveform({
  meteringValues,
  isRecording,
  activeColor = '#6366f1',
  inactiveColor = '#4b5563',
}: WaveformProps) {
  const values =
    meteringValues.length >= WAVEFORM_BAR_COUNT
      ? meteringValues.slice(-WAVEFORM_BAR_COUNT)
      : [
          ...Array(WAVEFORM_BAR_COUNT - meteringValues.length).fill(-60),
          ...meteringValues,
        ];

  const activeIndex = values.length - 1;

  return (
    <View style={styles.container}>
      {values.map((db, i) => (
        <Bar
          key={i}
          targetHeight={dbToHeight(db)}
          isActive={isRecording && i === activeIndex}
          activeColor={activeColor}
          inactiveColor={inactiveColor}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: BAR_GAP,
    height: MAX_HEIGHT + 8,
  },
  bar: {
    width: BAR_WIDTH,
    borderRadius: BAR_WIDTH / 2,
  },
});
