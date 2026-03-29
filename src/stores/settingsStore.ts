import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

type RecordMode = 'hold' | 'toggle';
type STTLanguage = 'auto' | 'en' | 'nl' | 'de' | 'es' | 'fr';

interface SettingsStore {
  recordMode: RecordMode;
  sttLanguage: STTLanguage;
  notificationsEnabled: boolean;
  whisperModelDownloaded: boolean;
  whisperDownloadProgress: number; // 0–1
  hasCompletedOnboarding: boolean;

  setRecordMode: (mode: RecordMode) => void;
  setSttLanguage: (lang: STTLanguage) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setWhisperModelDownloaded: (downloaded: boolean) => void;
  setWhisperDownloadProgress: (progress: number) => void;
  setHasCompletedOnboarding: (completed: boolean) => void;
  loadFromStorage: () => Promise<void>;
}

const STORAGE_KEY = 'voicekg_settings';

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  recordMode: 'toggle',
  sttLanguage: 'auto',
  notificationsEnabled: false,
  whisperModelDownloaded: false,
  whisperDownloadProgress: 0,
  hasCompletedOnboarding: false,

  setRecordMode: (recordMode) => {
    set({ recordMode });
    saveSettings(get());
  },
  setSttLanguage: (sttLanguage) => {
    set({ sttLanguage });
    saveSettings(get());
  },
  setNotificationsEnabled: (notificationsEnabled) => {
    set({ notificationsEnabled });
    saveSettings(get());
  },
  setWhisperModelDownloaded: (whisperModelDownloaded) => {
    set({ whisperModelDownloaded });
    saveSettings(get());
  },
  setWhisperDownloadProgress: (whisperDownloadProgress) => {
    set({ whisperDownloadProgress });
  },
  setHasCompletedOnboarding: (hasCompletedOnboarding) => {
    set({ hasCompletedOnboarding });
    saveSettings(get());
  },
  loadFromStorage: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        set({
          recordMode: saved.recordMode ?? 'toggle',
          sttLanguage: saved.sttLanguage ?? 'auto',
          notificationsEnabled: saved.notificationsEnabled ?? false,
          whisperModelDownloaded: saved.whisperModelDownloaded ?? false,
          hasCompletedOnboarding: saved.hasCompletedOnboarding ?? false,
        });
      }
    } catch {
      // ignore storage errors
    }
  },
}));

async function saveSettings(state: SettingsStore) {
  try {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        recordMode: state.recordMode,
        sttLanguage: state.sttLanguage,
        notificationsEnabled: state.notificationsEnabled,
        whisperModelDownloaded: state.whisperModelDownloaded,
        hasCompletedOnboarding: state.hasCompletedOnboarding,
      }),
    );
  } catch {
    // ignore
  }
}
