-- Gamified Life: tabela de sincronização (Supabase > SQL Editor > New query > Run)
create table if not exists public.app_data (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null,
  rev        integer not null default 1,
  device     text,
  updated_at timestamptz not null default now()
);

alter table public.app_data enable row level security;

create policy "ver os proprios dados" on public.app_data
  for select to authenticated using (auth.uid() = user_id);
create policy "criar os proprios dados" on public.app_data
  for insert to authenticated with check (auth.uid() = user_id);
create policy "alterar os proprios dados" on public.app_data
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "apagar os proprios dados" on public.app_data
  for delete to authenticated using (auth.uid() = user_id);

-- Permissões da API (projetos novos do Supabase não as dão automaticamente)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.app_data to authenticated;
