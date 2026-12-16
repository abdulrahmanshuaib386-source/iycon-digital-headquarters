-- IYCON Digital Headquarters
-- Migration 009: Member profiles, private data protection and signed-in directory.
-- Apply once in Supabase Dashboard -> SQL Editor -> New query.
begin;

-- 1. Extend the existing profile table without replacing existing identity records.
alter table public.profiles
  add column if not exists full_name text,
  add column if not exists phone_number text,
  add column if not exists state_of_residence text,
  add column if not exists area_of_residence text,
  add column if not exists lga text,
  add column if not exists locality text,
  add column if not exists clan_name text,
  add column if not exists family_name text,
  add column if not exists date_of_birth date,
  add column if not exists occupation text,
  add column if not exists bio text;

-- Backfill names from the existing display_name field.
update public.profiles
set full_name = coalesce(nullif(trim(full_name), ''), nullif(trim(display_name), '')),
    updated_at = now()
where full_name is null or trim(full_name) = '';

-- 2. Keep the existing email private in profiles. New accounts get a profile
-- row automatically; the email comes from the trusted auth.users record.
create or replace function public.iycon_sync_auth_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'display_name'),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'display_name')
  )
  on conflict (id) do update
    set email = excluded.email,
        display_name = coalesce(excluded.display_name, public.profiles.display_name),
        full_name = coalesce(excluded.full_name, public.profiles.full_name),
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists iycon_auth_user_profile_sync on auth.users;
create trigger iycon_auth_user_profile_sync
after insert or update of email, raw_user_meta_data on auth.users
for each row execute function public.iycon_sync_auth_profile();

-- 3. Maintain updated_at automatically.
create or replace function public.iycon_touch_profile_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists iycon_profiles_touch_updated_at on public.profiles;
create trigger iycon_profiles_touch_updated_at
before update on public.profiles
for each row execute function public.iycon_touch_profile_updated_at();

-- 4. Explicitly permit a signed-in user to create/update their own profile.
-- The auth trigger normally creates the initial row first; this policy also
-- supports safe self-service profile creation if a row is ever missing.
drop policy if exists profiles_insert_self on public.profiles;
create policy profiles_insert_self on public.profiles
for insert to authenticated
with check (id = auth.uid());

-- Existing select policy remains: own profile or Super Admin only.
-- Existing update policy remains: own profile only.
-- Remove broad update privileges and grant only editable profile columns.
revoke update on table public.profiles from anon, authenticated;
grant update (
  display_name,
  avatar_url,
  full_name,
  phone_number,
  state_of_residence,
  area_of_residence,
  lga,
  locality,
  clan_name,
  family_name,
  date_of_birth,
  occupation,
  bio,
  updated_at
) on public.profiles to authenticated;

-- Prevent normal users from changing email, membership status, identity ID,
-- creation timestamp or other protected fields through the Data API.
revoke insert on table public.profiles from anon, authenticated;
grant insert (
  id,
  display_name,
  avatar_url,
  full_name,
  phone_number,
  state_of_residence,
  area_of_residence,
  lga,
  locality,
  clan_name,
  family_name,
  date_of_birth,
  occupation,
  bio
) on public.profiles to authenticated;

-- 5. A deliberately limited directory view. Email and date_of_birth are
-- excluded completely. The view is readable only by authenticated members.
create or replace view public.member_directory
with (security_barrier = true)
as
select
  p.id,
  coalesce(nullif(trim(p.full_name), ''), p.display_name) as full_name,
  p.phone_number,
  p.state_of_residence,
  p.area_of_residence,
  p.lga,
  p.locality,
  p.clan_name,
  p.family_name,
  p.occupation,
  p.bio,
  p.avatar_url,
  p.membership_status,
  p.created_at
from public.profiles p
where p.membership_status not in ('suspended', 'rejected');

revoke all on public.member_directory from public, anon;
grant select on public.member_directory to authenticated;

-- 6. Keep private profile records unavailable to unauthenticated clients.
alter table public.profiles enable row level security;

commit;
