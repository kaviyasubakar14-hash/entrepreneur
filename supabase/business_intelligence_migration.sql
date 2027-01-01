-- =============================================================================
-- HexaHive / Udyora Business Intelligence & Proactive Insights Migration
-- Idempotent & non-destructive: preserves all existing data and enforces RLS.
-- Run once in Supabase Dashboard -> SQL Editor.
-- =============================================================================

-- 1. Optional business link on business_plans so saved plans associate with active ventures
alter table public.business_plans
  add column if not exists business_id uuid references public.businesses (business_id) on delete set null;

create index if not exists idx_business_plans_user_business
  on public.business_plans (user_id, business_id, created_at desc);

-- 2. Helpful indexes for deterministic intelligence queries
create index if not exists idx_expenses_user_business_date
  on public.expenses (user_id, business_id, expense_date desc);

create index if not exists idx_sales_user_business_date
  on public.sales (user_id, business_id, sale_date desc);

create index if not exists idx_inventory_user_qty
  on public.inventory (user_id, quantity);

-- 3. Persistent per-user insight dismissal / completion state
create table if not exists public.ai_insight_states (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid references public.businesses (business_id) on delete cascade,
  insight_key text not null check (btrim(insight_key) <> ''),
  status text not null check (status in ('active', 'dismissed', 'completed')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, insight_key)
);

create index if not exists idx_ai_insight_states_user
  on public.ai_insight_states (user_id, status);

create index if not exists idx_ai_insight_states_business
  on public.ai_insight_states (user_id, business_id);

alter table public.ai_insight_states enable row level security;

drop policy if exists "ai_insight_states_select_own" on public.ai_insight_states;
create policy "ai_insight_states_select_own" on public.ai_insight_states
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "ai_insight_states_insert_own" on public.ai_insight_states;
create policy "ai_insight_states_insert_own" on public.ai_insight_states
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "ai_insight_states_update_own" on public.ai_insight_states;
create policy "ai_insight_states_update_own" on public.ai_insight_states
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "ai_insight_states_delete_own" on public.ai_insight_states;
create policy "ai_insight_states_delete_own" on public.ai_insight_states
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.ai_insight_states from anon;
grant select, insert, update, delete on public.ai_insight_states to authenticated, service_role;

notify pgrst, 'reload schema';
