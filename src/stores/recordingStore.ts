import { create } from 'zustand';
import type { RecordingState, TranscriptionResult } from '../lib/types';
import { WAVEFORM_BAR_COUNT } from '../lib/constants';

interface RecordingStore {
  state: RecordingState;
  durationMs: number;
  meteringValues: number[];
  transcriptionResult: TranscriptionResult | null;
  audioUri: string | null;
  error: string | null;

  setState: (state: RecordingState) => void;
  setDurationMs: (ms: number) => void;
  pushMetering: (db: number) => void;
  setTranscriptionResult: (result: TranscriptionResult | null) => void;
  setAudioUri: (uri: string | null) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

const initialState = {
  state: 'idle' as RecordingState,
  durationMs: 0,
  meteringValues: Array(WAVEFORM_BAR_COUNT).fill(-60),
  transcriptionResult: null,
  audioUri: null,
  error: null,
};

export const useRecordingStore = create<RecordingStore>((set) => ({
  ...initialState,

  setState: (state) => set({ state }),
  setDurationMs: (durationMs) => set({ durationMs }),
  pushMetering: (db) =>
    set((prev) => ({
      meteringValues: [...prev.meteringValues.slice(1), db],
    })),
  setTranscriptionResult: (transcriptionResult) => set({ transcriptionResult }),
  setAudioUri: (audioUri) => set({ audioUri }),
  setError: (error) => set({ error }),
  reset: () => set(initialState),
}));
