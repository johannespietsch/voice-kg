import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Pressable,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { supabase } from '../src/lib/supabase';

export default function AuthScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const sendMagicLink = async () => {
    if (!email.trim()) return;
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: 'voicekg://auth/callback' },
    });
    setLoading(false);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setSent(true);
    }
  };

  if (sent) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.checkmark}>✉️</Text>
          <Text style={styles.title}>Check your email</Text>
          <Text style={styles.subtitle}>
            We sent a magic link to{'\n'}
            <Text style={styles.emailHighlight}>{email}</Text>
          </Text>
          <Pressable onPress={() => setSent(false)}>
            <Text style={styles.back}>Use a different email</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.center}>
          <Text style={styles.logo}>VoiceKG</Text>
          <Text style={styles.tagline}>Your personal knowledge graph</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor="#4b5563"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            selectionColor="#6366f1"
            onSubmitEditing={sendMagicLink}
            returnKeyType="send"
          />

          <Pressable
            style={[styles.btn, (!email.trim() || loading) && styles.btnDisabled]}
            onPress={sendMagicLink}
            disabled={!email.trim() || loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.btnText}>Send magic link</Text>
            )}
          </Pressable>

          <Text style={styles.privacy}>
            No password. No tracking. Audio stays on your device.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0a' },
  kav: { flex: 1, justifyContent: 'center', gap: 48, paddingHorizontal: 28 },
  center: { alignItems: 'center', gap: 10 },
  logo: { fontSize: 36, fontWeight: '800', color: '#f9fafb', letterSpacing: -1 },
  tagline: { color: '#6b7280', fontSize: 16 },
  checkmark: { fontSize: 64, marginBottom: 8 },
  title: { color: '#f9fafb', fontSize: 24, fontWeight: '700' },
  subtitle: { color: '#9ca3af', fontSize: 16, textAlign: 'center', lineHeight: 24 },
  emailHighlight: { color: '#6366f1', fontWeight: '600' },
  back: { color: '#6b7280', fontSize: 15, marginTop: 20 },
  form: { gap: 14 },
  label: { color: '#9ca3af', fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 },
  input: {
    backgroundColor: '#111827', borderRadius: 12,
    borderWidth: 1, borderColor: '#1f2937',
    paddingHorizontal: 16, paddingVertical: 14,
    color: '#f9fafb', fontSize: 16,
  },
  btn: {
    backgroundColor: '#6366f1', borderRadius: 12,
    paddingVertical: 16, alignItems: 'center',
  },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  privacy: { color: '#4b5563', fontSize: 12, textAlign: 'center', marginTop: 4 },
});
