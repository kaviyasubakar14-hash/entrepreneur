-- =============================================================================
-- Udyora Mentor Booking & Payments Migration
-- Run this script once in Supabase Dashboard -> SQL Editor (idempotent & safe).
-- Fixes: "Could not find the 'booking_code' column of 'mentor_requests'"
-- and creates public.payments for booking payment history & simulated checkout.
-- Preserves all existing records and tables.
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

-- 1. Add missing booking columns to public.mentor_requests
alter table public.mentor_requests
  add column if not exists booking_code text default '',
  add column if not exists mentor_user_id uuid references public.profiles (id) on delete cascade,
  add column if not exists session_date text default '',
  add column if not exists session_time text default '',
  add column if not exists session_duration_minutes integer not null default 45,
  add column if not exists topic text default '',
  add column if not exists notes text default '',
  add column if not exists session_price numeric(10, 2) not null default 0,
  add column if not exists founder_name text default '',
  add column if not exists founder_business text default '',
  add column if not exists mentor_name text default '',
  add column if not exists meeting_mode text default '',
  add column if not exists meeting_platform text default '',
  add column if not exists meeting_url text default '',
  add column if not exists meeting_venue_name text default '',
  add column if not exists meeting_address text default '',
  add column if not exists meeting_city text default '',
  add column if not exists meeting_instructions text default '',
  add column if not exists payment_id uuid,
  add column if not exists payment_status text not null default 'pending',
  add column if not exists payment_transaction_id text default '',
  add column if not exists paid_at timestamptz,
  add column if not exists cancellation_policy text default '',
  add column if not exists reschedule_info jsonb,
  add column if not exists reminder_sent boolean not null default false,
  add column if not exists history jsonb not null default '[]'::jsonb,
  add column if not exists review jsonb;

-- Ensure request_status supports full booking lifecycle
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'mentor_requests_request_status_check') then
    alter table public.mentor_requests drop constraint mentor_requests_request_status_check;
  end if;
  alter table public.mentor_requests
    add constraint mentor_requests_request_status_check check (
      request_status in (
        'pending',
        'accepted',
        'accepted_awaiting_payment',
        'confirmed',
        'reschedule_requested',
        'rejected',
        'completed',
        'cancelled'
      )
    );
end $$;

create index if not exists idx_mentor_requests_founder_id on public.mentor_requests (founder_id);
create index if not exists idx_mentor_requests_mentor_id on public.mentor_requests (mentor_id);
create index if not exists idx_mentor_requests_mentor_user_id on public.mentor_requests (mentor_user_id);

-- 2. Create public.payments (demo simulated + server-verified Razorpay records)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null default 'mentor_booking' check (entity_type in ('mentor_booking', 'distributor_order')),
  booking_id uuid references public.mentor_requests (id) on delete cascade,
  order_id uuid references public.distributor_requests (id) on delete cascade,
  founder_id uuid not null references public.profiles (id) on delete cascade,
  mentor_id uuid references public.mentors (id) on delete cascade,
  mentor_user_id uuid references public.profiles (id) on delete cascade,
  distributor_id uuid references public.distributors (id) on delete cascade,
  distributor_user_id uuid references public.profiles (id) on delete cascade,
  payer_user_id uuid references public.profiles (id) on delete cascade,
  recipient_user_id uuid references public.profiles (id) on delete cascade,
  recipient_name text default '',
  payment_purpose text default '',
  is_demo boolean not null default true,
  gateway text not null default 'demo_simulated',
  gateway_order_id text not null,
  gateway_payment_id text default '',
  gateway_signature text default '',
  transaction_id text default '',
  amount_inr numeric(12, 2) not null default 0,
  amount_paise integer not null default 0,
  currency text not null default 'INR',
  status text not null default 'created' check (status in ('created', 'pending', 'paid', 'failed', 'refunded')),
  failure_reason text default '',
  refund_id text default '',
  refunded_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_payments_booking_id on public.payments (booking_id);
create index if not exists idx_payments_order_id on public.payments (order_id);
create index if not exists idx_payments_founder_id on public.payments (founder_id);
create index if not exists idx_payments_mentor_id on public.payments (mentor_id);
create index if not exists idx_payments_distributor_id on public.payments (distributor_id);

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

alter table public.payments enable row level security;
drop policy if exists "payments_select_participant" on public.payments;
create policy "payments_select_participant" on public.payments
  for select to authenticated using (
    (select auth.uid()) = founder_id
    or (select auth.uid()) = mentor_user_id
    or (select auth.uid()) = distributor_user_id
    or (select auth.uid()) = payer_user_id
    or (select auth.uid()) = recipient_user_id
  );

revoke all on public.payments from anon;
grant select, insert, update, delete on public.payments to authenticated, service_role;

notify pgrst, 'reload schema';
