/**
 * Inngest handler — receives `entry.confirmed` events, serialises
 * per-user processing, and orchestrates extract → resolve → patterns.
 *
 * Deploy this as a Supabase Edge Function at /functions/v1/ingest.
 * Configure the Inngest dashboard to route events here.
 */
import { Inngest } from 'https://esm.sh/inngest@3';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const inngest = new Inngest({
  id: 'voice-kg',
  eventKey: Deno.env.get('INNGEST_EVENT_KEY')!,
});

export const processEntry = inngest.createFunction(
  {
    id: 'process-entry',
    concurrency: { limit: 1, key: 'event.data.user_id' },
    retries: 3,
  },
  { event: 'entry.confirmed' },
  async ({ event, step }) => {
    const { entry_id, user_id, transcript } = event.data as {
      entry_id: string;
      user_id: string;
      transcript: string;
    };

    // Step 1: Extract entities + relationships from transcript
    const extraction = await step.run('extract', async () => {
      const res = await callEdgeFunction('extract', { entry_id, user_id, transcript });
      return res;
    });

    // Step 2: Resolve entities against graph, write results
    const result = await step.run('resolve', async () => {
      return callEdgeFunction('resolve', { entry_id, user_id, extraction });
    });

    // Step 3: Check for proactive pattern triggers
    await step.run('check-patterns', async () => {
      return callEdgeFunction('patterns', { user_id });
    });

    return result;
  },
);

// Daily cron: scan for pending notifications per active user
export const dailyPatterns = inngest.createFunction(
  { id: 'daily-patterns', cron: '0 9 * * *' },
  { cron: '0 9 * * *' },
  async ({ step }) => {
    await step.run('run-patterns', async () => {
      // Fetch all user IDs with entries in last 30 days
      const res = await fetch(`${SUPABASE_URL}/rest/v1/entries?select=user_id&confirmed_at=gt.${thirtyDaysAgo()}&order=user_id`, {
        headers: {
          apikey: SERVICE_KEY,
          Authorization: `Bearer ${SERVICE_KEY}`,
          'Content-Type': 'application/json',
        },
      });
      const rows: { user_id: string }[] = await res.json();
      const userIds = [...new Set(rows.map((r) => r.user_id))];

      await Promise.all(
        userIds.map((user_id) => callEdgeFunction('patterns', { user_id })),
      );
      return { users_processed: userIds.length };
    });
  },
);

// Serve the Inngest handler
const handler = inngest.createHandler({ functions: [processEntry, dailyPatterns] });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, content-type, x-inngest-signature',
      },
    });
  }
  return handler(req);
});

async function callEdgeFunction(name: string, body: unknown): Promise<unknown> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${SERVICE_KEY}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Edge function ${name} failed ${res.status}: ${text}`);
  }
  return res.json();
}

function thirtyDaysAgo(): string {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString();
}
