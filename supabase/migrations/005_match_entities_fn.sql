create or replace function match_entities(
  query_embedding vector(1536),
  match_threshold float,
  match_count int,
  p_user_id uuid,
  p_type text
)
returns table (id uuid, name text, type text, properties jsonb, similarity float)
language sql stable
as $$
  select
    id,
    name,
    type,
    properties,
    1 - (embedding <=> query_embedding) as similarity
  from entities
  where
    user_id = p_user_id
    and type = p_type
    and embedding is not null
    and 1 - (embedding <=> query_embedding) > match_threshold
  order by embedding <=> query_embedding
  limit match_count;
$$;

-- Helper to increment mention count atomically
create or replace function increment_mention_count(entity_id uuid)
returns int
language sql
as $$
  update entities set mention_count = mention_count + 1 where id = entity_id
  returning mention_count;
$$;

-- Vector search over entries for advice context
create or replace function match_entries_by_embedding(
  query_embedding vector(1536),
  match_threshold float,
  match_count int,
  p_user_id uuid
)
returns table (id uuid, transcript text, created_at timestamptz, similarity float)
language sql stable
as $$
  -- entries don't have embeddings yet; fall back to recent entries
  select id, transcript, created_at, 1.0::float as similarity
  from entries
  where user_id = p_user_id and confirmed_at is not null
  order by created_at desc
  limit match_count;
$$;
