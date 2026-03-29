import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../src/lib/supabase';

/**
 * Deep-link target for magic-link auth: voicekg://auth/callback?token=...
 * Expo Router handles the deep link and renders this screen.
 */
export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{ token?: string; type?: string }>();

  useEffect(() => {
    async function handleCallback() {
      const token = params.token;
      const type = params.type ?? 'magiclink';

      if (token) {
        const { error } = await supabase.auth.verifyOtp({
          token_hash: token,
          type: type as 'magiclink',
        });
        if (error) console.error('[Auth] OTP verify failed:', error.message);
      }

      // Small delay to let session propagate
      setTimeout(() => router.replace('/(tabs)'), 300);
    }

    handleCallback();
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator color="#6366f1" size="large" />
      <Text style={styles.text}>Signing you in…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a', alignItems: 'center', justifyContent: 'center', gap: 16 },
  text: { color: '#9ca3af', fontSize: 16 },
});
