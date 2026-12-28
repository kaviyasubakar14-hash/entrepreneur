-- =============================================================================
-- Udyora AI Guidance — Per-User Private Chat History Migration & RLS Hardening
-- Run this script once in Supabase Dashboard -> SQL Editor (idempotent & safe).
-- Preserves all existing conversations and enforces strict per-user isolation.
-- =============================================================================

-- 1. Add conversation grouping & optional business link columns (non-destructive)
alter table public.ai_chat_history
  add column if not exists conversation_id uuid default gen_random_uuid(),
  add column if not exists conversation_title text not null default '',
  add column if not exists business_id uuid references public.businesses (business_id) on delete set null;

-- Backfill any existing rows missing conversation_id so each legacy row remains strictly tied to its own user_id
update public.ai_chat_history
set conversation_id = id
where conversation_id is null;

alter table public.ai_chat_history
  alter column conversation_id set not null,
  alter column conversation_id set default gen_random_uuid();

-- Indexes for fast, isolated per-user conversation queries
create index if not exists idx_ai_chat_history_user_id on public.ai_chat_history (user_id, created_at desc);
create index if not exists idx_ai_chat_history_user_conv on public.ai_chat_history (user_id, conversation_id, created_at asc);

-- 2. Strict Row Level Security (SELECT / INSERT / UPDATE / DELETE)
alter table public.ai_chat_history enable row level security;

drop policy if exists "ai_chat_history_own_all" on public.ai_chat_history;
drop policy if exists "ai_chat_history_select_own" on public.ai_chat_history;
drop policy if exists "ai_chat_history_insert_own" on public.ai_chat_history;
drop policy if exists "ai_chat_history_update_own" on public.ai_chat_history;
drop policy if exists "ai_chat_history_delete_own" on public.ai_chat_history;

create policy "ai_chat_history_select_own" on public.ai_chat_history
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "ai_chat_history_insert_own" on public.ai_chat_history
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "ai_chat_history_update_own" on public.ai_chat_history
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "ai_chat_history_delete_own" on public.ai_chat_history
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Explicit least-privilege Data API grants (zero anon access)
revoke all on public.ai_chat_history from anon;
grant select, insert, update, delete on public.ai_chat_history to authenticated, service_role;

notify pgrst, 'reload schema';
