import { supabase } from '../lib/supabase';
import type { Entry, Entity, Relationship } from '../lib/types';

export async function writeEntry(
  entry: Omit<Entry, 'id' | 'created_at'>,
): Promise<Entry> {
  const { data, error } = await supabase
    .from('entries')
    .insert(entry)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getEntitiesForEntry(entryId: string): Promise<Entity[]> {
  const { data, error } = await supabase
    .from('entry_entities')
    .select('entity_id')
    .eq('entry_id', entryId);

  if (error || !data) return [];

  const ids = data.map((r) => r.entity_id);
  if (ids.length === 0) return [];

  const { data: entities } = await supabase
    .from('entities')
    .select('*')
    .in('id', ids);

  return entities ?? [];
}

export async function getRelationshipsForEntity(entityId: string): Promise<Relationship[]> {
  const { data, error } = await supabase
    .from('relationships')
    .select('*')
    .or(`from_entity_id.eq.${entityId},to_entity_id.eq.${entityId}`)
    .order('weight', { ascending: false });

  if (error) return [];
  return data ?? [];
}

export async function searchEntities(query: string, limit = 20): Promise<Entity[]> {
  const { data } = await supabase
    .from('entities')
    .select('*')
    .ilike('name', `%${query}%`)
    .order('mention_count', { ascending: false })
    .limit(limit);

  return data ?? [];
}

export async function exportGraphAsJson(userId: string): Promise<string> {
  const [entries, entities, relationships] = await Promise.all([
    supabase.from('entries').select('*').eq('user_id', userId),
    supabase.from('entities').select('*').eq('user_id', userId),
    supabase.from('relationships').select('*').eq('user_id', userId),
  ]);

  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      entries: entries.data ?? [],
      entities: entities.data ?? [],
      relationships: relationships.data ?? [],
    },
    null,
    2,
  );
}
