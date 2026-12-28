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
  add column if not exists response_language text not null default 'en',
  add column if not exists conversation_id uuid not null default gen_random_uuid(),
  add column if not exists conversation_title text not null default '';

create index if not exists idx_ai_chat_history_user_id on public.ai_chat_history (user_id, created_at desc);
create index if not exists idx_ai_chat_history_user_conv on public.ai_chat_history (user_id, conversation_id, created_at asc);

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
drop policy if exists "ai_chat_history_select_own" on public.ai_chat_history;
drop policy if exists "ai_chat_history_insert_own" on public.ai_chat_history;
drop policy if exists "ai_chat_history_update_own" on public.ai_chat_history;
drop policy if exists "ai_chat_history_delete_own" on public.ai_chat_history;

create policy "ai_chat_history_select_own" on public.ai_chat_history
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "ai_chat_history_insert_own" on public.ai_chat_history
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "ai_chat_history_update_own" on public.ai_chat_history
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "ai_chat_history_delete_own" on public.ai_chat_history
  for delete to authenticated using ((select auth.uid()) = user_id);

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

-- -----------------------------------------------------------------------------
-- 15. businesses (confirmed & active founder business — source of truth across AI Guidance, Founder Hub, Sales)
-- -----------------------------------------------------------------------------
create table if not exists public.businesses (
  business_id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  business_name text not null,
  category text not null default '',
  description text not null default '',
  target_market text not null default '',
  business_model text not null default '',
  estimated_investment numeric(14, 2) default 0,
  confirmation_status text not null default 'draft' check (confirmation_status in ('draft', 'confirmed')),
  is_active boolean not null default false,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_businesses_founder_id on public.businesses (founder_id);
create unique index if not exists idx_businesses_founder_active on public.businesses (founder_id) where is_active = true;
create unique index if not exists idx_businesses_founder_identity on public.businesses (
  founder_id,
  lower(btrim(business_name)),
  lower(btrim(category))
);

drop trigger if exists trg_businesses_updated_at on public.businesses;
create trigger trg_businesses_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();

alter table public.businesses enable row level security;

drop policy if exists "businesses_own_all" on public.businesses;
create policy "businesses_own_all" on public.businesses
  for all to authenticated
  using ((select auth.uid()) = founder_id)
  with check ((select auth.uid()) = founder_id);

grant select, insert, update, delete on public.businesses to authenticated, service_role;

-- Link AI chat history to optional confirmed business (after public.businesses exists)
alter table public.ai_chat_history
  add column if not exists business_id uuid references public.businesses (business_id) on delete set null;

alter table public.sales
  add column if not exists business_id uuid references public.businesses (business_id) on delete set null,
  add column if not exists selling_price numeric(14, 2),
  add column if not exists customer_mobile text default '',
  add column if not exists product_id text;

create index if not exists idx_sales_business_id on public.sales (business_id);

-- Extend public.notifications for automatic low-stock alerts
alter table public.notifications
  add column if not exists business_id uuid references public.businesses (business_id) on delete cascade,
  add column if not exists product_id text,
  add column if not exists product_name text,
  add column if not exists notification_type text not null default 'general',
  add column if not exists current_stock integer,
  add column if not exists is_active_alert boolean not null default false;

create index if not exists idx_notifications_business_id on public.notifications (business_id);
create index if not exists idx_notifications_type on public.notifications (user_id, notification_type, is_active_alert);

create unique index if not exists idx_notifications_active_low_stock
  on public.notifications (
    user_id,
    coalesce(business_id, '00000000-0000-0000-0000-000000000000'::uuid),
    product_id
  )
  where notification_type = 'low_stock' and is_active_alert = true;

-- -----------------------------------------------------------------------------
-- 16. Smart Expense Management Tables (categories, raw materials, staff, utilities)
-- -----------------------------------------------------------------------------
create table if not exists public.expense_categories (
  category_id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  default_frequency text not null default 'one_time',
  created_at timestamptz not null default now()
);

insert into public.expense_categories (slug, name, default_frequency)
values
  ('raw_materials', 'Raw Materials', 'one_time'),
  ('staff_salary', 'Staff Salary', 'monthly'),
  ('travel', 'Travel & Delivery', 'daily'),
  ('utilities', 'Electricity & Utilities', 'monthly'),
  ('other', 'Other Expenses', 'one_time')
on conflict (slug) do update set
  name = excluded.name,
  default_frequency = excluded.default_frequency;

alter table public.expense_categories enable row level security;
drop policy if exists "expense_categories_select_auth" on public.expense_categories;
create policy "expense_categories_select_auth" on public.expense_categories
  for select to authenticated using (true);
grant select on public.expense_categories to authenticated;
grant select, insert, update, delete on public.expense_categories to service_role;

alter table public.expenses
  add column if not exists business_id uuid references public.businesses (business_id) on delete cascade,
  add column if not exists category_id uuid references public.expense_categories (category_id) on delete set null,
  add column if not exists frequency text not null default 'one_time',
  add column if not exists billing_period text not null default '',
  add column if not exists payment_status text not null default 'paid',
  add column if not exists due_date date,
  add column if not exists payment_date date,
  add column if not exists source_type text not null default 'manual',
  add column if not exists source_id uuid,
  add column if not exists supplier_name text not null default '',
  add column if not exists updated_at timestamptz not null default now();

create index if not exists idx_expenses_business_id on public.expenses (business_id);
create index if not exists idx_expenses_category_id on public.expenses (category_id);
create unique index if not exists idx_expenses_source_unique
  on public.expenses (user_id, source_type, source_id)
  where source_id is not null;

create table if not exists public.raw_materials (
  material_id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (business_id) on delete cascade,
  material_name text not null,
  unit text not null default 'kg',
  available_stock numeric(14, 3) not null default 0 check (available_stock >= 0),
  consumed_stock numeric(14, 3) not null default 0 check (consumed_stock >= 0),
  avg_unit_cost numeric(14, 2) not null default 0 check (avg_unit_cost >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.raw_materials enable row level security;
drop policy if exists "raw_materials_own_all" on public.raw_materials;
create policy "raw_materials_own_all" on public.raw_materials
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
grant select, insert, update, delete on public.raw_materials to authenticated, service_role;

create table if not exists public.raw_material_purchases (
  purchase_id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (business_id) on delete cascade,
  material_id uuid not null references public.raw_materials (material_id) on delete cascade,
  expense_id uuid references public.expenses (id) on delete set null,
  material_name text not null,
  quantity numeric(14, 3) not null check (quantity > 0),
  unit text not null default 'kg',
  total_amount numeric(14, 2) not null check (total_amount >= 0),
  unit_cost numeric(14, 2) not null default 0,
  supplier_name text not null default '',
  frequency text not null default 'one_time',
  billing_period text not null default '',
  purchase_date date not null default current_date,
  payment_status text not null default 'paid' check (payment_status in ('paid', 'pending')),
  notes text not null default '',
  created_at timestamptz not null default now()
);
alter table public.raw_material_purchases enable row level security;
drop policy if exists "raw_material_purchases_own_all" on public.raw_material_purchases;
create policy "raw_material_purchases_own_all" on public.raw_material_purchases
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
grant select, insert, update, delete on public.raw_material_purchases to authenticated, service_role;

create table if not exists public.employees (
  employee_id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (business_id) on delete cascade,
  employee_name text not null,
  job_role text not null,
  employee_count integer not null default 1 check (employee_count >= 1),
  salary_per_employee numeric(14, 2) not null check (salary_per_employee >= 0),
  total_salary numeric(14, 2) generated always as (employee_count * salary_per_employee) stored,
  salary_frequency text not null default 'monthly' check (salary_frequency in ('weekly', 'monthly', 'custom')),
  joining_date date not null default current_date,
  payment_day integer not null default 1 check (payment_day between 1 and 31),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.employees enable row level security;
drop policy if exists "employees_own_all" on public.employees;
create policy "employees_own_all" on public.employees
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
grant select, insert, update, delete on public.employees to authenticated, service_role;

create table if not exists public.salary_payments (
  payment_id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (business_id) on delete cascade,
  employee_id uuid not null references public.employees (employee_id) on delete cascade,
  expense_id uuid references public.expenses (id) on delete set null,
  billing_period text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  payment_status text not null default 'paid' check (payment_status in ('paid', 'pending')),
  payment_date date,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.salary_payments enable row level security;
drop policy if exists "salary_payments_own_all" on public.salary_payments;
create policy "salary_payments_own_all" on public.salary_payments
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
grant select, insert, update, delete on public.salary_payments to authenticated, service_role;

create table if not exists public.utility_bills (
  bill_id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (business_id) on delete cascade,
  expense_id uuid references public.expenses (id) on delete set null,
  utility_type text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  frequency text not null default 'monthly' check (
    frequency in ('one_time', 'daily', 'weekly', 'monthly', 'bi_monthly', 'quarterly', 'yearly', 'custom')
  ),
  billing_period text not null default '',
  due_date date,
  payment_date date,
  payment_status text not null default 'pending' check (payment_status in ('paid', 'pending')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.utility_bills enable row level security;
drop policy if exists "utility_bills_own_all" on public.utility_bills;
create policy "utility_bills_own_all" on public.utility_bills
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
grant select, insert, update, delete on public.utility_bills to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 17. Daily Business Tracking, Recipe Costing & Accurate Profit Tables
-- (See supabase/daily_tracking_migration.sql for standalone idempotent script)
-- -----------------------------------------------------------------------------
alter table public.inventory
  add column if not exists business_id uuid references public.businesses (business_id) on delete cascade,
  add column if not exists unit text not null default 'pieces',
  add column if not exists production_unit_cost numeric(12, 2);

alter table public.sales
  add column if not exists unit_cost numeric(14, 2),
  add column if not exists total_cost numeric(14, 2);

alter table public.expenses
  add column if not exists expense_name text not null default '',
  add column if not exists payment_method text not null default '',
  add column if not exists is_quick_daily boolean not null default false,
  add column if not exists period_start date,
  add column if not exists period_end date,
  add column if not exists custom_period_days integer;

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
alter table public.daily_stock_records enable row level security;
drop policy if exists "daily_stock_records_own_all" on public.daily_stock_records;
create policy "daily_stock_records_own_all" on public.daily_stock_records
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
grant select, insert, update, delete on public.daily_stock_records to authenticated, service_role;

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
alter table public.stock_movements enable row level security;
drop policy if exists "stock_movements_own_all" on public.stock_movements;
create policy "stock_movements_own_all" on public.stock_movements
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
grant select, insert, update, delete on public.stock_movements to authenticated, service_role;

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
alter table public.product_recipes enable row level security;
drop policy if exists "product_recipes_own_all" on public.product_recipes;
create policy "product_recipes_own_all" on public.product_recipes
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
grant select, insert, update, delete on public.product_recipes to authenticated, service_role;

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
alter table public.production_batches enable row level security;
drop policy if exists "production_batches_own_all" on public.production_batches;
create policy "production_batches_own_all" on public.production_batches
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
grant select, insert, update, delete on public.production_batches to authenticated, service_role;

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
alter table public.daily_profit_summaries enable row level security;
drop policy if exists "daily_profit_summaries_own_all" on public.daily_profit_summaries;
create policy "daily_profit_summaries_own_all" on public.daily_profit_summaries
  for all to authenticated using ((select auth.uid()) = founder_id) with check ((select auth.uid()) = founder_id);
grant select, insert, update, delete on public.daily_profit_summaries to authenticated, service_role;
