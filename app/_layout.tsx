import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { router, useSegments } from 'expo-router';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../src/lib/supabase';
import { useSettingsStore } from '../src/stores/settingsStore';
import { initWhisper } from '../src/services/whisper';

function AuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const hasCompletedOnboarding = useSettingsStore((s) => s.hasCompletedOnboarding);
  const segments = useSegments();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session === undefined) return; // still loading

    const inAuthGroup = segments[0] === 'auth';
    const inOnboarding = segments[0] === 'onboarding';

    if (!session && !inAuthGroup) {
      router.replace('/auth');
    } else if (session && !hasCompletedOnboarding && !inOnboarding) {
      router.replace('/onboarding');
    } else if (session && hasCompletedOnboarding && (inAuthGroup || inOnboarding)) {
      router.replace('/(tabs)');
    }
  }, [session, segments, hasCompletedOnboarding]);

  return <>{children}</>;
}

export default function RootLayout() {
  const loadFromStorage = useSettingsStore((s) => s.loadFromStorage);

  useEffect(() => {
    loadFromStorage();
    initWhisper().catch((err) => console.warn('[App] Whisper pre-init failed:', err));
  }, []);

  return (
    <GestureHandlerRootView style={[{ flex: 1 }] as never}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <AuthGate>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: '#0a0a0a' },
              headerTintColor: '#f9fafb',
              contentStyle: { backgroundColor: '#0a0a0a' },
              headerShadowVisible: false,
              animation: 'fade',
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="auth" options={{ headerShown: false }} />
            <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
            <Stack.Screen name="onboarding" options={{ headerShown: false }} />
            <Stack.Screen
              name="review"
              options={{
                presentation: 'modal',
                title: 'Review',
                headerStyle: { backgroundColor: '#111827' },
                headerTintColor: '#f9fafb',
                headerShadowVisible: false,
              }}
            />
            <Stack.Screen
              name="advice"
              options={{ title: 'Ask your graph', headerBackTitle: '' }}
            />
          </Stack>
        </AuthGate>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
