-- Every voice entry the user makes
create table entries (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null,
  transcript text not null,
  audio_duration_ms int,
  classification text[],
  created_at timestamptz default now(),
  confirmed_at timestamptz
);

-- Entity types: person, place, org, project, event, topic, concept
create table entities (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null,
  name text not null,
  type text not null check (type in ('person','place','org','project','event','topic','concept')),
  aliases text[] default '{}',
  properties jsonb default '{}',
  embedding vector(1536),
  mention_count int default 1,
  first_seen_at timestamptz default now(),
  last_seen_at timestamptz default now(),
  created_at timestamptz default now()
);

-- Typed edges between entities
create table relationships (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null,
  from_entity_id uuid references entities,
  to_entity_id uuid references entities,
  type text not null,
  attributes jsonb default '{}',
  weight int default 1,
  first_seen_at timestamptz default now(),
  last_seen_at timestamptz default now(),
  source_entry_ids uuid[] default '{}'
);

-- Junction: which entities appear in which entries
create table entry_entities (
  entry_id uuid references entries,
  entity_id uuid references entities,
  role text,
  primary key (entry_id, entity_id)
);

-- Ambiguous entity matches awaiting user confirmation
create table pending_resolutions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null,
  entry_id uuid references entries,
  candidate_entity_id uuid references entities,
  extracted_text text not null,
  extracted_type text not null,
  similarity_score float not null,
  created_at timestamptz default now()
);
