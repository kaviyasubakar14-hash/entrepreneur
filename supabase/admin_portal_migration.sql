-- =============================================================================
-- Udyora Admin Portal, Mentor Approval Workflow & Audit Log Migration
-- Run this script once in Supabase Dashboard -> SQL Editor (idempotent & safe).
-- Preserves ALL existing users, profiles, businesses, sales, and records.
-- =============================================================================

-- 0. Ensure updated_at trigger helper exists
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

-- 1. Helper: database-backed admin role check (cannot be spoofed from frontend)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

-- 2. Extend public.profiles with account_status (keeps existing verification_status intact)
alter table public.profiles
  add column if not exists account_status text not null default 'active'
    check (account_status in ('active', 'suspended', 'pending', 'rejected'));

-- 3. Prevent non-admin authenticated users from escalating their own role or self-approving
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Allow trusted backend service_role (auth.uid() is null) and verified admins
  if (select auth.uid()) is null or public.is_admin() then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Only administrators may change account roles.';
  end if;

  if new.verification_status is distinct from old.verification_status then
    raise exception 'Only administrators may change verification status.';
  end if;

  if new.account_status is distinct from old.account_status then
    raise exception 'Only administrators may change account status.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_prevent_escalation on public.profiles;
create trigger trg_profiles_prevent_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

-- 4. Extend public.mentors with approval workflow fields & optional rich profile columns
alter table public.mentors
  add column if not exists display_name text not null default '',
  add column if not exists verification_status text not null default 'pending'
    check (verification_status in ('pending', 'approved', 'verified', 'rejected')),
  add column if not exists rejection_reason text not null default '',
  add column if not exists reviewed_by uuid references public.profiles (id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists business_domain text not null default 'other',
  add column if not exists secondary_domains jsonb not null default '[]'::jsonb,
  add column if not exists role_title text not null default '',
  add column if not exists location text not null default '',
  add column if not exists languages jsonb not null default '["English"]'::jsonb,
  add column if not exists session_price numeric(12, 2) not null default 1200,
  add column if not exists rating numeric(3, 2) not null default 5.00,
  add column if not exists review_count integer not null default 0,
  add column if not exists qualifications jsonb not null default '[]'::jsonb,
  add column if not exists areas_of_guidance jsonb not null default '[]'::jsonb,
  add column if not exists available_slots jsonb not null default '[]'::jsonb;

create index if not exists idx_mentors_verification_status on public.mentors (verification_status);

-- Sync existing mentors display_name & verification_status from linked profile (never auto-approves pending!)
update public.mentors m
set
  display_name = coalesce(nullif(m.display_name, ''), p.full_name, 'Mentor'),
  verification_status = case
    when p.verification_status in ('verified', 'approved') then 'approved'
    when p.verification_status = 'rejected' then 'rejected'
    else 'pending'
  end
from public.profiles p
where p.id = m.user_id;

-- Backfill missing public.mentors rows for any existing mentor account (e.g. pending mentor registrations)
insert into public.mentors (
  user_id,
  display_name,
  verification_status,
  expertise,
  experience,
  description,
  organization,
  availability,
  location
)
select
  p.id,
  coalesce(nullif(p.full_name, ''), 'Mentor'),
  case
    when p.verification_status in ('verified', 'approved') then 'approved'
    when p.verification_status = 'rejected' then 'rejected'
    else 'pending'
  end,
  'Business Advisory',
  0,
  coalesce(nullif(p.bio, ''), 'Mentor profile awaiting review.'),
  '',
  'Weekends (2–4 hrs/week)',
  coalesce(nullif(concat_ws(', ', nullif(p.city, ''), nullif(p.state, '')), ''), 'India')
from public.profiles p
where p.role = 'mentor'
  and not exists (
    select 1 from public.mentors m where m.user_id = p.id
  );

-- 5. Extend public.distributors with approval workflow fields
alter table public.distributors
  add column if not exists verification_status text not null default 'pending'
    check (verification_status in ('pending', 'approved', 'verified', 'rejected')),
  add column if not exists rejection_reason text not null default '',
  add column if not exists reviewed_by uuid references public.profiles (id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists service_locations jsonb not null default '[]'::jsonb,
  add column if not exists categories jsonb not null default '[]'::jsonb;

create index if not exists idx_distributors_verification_status on public.distributors (verification_status);

-- 6. Admin audit logs table (records every admin approve/reject/governance action)
create table if not exists public.admin_audit_logs (
  audit_id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_user_id uuid references public.profiles (id) on delete set null,
  target_role text not null default '',
  target_entity_id uuid,
  reason text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_logs_created on public.admin_audit_logs (created_at desc);
create index if not exists idx_admin_audit_logs_admin on public.admin_audit_logs (admin_id);
create index if not exists idx_admin_audit_logs_target on public.admin_audit_logs (target_user_id);

alter table public.admin_audit_logs enable row level security;
drop policy if exists "admin_audit_logs_select_admin" on public.admin_audit_logs;
create policy "admin_audit_logs_select_admin" on public.admin_audit_logs
  for select to authenticated using (public.is_admin());

drop policy if exists "admin_audit_logs_insert_admin" on public.admin_audit_logs;
create policy "admin_audit_logs_insert_admin" on public.admin_audit_logs
  for insert to authenticated with check (public.is_admin() and (select auth.uid()) = admin_id);

revoke all on public.admin_audit_logs from anon;
grant select, insert on public.admin_audit_logs to authenticated, service_role;

-- 7. Admin RLS read/update policies on profiles, mentors, distributors (strictly admin-only)
drop policy if exists "profiles_select_admin" on public.profiles;
create policy "profiles_select_admin" on public.profiles
  for select to authenticated using (public.is_admin());

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "mentors_select_admin_or_approved_or_own" on public.mentors;
create policy "mentors_select_admin_or_approved_or_own" on public.mentors
  for select to authenticated
  using (
    public.is_admin()
    or (select auth.uid()) = user_id
    or verification_status in ('approved', 'verified')
  );

drop policy if exists "mentors_update_admin" on public.mentors;
create policy "mentors_update_admin" on public.mentors
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "distributors_update_admin" on public.distributors;
create policy "distributors_update_admin" on public.distributors
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- =============================================================================
-- NOTE: To promote an existing Supabase Auth user to Admin securely, run:
--   update public.profiles set role = 'admin', verification_status = 'verified', account_status = 'active'
--   where email = 'YOUR_ADMIN_EMAIL@example.com';
-- Never expose admin creation or service-role keys in frontend code.
-- =============================================================================

notify pgrst, 'reload schema';
