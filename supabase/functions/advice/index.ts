import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Anthropic from 'https://esm.sh/@anthropic-ai/sdk@0.27.0';

const anthropic = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY')! });

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, content-type',
      },
    });
  }

  // Authenticate user from JWT
  const authHeader = req.headers.get('authorization');
  if (!authHeader) return new Response('Unauthorized', { status: 401 });

  const { data: { user }, error: authError } = await supabase.auth.getUser(
    authHeader.replace('Bearer ', ''),
  );
  if (authError || !user) return new Response('Unauthorized', { status: 401 });

  const { question } = await req.json();
  if (!question) return Response.json({ error: 'Missing question' }, { status: 400 });

  // Retrieve context: top entities, relationships, recent entries
  const [entitiesRes, relationshipsRes, entriesRes] = await Promise.all([
    supabase
      .from('entities')
      .select('name, type, properties, mention_count, last_seen_at')
      .eq('user_id', user.id)
      .order('mention_count', { ascending: false })
      .limit(30),
    supabase
      .from('relationships')
      .select('type, attributes, weight, from_entity_id, to_entity_id')
      .eq('user_id', user.id)
      .order('weight', { ascending: false })
      .limit(40),
    supabase
      .from('entries')
      .select('transcript, created_at, classification')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(15),
  ]);

  const entities = entitiesRes.data ?? [];
  const relationships = relationshipsRes.data ?? [];
  const entries = entriesRes.data ?? [];

  // Build entity name map for relationship labels
  const entityIds = new Set([
    ...relationships.map((r) => r.from_entity_id),
    ...relationships.map((r) => r.to_entity_id),
  ].filter(Boolean));

  const entityNamesRes = entityIds.size > 0
    ? await supabase.from('entities').select('id, name').in('id', [...entityIds])
    : { data: [] };
  const nameById = new Map((entityNamesRes.data ?? []).map((e: { id: string; name: string }) => [e.id, e.name]));

  const contextBlock = `Relevant entities:
${entities.map((e) => `- ${e.name} (${e.type}, mentioned ${e.mention_count}x, last seen ${e.last_seen_at?.split('T')[0] ?? 'unknown'})`).join('\n')}

Relevant relationships:
${relationships.map((r) => `- ${nameById.get(r.from_entity_id) ?? '?'} → ${r.type} → ${nameById.get(r.to_entity_id) ?? '?'} (weight: ${r.weight})`).join('\n')}

Recent entries (newest first):
${entries.map((e) => `[${e.created_at?.split('T')[0]}] ${e.transcript}`).join('\n\n')}`;

  // Stream response
  const stream = await anthropic.messages.stream({
    model: 'claude-sonnet-4-5',
    max_tokens: 1024,
    system: `You are a personal knowledge assistant with access to the user's life graph.
Answer their question using ONLY the provided context — entities, relationships, and journal entries.
Be specific, cite which entries you are drawing from, and flag when you are uncertain.
Do not hallucinate relationships or events not present in the context.
Be concise: 2–4 sentences unless more detail is clearly needed.`,
    messages: [
      {
        role: 'user',
        content: `${contextBlock}\n\nUser question: ${question}`,
      },
    ],
  });

  // Return SSE stream
  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of stream) {
          if (
            chunk.type === 'content_block_delta' &&
            chunk.delta.type === 'text_delta'
          ) {
            controller.enqueue(
              encoder.encode(`data: ${chunk.delta.text}\n\n`),
            );
          }
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      } catch (err) {
        console.error('[advice] Stream error:', err);
        controller.enqueue(
          encoder.encode(`data: [ERROR] Stream interrupted\n\n`),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Access-Control-Allow-Origin': '*',
    },
  });
});
