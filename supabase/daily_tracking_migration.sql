-- =============================================================================
-- Udyora Daily Business Tracking, Recipe Costing & Accurate Profit Migration
-- Run this script once in Supabase Dashboard -> SQL Editor (idempotent & safe).
-- Preserves all existing data and tables.
-- =============================================================================

-- 0. Ensure updated_at trigger helper exists (idempotent)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Non-destructive extensions to existing tables
alter table public.inventory
  add column if not exists business_id uuid references public.businesses (business_id) on delete cascade,
  add column if not exists unit text not null default 'pieces',
  add column if not exists production_unit_cost numeric(12, 2);

create index if not exists idx_inventory_business_id on public.inventory (business_id);

-- Expand sales sale_type check to allow ('direct', 'distributor', 'other') & store historical unit_cost
alter table public.sales
  add column if not exists unit_cost numeric(14, 2),
  add column if not exists total_cost numeric(14, 2);

do $$
begin
  if exists (select 1 from pg_constraint where conname = 'sales_sale_type_check') then
    alter table public.sales drop constraint sales_sale_type_check;
  end if;
  alter table public.sales
    add constraint sales_sale_type_check check (sale_type in ('direct', 'distributor', 'other'));
end $$;

-- Extend expenses for quick daily expense entry & periodic allocation metadata
alter table public.expenses
  add column if not exists expense_name text not null default '',
  add column if not exists payment_method text not null default '',
  add column if not exists is_quick_daily boolean not null default false,
  add column if not exists period_start date,
  add column if not exists period_end date,
  add column if not exists custom_period_days integer;

-- 2. daily_stock_records — morning opening stock & auto-calculated closing stock per day
create table if not exists public.daily_stock_records (
  record_id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (business_id) on delete cascade,
  product_id uuid not null references public.inventory (id) on delete cascade,
  product_name text not null,
  transaction_date date not null default current_date,
  opening_stock numeric(14, 3) not null default 0 check (opening_stock >= 0),
  stock_added numeric(14, 3) not null default 0 check (stock_added >= 0),
  quantity_sold numeric(14, 3) not null default 0 check (quantity_sold >= 0),
  other_outflows numeric(14, 3) not null default 0 check (other_outflows >= 0),
  closing_stock numeric(14, 3) generated always as (
    opening_stock + stock_added - quantity_sold - other_outflows
  ) stored,
  previous_closing_stock numeric(14, 3) not null default 0,
  entry_time timestamptz not null default now(),
  correction_note text not null default '',
  audit_log jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (founder_id, business_id, product_id, transaction_date)
);

create index if not exists idx_daily_stock_biz_date on public.daily_stock_records (founder_id, business_id, transaction_date desc);

drop trigger if exists trg_daily_stock_records_updated_at on public.daily_stock_records;
create trigger trg_daily_stock_records_updated_at before update on public.daily_stock_records
  for each row execute function public.set_updated_at();

alter table public.daily_stock_records enable row level security;
drop policy if exists "daily_stock_records_own_all" on public.daily_stock_records;
create policy "daily_stock_records_own_all" on public.daily_stock_records
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
revoke all on public.daily_stock_records from anon;
grant select, insert, update, delete on public.daily_stock_records to authenticated, service_role;

-- 3. stock_movements — immutable audit log for every stock addition, production, sale, or adjustment
create table if not exists public.stock_movements (
  movement_id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (business_id) on delete cascade,
  product_id uuid references public.inventory (id) on delete set null,
  product_name text not null,
  transaction_date date not null default current_date,
  movement_type text not null check (
    movement_type in ('opening', 'added', 'production', 'sold', 'outflow', 'adjusted', 'correction')
  ),
  quantity numeric(14, 3) not null,
  unit text not null default 'pieces',
  reference_type text not null default 'manual',
  reference_id text,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_stock_movements_biz_date on public.stock_movements (founder_id, business_id, transaction_date desc);

alter table public.stock_movements enable row level security;
drop policy if exists "stock_movements_own_all" on public.stock_movements;
create policy "stock_movements_own_all" on public.stock_movements
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
revoke all on public.stock_movements from anon;
grant select, insert, update, delete on public.stock_movements to authenticated, service_role;

-- 4. product_recipes — raw material breakdown per finished product batch
create table if not exists public.product_recipes (
  recipe_id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (business_id) on delete cascade,
  product_id uuid not null references public.inventory (id) on delete cascade,
  product_name text not null,
  batch_size numeric(14, 3) not null default 1 check (batch_size > 0),
  ingredients jsonb not null default '[]'::jsonb,
  total_recipe_cost numeric(14, 2) not null default 0 check (total_recipe_cost >= 0),
  unit_production_cost numeric(14, 2) not null default 0 check (unit_production_cost >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (founder_id, business_id, product_id)
);

create index if not exists idx_product_recipes_biz on public.product_recipes (founder_id, business_id);

drop trigger if exists trg_product_recipes_updated_at on public.product_recipes;
create trigger trg_product_recipes_updated_at before update on public.product_recipes
  for each row execute function public.set_updated_at();

alter table public.product_recipes enable row level security;
drop policy if exists "product_recipes_own_all" on public.product_recipes;
create policy "product_recipes_own_all" on public.product_recipes
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
revoke all on public.product_recipes from anon;
grant select, insert, update, delete on public.product_recipes to authenticated, service_role;

-- 5. production_batches — immutable historical production cost snapshots
create table if not exists public.production_batches (
  batch_id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (business_id) on delete cascade,
  product_id uuid not null references public.inventory (id) on delete cascade,
  product_name text not null,
  recipe_id uuid references public.product_recipes (recipe_id) on delete set null,
  transaction_date date not null default current_date,
  quantity_produced numeric(14, 3) not null check (quantity_produced > 0),
  unit text not null default 'pieces',
  ingredient_breakdown jsonb not null default '[]'::jsonb,
  total_cost numeric(14, 2) not null default 0 check (total_cost >= 0),
  unit_cost numeric(14, 2) not null default 0 check (unit_cost >= 0),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_production_batches_biz_date on public.production_batches (founder_id, business_id, transaction_date desc);

alter table public.production_batches enable row level security;
drop policy if exists "production_batches_own_all" on public.production_batches;
create policy "production_batches_own_all" on public.production_batches
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
revoke all on public.production_batches from anon;
grant select, insert, update, delete on public.production_batches to authenticated, service_role;

-- 6. daily_profit_summaries — cached daily profit & cash-flow snapshot per business/day
create table if not exists public.daily_profit_summaries (
  summary_id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (business_id) on delete cascade,
  transaction_date date not null,
  opening_stock_total numeric(14, 3) not null default 0,
  production_total numeric(14, 3) not null default 0,
  direct_sales numeric(14, 2) not null default 0,
  distributor_sales numeric(14, 2) not null default 0,
  other_sales numeric(14, 2) not null default 0,
  total_sales_revenue numeric(14, 2) not null default 0,
  raw_material_consumption_cost numeric(14, 2) not null default 0,
  product_cogs numeric(14, 2) not null default 0,
  allocated_staff_cost numeric(14, 2) not null default 0,
  travel_expenses numeric(14, 2) not null default 0,
  other_daily_expenses numeric(14, 2) not null default 0,
  allocated_periodic_expenses numeric(14, 2) not null default 0,
  total_applicable_expenses numeric(14, 2) not null default 0,
  estimated_net_profit numeric(14, 2) not null default 0,
  purchase_cash_outflow numeric(14, 2) not null default 0,
  raw_material_inventory_value numeric(14, 2) not null default 0,
  is_estimated boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (founder_id, business_id, transaction_date)
);

create index if not exists idx_daily_profit_biz_date on public.daily_profit_summaries (founder_id, business_id, transaction_date desc);

drop trigger if exists trg_daily_profit_summaries_updated_at on public.daily_profit_summaries;
create trigger trg_daily_profit_summaries_updated_at before update on public.daily_profit_summaries
  for each row execute function public.set_updated_at();

alter table public.daily_profit_summaries enable row level security;
drop policy if exists "daily_profit_summaries_own_all" on public.daily_profit_summaries;
create policy "daily_profit_summaries_own_all" on public.daily_profit_summaries
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
revoke all on public.daily_profit_summaries from anon;
grant select, insert, update, delete on public.daily_profit_summaries to authenticated, service_role;

notify pgrst, 'reload schema';
