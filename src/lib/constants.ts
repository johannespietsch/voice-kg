export const WHISPER_MODEL_URL =
  'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin';

export const WHISPER_MODEL_FILENAME = 'ggml-whisper-turbo.bin';

export const MAX_RECORDING_DURATION_MS = 3 * 60 * 1000; // 3 minutes
export const RECORDING_WARNING_AT_MS = 2 * 60 * 1000 + 45 * 1000; // 2:45
export const METERING_INTERVAL_MS = 80;
export const WAVEFORM_BAR_COUNT = 40;

export const ENTITY_COLORS: Record<string, string> = {
  person: '#3b82f6',   // blue
  place: '#f97316',    // orange
  org: '#22c55e',      // green
  project: '#a855f7',  // purple
  event: '#ec4899',    // pink
  topic: '#8b5cf6',    // violet
  concept: '#64748b',  // slate
};

export const CLASSIFICATION_LABELS: Record<string, string> = {
  task: 'Task',
  relationship: 'Relationship',
  reflection: 'Reflection',
  finance: 'Finance',
  health: 'Health',
  work: 'Work',
  personal: 'Personal',
};

export const SIMILARITY_MERGE_THRESHOLD = 0.88;
export const SIMILARITY_FLAG_THRESHOLD = 0.72;

export const MAX_GRAPH_NODES = 150;

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
