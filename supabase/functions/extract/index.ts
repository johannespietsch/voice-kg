import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Anthropic from 'https://esm.sh/@anthropic-ai/sdk@0.27.0';
import OpenAI from 'https://esm.sh/openai@4';

const anthropic = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY')! });
const openai = new OpenAI({ apiKey: Deno.env.get('OPENAI_API_KEY')! });

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

interface ExtractRequest {
  entry_id: string;
  user_id: string;
  transcript: string;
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
    const { entry_id, user_id, transcript }: ExtractRequest = await req.json();

    if (!entry_id || !user_id || !transcript) {
      return Response.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const today = new Date().toISOString().split('T')[0];

    const extractionPrompt = `You are extracting structured knowledge from a personal voice note.

Extract all entities and relationships. Return ONLY valid JSON matching this exact schema — no markdown, no explanation:
{
  "entities": [
    { "text": string, "type": "person|place|org|project|event|topic|concept", "confidence": number }
  ],
  "relationships": [
    { "from": string, "to": string, "type": string, "attributes": object }
  ],
  "classification": string[],
  "temporal_context": string
}

Entity types: person, place, org, project, event, topic, concept
Classification options (pick all that apply): task, relationship, reflection, finance, health, work, personal
Relationship types: SCHEDULED_CALL, WORKS_ON, KNOWS, LOCATED_IN, MANAGES, REPORTS_TO, ATTENDED, OWNS, COMPETING_WITH, RELATED_TO
temporal_context: ISO date of the event described, or today if unspecified

Voice note: "${transcript.replace(/"/g, '\\"')}"
Today's date: ${today}`;

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 1000,
      messages: [{ role: 'user', content: extractionPrompt }],
    });

    const rawText =
      message.content[0].type === 'text' ? message.content[0].text : '';

    let extracted;
    try {
      // Strip any accidental markdown fences
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      extracted = JSON.parse(cleaned);
    } catch {
      console.error('[extract] JSON parse failed:', rawText.slice(0, 200));
      return Response.json({ error: 'Malformed LLM response' }, { status: 422 });
    }

    if (!Array.isArray(extracted.entities) || !Array.isArray(extracted.relationships)) {
      return Response.json({ error: 'Schema validation failed' }, { status: 422 });
    }

    // Generate embeddings for each entity in parallel (batch of ≤20)
    const entityTexts: string[] = extracted.entities.map((e: { text: string }) => e.text);
    const embeddings: Record<string, number[]> = {};

    if (entityTexts.length > 0) {
      const embRes = await openai.embeddings.create({
        model: 'text-embedding-3-small',
        input: entityTexts.slice(0, 20),
      });
      embRes.data.forEach((item, i) => {
        embeddings[entityTexts[i]] = item.embedding;
      });
    }

    return Response.json({ entry_id, extracted, embeddings });
  } catch (err) {
    console.error('[extract] Unhandled error:', err);
    return Response.json({ error: String(err) }, { status: 500 });
  }
});
