-- Frixion on Supabase, part 18: SapphireAI (v4.81). Run once in Supabase's SQL Editor.
-- Adds server-only tables for daily FrixionAI token counts (aiUsage/<username>) and synced chat threads
-- (aiChats/<username>). Running twice does no harm.

create table if not exists public.ai_usage (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.ai_usage enable row level security;
grant all on public.ai_usage to service_role;
create or replace trigger stamp before insert or update on public.ai_usage for each row execute function fx.stamp();

create table if not exists public.ai_chats (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.ai_chats enable row level security;
grant all on public.ai_chats to service_role;
create or replace trigger stamp before insert or update on public.ai_chats for each row execute function fx.stamp();

insert into fx.routes (pattern, tbl, cols) values
  ('aiUsage/*', 'ai_usage', '{id}'),
  ('aiChats/*', 'ai_chats', '{id}')
on conflict (pattern) do update set tbl = excluded.tbl, cols = excluded.cols;
