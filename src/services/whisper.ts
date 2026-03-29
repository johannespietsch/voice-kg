import * as FileSystem from 'expo-file-system';
import { useSettingsStore } from '../stores/settingsStore';
import type { TranscriptionResult } from '../lib/types';
import { WHISPER_MODEL_FILENAME, WHISPER_MODEL_URL } from '../lib/constants';

// whisper.rn types
interface WhisperContext {
  transcribe: (
    path: string,
    options: { language: string; translate: boolean },
  ) => Promise<WhisperResult>;
  release: () => Promise<void>;
}

interface WhisperResult {
  result: string;
  segments: Array<{
    text: string;
    t0: number;
    t1: number;
  }>;
}

let whisperContext: WhisperContext | null = null;
let initPromise: Promise<void> | null = null;

const MODEL_DIR = FileSystem.documentDirectory + 'models/';
const MODEL_PATH = MODEL_DIR + WHISPER_MODEL_FILENAME;

export async function initWhisper(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    // Ensure models directory exists
    const dirInfo = await FileSystem.getInfoAsync(MODEL_DIR);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(MODEL_DIR, { intermediates: true });
    }

    // Download model if not present
    const modelInfo = await FileSystem.getInfoAsync(MODEL_PATH);
    if (!modelInfo.exists) {
      const { setWhisperDownloadProgress, setWhisperModelDownloaded } =
        useSettingsStore.getState();

      await FileSystem.downloadAsync(WHISPER_MODEL_URL, MODEL_PATH, {
        headers: {},
        // @ts-expect-error expo-file-system types
        progressCallback: (progress: { totalBytesWritten: number; totalBytesExpectedToWrite: number }) => {
          const pct =
            progress.totalBytesExpectedToWrite > 0
              ? progress.totalBytesWritten / progress.totalBytesExpectedToWrite
              : 0;
          setWhisperDownloadProgress(pct);
        },
      });

      setWhisperDownloadProgress(1);
      setWhisperModelDownloaded(true);
    } else {
      useSettingsStore.getState().setWhisperModelDownloaded(true);
    }

    // Initialise whisper context (lazy import to avoid issues during app boot)
    try {
      const { initWhisper: initWhisperRN } = await import('whisper.rn');
      whisperContext = await initWhisperRN({ filePath: MODEL_PATH });
    } catch (err) {
      console.error('[Whisper] Failed to init context:', err);
      throw err;
    }
  })();

  return initPromise;
}

export async function transcribeAudio(uri: string): Promise<TranscriptionResult> {
  if (!whisperContext) {
    await initWhisper();
  }

  if (!whisperContext) {
    throw new Error('Whisper context not initialised');
  }

  const language = useSettingsStore.getState().sttLanguage;

  const startMs = Date.now();
  const result = await whisperContext.transcribe(uri, {
    language: language === 'auto' ? '' : language,
    translate: false,
  });
  const durationMs = Date.now() - startMs;

  const segments = result.segments.map((seg) => ({
    text: seg.text.trim(),
    start: seg.t0,
    end: seg.t1,
    // whisper.rn doesn't expose per-segment confidence; approximate from result quality
    confidence: estimateSegmentConfidence(seg.text),
  }));

  const averageConfidence =
    segments.length > 0
      ? segments.reduce((sum, s) => sum + s.confidence, 0) / segments.length
      : 0.5;

  return {
    text: result.result.trim(),
    segments,
    averageConfidence,
    durationMs,
  };
}

export async function releaseWhisper(): Promise<void> {
  if (whisperContext) {
    await whisperContext.release();
    whisperContext = null;
    initPromise = null;
  }
}

/**
 * Heuristic: proper nouns, unusual spellings, and very short segments are
 * flagged as lower confidence. In practice whisper.rn doesn't expose token
 * probabilities, so we use length as a proxy.
 */
function estimateSegmentConfidence(text: string): number {
  const words = text.trim().split(/\s+/).length;
  if (words <= 1) return 0.65;
  if (words <= 3) return 0.78;
  return 0.88;
}
