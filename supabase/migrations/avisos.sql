-- Notificaciones al teléfono. Ejecutar una vez y desplegar la función "avisos".
create table public.push_subscriptions (
  endpoint text primary key check (length(endpoint) < 1000),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon;
create policy "mis dispositivos" on public.push_subscriptions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Claves de envío y avisos ya enviados: solo el servidor (RLS sin políticas).
create table public.push_config (
  id int primary key check (id = 1),
  public_key text,
  private_key text,
  cron_secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
insert into public.push_config (id) values (1);

create table public.push_sent (
  user_id uuid not null references auth.users on delete cascade,
  key text not null,
  day date not null,
  primary key (user_id, key, day)
);
alter table public.push_sent enable row level security;
revoke all on public.push_sent from anon, authenticated;

-- Cada minuto se revisa qué toca avisar.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('nexfin-avisos', '* * * * *', $$
  select net.http_post(
    url := 'https://gitospxafaicygwxasxv.supabase.co/functions/v1/avisos/run',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', (select cron_secret from public.push_config where id = 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  )
$$);
