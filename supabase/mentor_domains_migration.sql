-- =============================================================================
-- Udyora Migration: Normalized mentor_domains relation, RLS, and public mentor fields
-- Idempotent & non-destructive: preserves all existing mentors and bookings.
-- =============================================================================

-- 1. Add safe public directory columns to public.mentors so founders can discover
--    eligible mentors without querying private fields on public.profiles (email/phone).
alter table public.mentors
  add column if not exists display_name text not null default '',
  add column if not exists verification_status text not null default 'pending'
    check (verification_status in ('verified', 'pending', 'rejected'));

-- Backfill display_name and verification_status from existing profiles cleanly
update public.mentors m
set
  display_name = coalesce(nullif(btrim(m.display_name), ''), p.full_name, 'Mentor'),
  verification_status = coalesce(p.verification_status, m.verification_status, 'pending')
from public.profiles p
where p.id = m.user_id;

-- Keep mentors.display_name & mentors.verification_status synced when profiles updates
create or replace function public.sync_mentor_public_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role = 'mentor' then
    update public.mentors
    set
      display_name = coalesce(nullif(btrim(new.full_name), ''), display_name, 'Mentor'),
      verification_status = coalesce(new.verification_status, verification_status, 'pending')
    where user_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_mentor_public_profile on public.profiles;
create trigger trg_sync_mentor_public_profile
  after insert or update of full_name, verification_status on public.profiles
  for each row execute function public.sync_mentor_public_profile();

-- 2. Create normalized mentor_domains table with duplicate prevention
create table if not exists public.mentor_domains (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.mentors (id) on delete cascade,
  domain_id text not null check (btrim(domain_id) <> ''),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  unique (mentor_id, domain_id)
);

create index if not exists idx_mentor_domains_mentor_id on public.mentor_domains (mentor_id);
create index if not exists idx_mentor_domains_domain_id on public.mentor_domains (domain_id);
create unique index if not exists idx_mentor_domains_one_primary
  on public.mentor_domains (mentor_id)
  where is_primary = true;

-- 3. Backfill mentor_domains from existing mentors.business_domain and secondary_domains
insert into public.mentor_domains (mentor_id, domain_id, is_primary)
select
  m.id,
  nullif(btrim(m.business_domain), ''),
  true
from public.mentors m
where nullif(btrim(m.business_domain), '') is not null
on conflict (mentor_id, domain_id) do update
  set is_primary = excluded.is_primary;

insert into public.mentor_domains (mentor_id, domain_id, is_primary)
select
  m.id,
  nullif(btrim(sec.val), ''),
  false
from public.mentors m
cross join lateral jsonb_array_elements_text(coalesce(m.secondary_domains, '[]'::jsonb)) as sec(val)
where nullif(btrim(sec.val), '') is not null
  and nullif(btrim(sec.val), '') <> coalesce(nullif(btrim(m.business_domain), ''), '')
on conflict (mentor_id, domain_id) do nothing;

-- 4. Enable Row Level Security (RLS) on mentor_domains
alter table public.mentor_domains enable row level security;

drop policy if exists "mentor_domains_select_authenticated" on public.mentor_domains;
create policy "mentor_domains_select_authenticated" on public.mentor_domains
  for select to authenticated using (true);

drop policy if exists "mentor_domains_insert_own" on public.mentor_domains;
create policy "mentor_domains_insert_own" on public.mentor_domains
  for insert to authenticated
  with check (
    exists (
      select 1 from public.mentors m
      where m.id = mentor_domains.mentor_id
        and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "mentor_domains_update_own" on public.mentor_domains;
create policy "mentor_domains_update_own" on public.mentor_domains
  for update to authenticated
  using (
    exists (
      select 1 from public.mentors m
      where m.id = mentor_domains.mentor_id
        and m.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.mentors m
      where m.id = mentor_domains.mentor_id
        and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "mentor_domains_delete_own" on public.mentor_domains;
create policy "mentor_domains_delete_own" on public.mentor_domains
  for delete to authenticated
  using (
    exists (
      select 1 from public.mentors m
      where m.id = mentor_domains.mentor_id
        and m.user_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.mentor_domains to authenticated, service_role;
