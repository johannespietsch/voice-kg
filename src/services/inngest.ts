import { supabase } from '../lib/supabase';

const INNGEST_EVENT_KEY = process.env.INNGEST_EVENT_KEY ?? '';
const INNGEST_BASE_URL = 'https://inn.gs/e';

/**
 * Send an event to Inngest from the React Native client.
 * Called immediately after the user confirms an entry.
 */
export async function sendEntryConfirmedEvent(params: {
  entryId: string;
  userId: string;
  transcript: string;
  classification: string[];
}): Promise<void> {
  if (!INNGEST_EVENT_KEY) {
    console.warn('[Inngest] No event key configured — skipping event');
    return;
  }

  const response = await fetch(`${INNGEST_BASE_URL}/${INNGEST_EVENT_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'entry.confirmed',
      data: {
        entry_id: params.entryId,
        user_id: params.userId,
        transcript: params.transcript,
        classification: params.classification,
      },
    }),
  });

  if (!response.ok) {
    console.error('[Inngest] Event send failed:', response.status, await response.text());
  }
}

/**
 * Store the entry first, then fire-and-forget the Inngest event.
 * Returns the created entry id.
 */
export async function confirmAndEnqueue(params: {
  userId: string;
  transcript: string;
  audioDurationMs: number;
  classification: string[];
}): Promise<string> {
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from('entries')
    .insert({
      user_id: params.userId,
      transcript: params.transcript,
      audio_duration_ms: params.audioDurationMs,
      classification: params.classification as never,
      confirmed_at: now,
    })
    .select('id')
    .single();

  if (error) throw error;

  // Fire-and-forget — user is not blocked on this
  sendEntryConfirmedEvent({
    entryId: data.id,
    userId: params.userId,
    transcript: params.transcript,
    classification: params.classification,
  }).catch((err) => console.error('[Inngest] Enqueue error:', err));

  return data.id;
}
