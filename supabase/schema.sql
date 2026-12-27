-- =============================================================================
-- Udyora Entrepreneurship Platform — Supabase PostgreSQL Schema & RLS Policies
-- Run this script once in the Supabase Dashboard -> SQL Editor.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. profiles (linked 1:1 with auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text,
  role text not null default 'founder' check (role in ('founder', 'mentor', 'distributor', 'admin')),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'ta', 'te', 'kn', 'hi')),
  state text,
  district text,
  city text,
  bio text default '',
  verification_status text not null default 'verified' check (verification_status in ('verified', 'pending', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_language on public.profiles (preferred_language);

-- -----------------------------------------------------------------------------
-- 2. founder_profiles
-- -----------------------------------------------------------------------------
create table if not exists public.founder_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  business_name text not null default '',
  business_category text default '',
  business_domain text default '',
  business_subdomain text default '',
  secondary_domains jsonb not null default '[]'::jsonb,
  legal_structure text not null default 'Sole Proprietorship',
  business_activities jsonb not null default '[]'::jsonb,
  annual_turnover_band text default 'Under ₹12L',
  employee_count integer not null default 0,
  has_physical_premises boolean not null default false,
  interstate_sales boolean not null default false,
  sells_online boolean not null default false,
  exports_goods_or_services boolean not null default false,
  business_location text default '',
  business_description text default '',
  business_stage text default 'Idea',
  products_and_services text default '',
  funding_range text default 'Under ₹5L',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.founder_profiles
  add column if not exists business_domain text default '',
  add column if not exists business_subdomain text default '',
  add column if not exists secondary_domains jsonb not null default '[]'::jsonb,
  add column if not exists legal_structure text not null default 'Sole Proprietorship',
  add column if not exists business_activities jsonb not null default '[]'::jsonb,
  add column if not exists annual_turnover_band text default 'Under ₹12L',
  add column if not exists employee_count integer not null default 0,
  add column if not exists has_physical_premises boolean not null default false,
  add column if not exists interstate_sales boolean not null default false,
  add column if not exists sells_online boolean not null default false,
  add column if not exists exports_goods_or_services boolean not null default false;

create index if not exists idx_founder_profiles_user_id on public.founder_profiles (user_id);
create index if not exists idx_founder_profiles_domain on public.founder_profiles (business_domain);

-- -----------------------------------------------------------------------------
-- 3. business_plans
-- -----------------------------------------------------------------------------
create table if not exists public.business_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  business_idea text not null,
  target_market text default '',
  business_model text default '',
  estimated_cost numeric(14, 2) default 0,
  status text not null default 'draft' check (status in ('draft', 'active', 'completed', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_business_plans_user_id on public.business_plans (user_id);

-- -----------------------------------------------------------------------------
-- 4. mentors
-- -----------------------------------------------------------------------------
create table if not exists public.mentors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  expertise text not null default '',
  experience integer not null default 0,
  description text default '',
  organization text default '',
  availability text default 'Weekends (2–4 hrs/week)',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mentors_user_id on public.mentors (user_id);

-- -----------------------------------------------------------------------------
-- 5. mentor_requests
-- -----------------------------------------------------------------------------
create table if not exists public.mentor_requests (
  id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  mentor_id uuid not null references public.mentors (id) on delete cascade,
  message text default '',
  request_status text not null default 'pending' check (request_status in ('pending', 'accepted', 'rejected', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mentor_requests_founder_id on public.mentor_requests (founder_id);
create index if not exists idx_mentor_requests_mentor_id on public.mentor_requests (mentor_id);

-- -----------------------------------------------------------------------------
-- 6. distributors
-- -----------------------------------------------------------------------------
create table if not exists public.distributors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  business_name text not null default '',
  location text default '',
  product_category text default '',
  network_size text default '',
  contact_details text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_distributors_user_id on public.distributors (user_id);

-- -----------------------------------------------------------------------------
-- 7. distributor_requests
-- -----------------------------------------------------------------------------
create table if not exists public.distributor_requests (
  id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  distributor_id uuid not null references public.distributors (id) on delete cascade,
  message text default '',
  request_status text not null default 'pending' check (request_status in ('pending', 'accepted', 'rejected', 'dispatched', 'delivered', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_distributor_requests_founder_id on public.distributor_requests (founder_id);
create index if not exists idx_distributor_requests_distributor_id on public.distributor_requests (distributor_id);

-- -----------------------------------------------------------------------------
-- 8. inventory
-- -----------------------------------------------------------------------------
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_name text not null,
  category text default '',
  quantity integer not null default 0 check (quantity >= 0),
  price numeric(12, 2) not null default 0 check (price >= 0),
  cost_price numeric(12, 2),
  low_stock_threshold integer not null default 5,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_inventory_user_id on public.inventory (user_id);

-- -----------------------------------------------------------------------------
-- 9. sales
-- -----------------------------------------------------------------------------
create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_name text not null,
  quantity integer not null default 1 check (quantity > 0),
  amount numeric(14, 2) not null default 0 check (amount >= 0),
  sale_type text not null default 'direct' check (sale_type in ('direct', 'distributor')),
  customer_name text default '',
  sale_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists idx_sales_user_id on public.sales (user_id);
create index if not exists idx_sales_date on public.sales (sale_date desc);

-- -----------------------------------------------------------------------------
-- 10. expenses
-- -----------------------------------------------------------------------------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category text not null,
  amount numeric(14, 2) not null default 0 check (amount >= 0),
  description text default '',
  expense_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists idx_expenses_user_id on public.expenses (user_id);
create index if not exists idx_expenses_date on public.expenses (expense_date desc);

-- -----------------------------------------------------------------------------
-- 11. ai_chat_history
-- -----------------------------------------------------------------------------
create table if not exists public.ai_chat_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  message text not null,
  response text not null,
  language text not null default 'en' check (language in ('en', 'ta', 'te', 'kn', 'hi')),
  detected_language text not null default 'en' check (detected_language in ('en', 'ta', 'te', 'kn', 'hi', 'unknown')),
  response_language text not null default 'en' check (response_language in ('en', 'ta', 'te', 'kn', 'hi')),
  provider text default 'gemini-3.5-flash-lite',
  created_at timestamptz not null default now()
);

alter table public.ai_chat_history
  add column if not exists detected_language text not null default 'en',
  add column if not exists response_language text not null default 'en';

create index if not exists idx_ai_chat_history_user_id on public.ai_chat_history (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 12. notifications
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_id on public.notifications (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 13. compliance_records (per-user domain-specific compliance tracking)
-- -----------------------------------------------------------------------------
create table if not exists public.compliance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  requirement_id text not null,
  domain_snapshot text default '',
  application_status text not null default 'not_started' check (
    application_status in ('not_started', 'preparing', 'submitted', 'in_review', 'approved', 'renewal_due', 'expired')
  ),
  is_completed boolean not null default false,
  reference_number text default '',
  issue_date date,
  expiry_date date,
  renewal_reminder_days integer not null default 45 check (renewal_reminder_days >= 0),
  checklist_state jsonb not null default '{}'::jsonb,
  notes text default '',
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, requirement_id)
);

create index if not exists idx_compliance_records_user_id on public.compliance_records (user_id);
create index if not exists idx_compliance_records_expiry on public.compliance_records (user_id, expiry_date);

-- -----------------------------------------------------------------------------
-- 14. compliance_documents (per-user uploaded & verified compliance documents)
-- -----------------------------------------------------------------------------
create table if not exists public.compliance_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  requirement_id text not null,
  doc_checklist_id text default '',
  document_name text not null,
  file_name text not null,
  file_type text default '',
  file_size integer not null default 0,
  file_data_url text default '',
  verification_status text not null default 'pending_review' check (
    verification_status in ('pending_review', 'verified', 'rejected', 'expired')
  ),
  verification_notes text default '',
  issue_date date,
  expiry_date date,
  uploaded_at timestamptz not null default now(),
  verified_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_compliance_documents_user_id on public.compliance_documents (user_id, requirement_id);

-- -----------------------------------------------------------------------------
-- Updated-at trigger helper
-- -----------------------------------------------------------------------------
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

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_founder_profiles_updated_at on public.founder_profiles;
create trigger trg_founder_profiles_updated_at before update on public.founder_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_business_plans_updated_at on public.business_plans;
create trigger trg_business_plans_updated_at before update on public.business_plans
  for each row execute function public.set_updated_at();

drop trigger if exists trg_mentors_updated_at on public.mentors;
create trigger trg_mentors_updated_at before update on public.mentors
  for each row execute function public.set_updated_at();

drop trigger if exists trg_mentor_requests_updated_at on public.mentor_requests;
create trigger trg_mentor_requests_updated_at before update on public.mentor_requests
  for each row execute function public.set_updated_at();

drop trigger if exists trg_distributors_updated_at on public.distributors;
create trigger trg_distributors_updated_at before update on public.distributors
  for each row execute function public.set_updated_at();

drop trigger if exists trg_distributor_requests_updated_at on public.distributor_requests;
create trigger trg_distributor_requests_updated_at before update on public.distributor_requests
  for each row execute function public.set_updated_at();

drop trigger if exists trg_inventory_updated_at on public.inventory;
create trigger trg_inventory_updated_at before update on public.inventory
  for each row execute function public.set_updated_at();

drop trigger if exists trg_compliance_records_updated_at on public.compliance_records;
create trigger trg_compliance_records_updated_at before update on public.compliance_records
  for each row execute function public.set_updated_at();

drop trigger if exists trg_compliance_documents_updated_at on public.compliance_documents;
create trigger trg_compliance_documents_updated_at before update on public.compliance_documents
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.founder_profiles enable row level security;
alter table public.business_plans enable row level security;
alter table public.mentors enable row level security;
alter table public.mentor_requests enable row level security;
alter table public.distributors enable row level security;
alter table public.distributor_requests enable row level security;
alter table public.inventory enable row level security;
alter table public.sales enable row level security;
alter table public.expenses enable row level security;
alter table public.ai_chat_history enable row level security;
alter table public.notifications enable row level security;
alter table public.compliance_records enable row level security;
alter table public.compliance_documents enable row level security;

-- profiles: users can read/insert/update only their own profile
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- founder_profiles: strictly owner-only
drop policy if exists "founder_profiles_own_all" on public.founder_profiles;
create policy "founder_profiles_own_all" on public.founder_profiles
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- business_plans: strictly owner-only
drop policy if exists "business_plans_own_all" on public.business_plans;
create policy "business_plans_own_all" on public.business_plans
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- mentors: authenticated users can discover mentors; only mentor owner can insert/update/delete
drop policy if exists "mentors_select_authenticated" on public.mentors;
create policy "mentors_select_authenticated" on public.mentors
  for select to authenticated using (true);

drop policy if exists "mentors_manage_own" on public.mentors;
drop policy if exists "mentors_insert_own" on public.mentors;
create policy "mentors_insert_own" on public.mentors
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "mentors_update_own" on public.mentors;
create policy "mentors_update_own" on public.mentors
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "mentors_delete_own" on public.mentors;
create policy "mentors_delete_own" on public.mentors
  for delete to authenticated using ((select auth.uid()) = user_id);

-- mentor_requests: founders see/create their own; target mentors see/update requests sent to them
drop policy if exists "mentor_requests_select_participant" on public.mentor_requests;
create policy "mentor_requests_select_participant" on public.mentor_requests
  for select to authenticated using (
    (select auth.uid()) = founder_id
    or exists (
      select 1 from public.mentors m
      where m.id = mentor_requests.mentor_id and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "mentor_requests_insert_founder" on public.mentor_requests;
create policy "mentor_requests_insert_founder" on public.mentor_requests
  for insert to authenticated with check ((select auth.uid()) = founder_id);

drop policy if exists "mentor_requests_update_participant" on public.mentor_requests;
create policy "mentor_requests_update_participant" on public.mentor_requests
  for update to authenticated using (
    (select auth.uid()) = founder_id
    or exists (
      select 1 from public.mentors m
      where m.id = mentor_requests.mentor_id and m.user_id = (select auth.uid())
    )
  ) with check (
    (select auth.uid()) = founder_id
    or exists (
      select 1 from public.mentors m
      where m.id = mentor_requests.mentor_id and m.user_id = (select auth.uid())
    )
  );

-- distributors: authenticated users can discover distributors; only owner can insert/update/delete
drop policy if exists "distributors_select_authenticated" on public.distributors;
create policy "distributors_select_authenticated" on public.distributors
  for select to authenticated using (true);

drop policy if exists "distributors_manage_own" on public.distributors;
drop policy if exists "distributors_insert_own" on public.distributors;
create policy "distributors_insert_own" on public.distributors
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "distributors_update_own" on public.distributors;
create policy "distributors_update_own" on public.distributors
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "distributors_delete_own" on public.distributors;
create policy "distributors_delete_own" on public.distributors
  for delete to authenticated using ((select auth.uid()) = user_id);

-- distributor_requests: founders see/create their own; target distributors see/update requests sent to them
drop policy if exists "distributor_requests_select_participant" on public.distributor_requests;
create policy "distributor_requests_select_participant" on public.distributor_requests
  for select to authenticated using (
    (select auth.uid()) = founder_id
    or exists (
      select 1 from public.distributors d
      where d.id = distributor_requests.distributor_id and d.user_id = (select auth.uid())
    )
  );

drop policy if exists "distributor_requests_insert_founder" on public.distributor_requests;
create policy "distributor_requests_insert_founder" on public.distributor_requests
  for insert to authenticated with check ((select auth.uid()) = founder_id);

drop policy if exists "distributor_requests_update_participant" on public.distributor_requests;
create policy "distributor_requests_update_participant" on public.distributor_requests
  for update to authenticated using (
    (select auth.uid()) = founder_id
    or exists (
      select 1 from public.distributors d
      where d.id = distributor_requests.distributor_id and d.user_id = (select auth.uid())
    )
  ) with check (
    (select auth.uid()) = founder_id
    or exists (
      select 1 from public.distributors d
      where d.id = distributor_requests.distributor_id and d.user_id = (select auth.uid())
    )
  );

-- inventory, sales, expenses, ai_chat_history, notifications: strictly owner-only
drop policy if exists "inventory_own_all" on public.inventory;
create policy "inventory_own_all" on public.inventory
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "sales_own_all" on public.sales;
create policy "sales_own_all" on public.sales
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "expenses_own_all" on public.expenses;
create policy "expenses_own_all" on public.expenses
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "ai_chat_history_own_all" on public.ai_chat_history;
create policy "ai_chat_history_own_all" on public.ai_chat_history
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "notifications_own_all" on public.notifications;
create policy "notifications_own_all" on public.notifications
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "compliance_records_own_all" on public.compliance_records;
create policy "compliance_records_own_all" on public.compliance_records
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "compliance_documents_own_all" on public.compliance_documents;
create policy "compliance_documents_own_all" on public.compliance_documents
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- Explicit Data API Grants (RLS enforces row ownership; anon gets no CRUD)
-- -----------------------------------------------------------------------------
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.founder_profiles to authenticated;
grant select, insert, update, delete on public.business_plans to authenticated;
grant select, insert, update, delete on public.mentors to authenticated;
grant select, insert, update on public.mentor_requests to authenticated;
grant select, insert, update, delete on public.distributors to authenticated;
grant select, insert, update on public.distributor_requests to authenticated;
grant select, insert, update, delete on public.inventory to authenticated;
grant select, insert, update, delete on public.sales to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
grant select, insert, update, delete on public.ai_chat_history to authenticated;
grant select, insert, update, delete on public.notifications to authenticated;
grant select, insert, update, delete on public.compliance_records to authenticated;
grant select, insert, update, delete on public.compliance_documents to authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.founder_profiles,
  public.business_plans,
  public.mentors,
  public.mentor_requests,
  public.distributors,
  public.distributor_requests,
  public.inventory,
  public.sales,
  public.expenses,
  public.ai_chat_history,
  public.notifications,
  public.compliance_records,
  public.compliance_documents
to service_role;
