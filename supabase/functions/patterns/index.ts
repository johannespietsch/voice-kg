import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

interface PatternsRequest {
  user_id: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, content-type',
      },
    });
  }

  try {
    const { user_id }: PatternsRequest = await req.json();
    const now = new Date();
    const notifications: string[] = [];

    // 1. Pending tasks with deadline in the past or within 24h
    const { data: taskEntries } = await supabase
      .from('entries')
      .select('transcript, created_at')
      .eq('user_id', user_id)
      .contains('classification', ['task'])
      .gte('created_at', sevenDaysAgo())
      .order('created_at', { ascending: false })
      .limit(20);

    if (taskEntries && taskEntries.length > 0) {
      // Simple heuristic: entries with "by", "deadline", "due" keywords
      const urgentTasks = taskEntries.filter((e) =>
        /\b(deadline|due|by tomorrow|by today|overdue)\b/i.test(e.transcript),
      );
      if (urgentTasks.length > 0) {
        notifications.push(`You have ${urgentTasks.length} task${urgentTasks.length > 1 ? 's' : ''} that may need attention`);
      }
    }

    // 2. Relationship cadence — people not mentioned in >14 days
    const { data: recentPersonMentions } = await supabase
      .from('entities')
      .select('name, last_seen_at, mention_count')
      .eq('user_id', user_id)
      .eq('type', 'person')
      .gte('mention_count', 3)  // only frequent contacts
      .lt('last_seen_at', fourteenDaysAgo())
      .order('mention_count', { ascending: false })
      .limit(3);

    if (recentPersonMentions && recentPersonMentions.length > 0) {
      const name = recentPersonMentions[0].name;
      const days = Math.floor(
        (now.getTime() - new Date(recentPersonMentions[0].last_seen_at).getTime()) /
          (1000 * 60 * 60 * 24),
      );
      notifications.push(`You haven't mentioned ${name} in ${days} days`);
    }

    // 3. Recurring themes — topics appearing in ≥3 entries in past 7 days
    const { data: recentTopics } = await supabase
      .from('entities')
      .select('name, mention_count, last_seen_at')
      .eq('user_id', user_id)
      .eq('type', 'topic')
      .gte('last_seen_at', sevenDaysAgo())
      .order('mention_count', { ascending: false })
      .limit(5);

    const frequentTopics = (recentTopics ?? []).filter((t) => t.mention_count >= 3);
    if (frequentTopics.length > 0) {
      notifications.push(
        `"${frequentTopics[0].name}" keeps coming up — you've mentioned it ${frequentTopics[0].mention_count} times this week`,
      );
    }

    // Send push notifications via Expo
    if (notifications.length > 0) {
      const pushToken = await getPushToken(user_id);
      if (pushToken) {
        await Promise.allSettled(
          notifications.map((body) =>
            fetch(EXPO_PUSH_URL, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                to: pushToken,
                title: 'VoiceKG',
                body,
                data: { screen: 'advice' },
              }),
            }),
          ),
        );
      }
    }

    return Response.json({ user_id, notifications_sent: notifications.length, notifications });
  } catch (err) {
    console.error('[patterns] Error:', err);
    return Response.json({ error: String(err) }, { status: 500 });
  }
});

async function getPushToken(userId: string): Promise<string | null> {
  // Push tokens stored in user metadata (set by client on notification permission grant)
  const { data } = await supabase.auth.admin.getUserById(userId);
  return (data?.user?.user_metadata?.expo_push_token as string) ?? null;
}

function sevenDaysAgo(): string {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString();
}

function fourteenDaysAgo(): string {
  const d = new Date();
  d.setDate(d.getDate() - 14);
  return d.toISOString();
}
