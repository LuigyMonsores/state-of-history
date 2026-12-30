-- State of HIStory — sincronização das estatísticas (Supabase)
-- Cole este arquivo inteiro no SQL Editor do seu projeto e rode uma vez.
-- Cria a tabela das estatísticas com RLS: cada conta só enxerga e
-- só altera a própria linha. Nenhum áudio/foto/clipe passa por aqui.

create table if not exists public.soh_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{"days":{},"last":{}}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.soh_stats enable row level security;

drop policy if exists "soh_stats_select_own" on public.soh_stats;
create policy "soh_stats_select_own"
  on public.soh_stats for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "soh_stats_insert_own" on public.soh_stats;
create policy "soh_stats_insert_own"
  on public.soh_stats for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "soh_stats_update_own" on public.soh_stats;
create policy "soh_stats_update_own"
  on public.soh_stats for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
