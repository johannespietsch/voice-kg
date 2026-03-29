import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, Pressable, FlatList, Dimensions,
  ViewToken,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useSettingsStore } from '../src/stores/settingsStore';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    id: '1',
    title: 'Speak your mind',
    body: 'Press and hold to record. Your voice is transcribed entirely on-device — audio never leaves your phone.',
    emoji: '🎙️',
  },
  {
    id: '2',
    title: 'Build your graph',
    body: 'Each note extracts people, places, projects and events. Over time, a rich map of your life takes shape.',
    emoji: '🕸️',
  },
  {
    id: '3',
    title: 'Ask anything',
    body: 'Query your graph in plain language. "Who do I know at Anthropic?" or "What projects is Felix working on?"',
    emoji: '💡',
  },
];

export default function OnboardingScreen() {
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList>(null);
  const setHasCompletedOnboarding = useSettingsStore((s) => s.setHasCompletedOnboarding);
  const setNotificationsEnabled = useSettingsStore((s) => s.setNotificationsEnabled);

  const isLast = activeIndex === SLIDES.length - 1;

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems[0]) setActiveIndex(viewableItems[0].index ?? 0);
    },
  ).current;

  const next = () => {
    if (isLast) {
      finish();
    } else {
      listRef.current?.scrollToIndex({ index: activeIndex + 1, animated: true });
    }
  };

  const finish = async () => {
    // Soft-ask for notifications
    const { status } = await Notifications.requestPermissionsAsync();
    setNotificationsEnabled(status === 'granted');
    setHasCompletedOnboarding(true);
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        ref={listRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.id}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        renderItem={({ item }) => (
          <View style={styles.slide}>
            <Text style={styles.emoji}>{item.emoji}</Text>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.body}>{item.body}</Text>
          </View>
        )}
      />

      {/* Dots */}
      <View style={styles.dots}>
        {SLIDES.map((_, i) => (
          <View key={i} style={[styles.dot, i === activeIndex && styles.dotActive]} />
        ))}
      </View>

      <View style={styles.footer}>
        <Pressable style={styles.btn} onPress={next}>
          <Text style={styles.btnText}>{isLast ? 'Get started' : 'Next'}</Text>
        </Pressable>
        {!isLast && (
          <Pressable onPress={finish}>
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },
  slide: {
    width,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    gap: 24,
  },
  emoji: { fontSize: 72 },
  title: { color: '#f9fafb', fontSize: 28, fontWeight: '700', textAlign: 'center', letterSpacing: -0.5 },
  body: { color: '#9ca3af', fontSize: 17, textAlign: 'center', lineHeight: 26 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 16 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#374151' },
  dotActive: { backgroundColor: '#6366f1', width: 18 },
  footer: { paddingHorizontal: 24, paddingBottom: 32, gap: 16, alignItems: 'center' },
  btn: {
    width: '100%', paddingVertical: 16, alignItems: 'center',
    borderRadius: 14, backgroundColor: '#6366f1',
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  skip: { color: '#6b7280', fontSize: 15 },
});
