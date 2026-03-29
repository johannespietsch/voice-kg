import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const MERGE_THRESHOLD = 0.88;
const FLAG_THRESHOLD = 0.72;

interface ExtractedEntity {
  text: string;
  type: string;
  confidence: number;
}

interface ExtractedRelationship {
  from: string;
  to: string;
  type: string;
  attributes: Record<string, unknown>;
}

interface ExtractionResult {
  entities: ExtractedEntity[];
  relationships: ExtractedRelationship[];
  classification: string[];
  temporal_context: string;
}

interface ResolveRequest {
  entry_id: string;
  user_id: string;
  extraction: {
    extracted: ExtractionResult;
    embeddings: Record<string, number[]>;
  };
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
    const { entry_id, user_id, extraction }: ResolveRequest = await req.json();
    const { extracted, embeddings } = extraction;
    const now = new Date().toISOString();

    // Map from entity text → resolved entity id
    const resolvedIds: Record<string, string> = {};

    for (const entity of extracted.entities) {
      const embedding = embeddings[entity.text];

      if (!embedding) {
        // No embedding — create directly
        const { data } = await supabase
          .from('entities')
          .insert({
            user_id,
            name: entity.text,
            type: entity.type,
            aliases: [],
            properties: {},
            mention_count: 1,
          })
          .select('id')
          .single();
        if (data) resolvedIds[entity.text] = data.id;
        continue;
      }

      // Vector similarity search
      const { data: candidates } = await supabase.rpc('match_entities', {
        query_embedding: embedding,
        match_threshold: FLAG_THRESHOLD,
        match_count: 5,
        p_user_id: user_id,
        p_type: entity.type,
      });

      const top = candidates?.[0];
      const similarity = top?.similarity ?? 0;

      if (similarity >= MERGE_THRESHOLD) {
        // Merge: update existing entity
        await supabase
          .from('entities')
          .update({
            mention_count: top.mention_count + 1,
            last_seen_at: now,
            aliases: mergeDedupe(top.aliases ?? [], entity.text),
          })
          .eq('id', top.id);
        resolvedIds[entity.text] = top.id;
      } else if (similarity >= FLAG_THRESHOLD) {
        // Flag: create new entity but queue resolution
        const { data: newEntity } = await supabase
          .from('entities')
          .insert({
            user_id,
            name: entity.text,
            type: entity.type,
            aliases: [],
            properties: {},
            embedding,
            mention_count: 1,
          })
          .select('id')
          .single();

        if (newEntity) {
          resolvedIds[entity.text] = newEntity.id;
          await supabase.from('pending_resolutions').insert({
            user_id,
            entry_id,
            candidate_entity_id: top.id,
            extracted_text: entity.text,
            extracted_type: entity.type,
            similarity_score: similarity,
          });
        }
      } else {
        // Create new entity
        const { data: newEntity } = await supabase
          .from('entities')
          .insert({
            user_id,
            name: entity.text,
            type: entity.type,
            aliases: [],
            properties: {},
            embedding,
            mention_count: 1,
          })
          .select('id')
          .single();
        if (newEntity) resolvedIds[entity.text] = newEntity.id;
      }
    }

    // Write entry_entities junction rows
    for (const [text, entityId] of Object.entries(resolvedIds)) {
      await supabase
        .from('entry_entities')
        .upsert({ entry_id, entity_id: entityId, role: 'subject' });
    }

    // Resolve and write relationships
    for (const rel of extracted.relationships) {
      const fromId = rel.from === 'user' ? null : resolvedIds[rel.from];
      const toId = resolvedIds[rel.to];

      if (!toId) continue;

      // Check for existing edge (handle NULL from_entity_id for user-to-entity edges)
      let query = supabase
        .from('relationships')
        .select('id, weight, source_entry_ids')
        .eq('user_id', user_id)
        .eq('to_entity_id', toId)
        .eq('type', rel.type);

      if (fromId === null) {
        query = query.is('from_entity_id', null);
      } else {
        query = query.eq('from_entity_id', fromId);
      }

      const { data: existing } = await query.maybeSingle();

      if (existing) {
        await supabase
          .from('relationships')
          .update({
            weight: existing.weight + 1,
            last_seen_at: now,
            source_entry_ids: [...(existing.source_entry_ids ?? []), entry_id],
          })
          .eq('id', existing.id);
      } else {
        await supabase.from('relationships').insert({
          user_id,
          from_entity_id: fromId,
          to_entity_id: toId,
          type: rel.type,
          attributes: rel.attributes ?? {},
          weight: 1,
          source_entry_ids: [entry_id],
        });
      }
    }

    return Response.json({
      entry_id,
      resolved_entities: Object.keys(resolvedIds).length,
      relationships_written: extracted.relationships.length,
    });
  } catch (err) {
    console.error('[resolve] Unhandled error:', err);
    return Response.json({ error: String(err) }, { status: 500 });
  }
});

function mergeDedupe(existing: string[], candidate: string): string[] {
  const set = new Set(existing.map((s) => s.toLowerCase()));
  if (!set.has(candidate.toLowerCase())) return [...existing, candidate];
  return existing;
}
