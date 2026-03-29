-- Vector similarity search (IVFFlat — switch to HNSW at >100k rows)
create index on entities using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- Lookup by user
create index on entities (user_id, type);
create index on entries (user_id, created_at desc);
create index on relationships (user_id, from_entity_id, to_entity_id);
create index on pending_resolutions (user_id, created_at desc);
