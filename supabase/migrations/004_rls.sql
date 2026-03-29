alter table entries             enable row level security;
alter table entities            enable row level security;
alter table relationships       enable row level security;
alter table entry_entities      enable row level security;
alter table pending_resolutions enable row level security;

create policy "own entries"
  on entries for all using (auth.uid() = user_id);

create policy "own entities"
  on entities for all using (auth.uid() = user_id);

create policy "own relationships"
  on relationships for all using (auth.uid() = user_id);

create policy "own entry_entities"
  on entry_entities for all
  using (exists (
    select 1 from entries e where e.id = entry_id and e.user_id = auth.uid()
  ));

create policy "own pending_resolutions"
  on pending_resolutions for all using (auth.uid() = user_id);
