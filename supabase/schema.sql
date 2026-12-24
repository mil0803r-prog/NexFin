-- NexFin: un documento de datos por persona. Ejecutar una vez en Supabase → SQL Editor.
create table if not exists public.user_data (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 2000000),
  version bigint not null default 1,
  updated_at timestamptz not null default now()
);

-- Seguridad por fila: cada persona solo ve y cambia su propia fila.
alter table public.user_data enable row level security;
revoke all on public.user_data from anon, authenticated;
grant select, insert, update on public.user_data to authenticated;

drop policy if exists "leer lo propio" on public.user_data;
create policy "leer lo propio" on public.user_data for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "crear lo propio" on public.user_data;
create policy "crear lo propio" on public.user_data for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "cambiar lo propio" on public.user_data;
create policy "cambiar lo propio" on public.user_data for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
