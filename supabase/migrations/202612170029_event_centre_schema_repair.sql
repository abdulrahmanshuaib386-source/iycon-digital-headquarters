-- IYCON MIGRATION 029: EVENT CENTRE SCHEMA REPAIR
-- Safe to run even if Migration 024 was already applied.
begin;

create table if not exists public.iycon_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  event_type text not null default 'community',
  status text not null default 'draft',
  starts_at timestamptz,
  ends_at timestamptz,
  venue text,
  location text,
  cover_image_url text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.iycon_events
  add column if not exists title text,
  add column if not exists description text,
  add column if not exists event_type text default 'community',
  add column if not exists status text default 'draft',
  add column if not exists starts_at timestamptz,
  add column if not exists ends_at timestamptz,
  add column if not exists venue text,
  add column if not exists location text,
  add column if not exists cover_image_url text,
  add column if not exists created_by uuid references auth.users(id) on delete set null,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.iycon_events set
  event_type=coalesce(event_type,'community'),
  status=case when status in ('draft','published','cancelled') then status else 'draft' end,
  created_at=coalesce(created_at,now()),
  updated_at=coalesce(updated_at,now())
where event_type is null or status is null or status not in ('draft','published','cancelled')
   or created_at is null or updated_at is null;

create index if not exists iycon_events_dates_idx on public.iycon_events(starts_at,ends_at);
create index if not exists iycon_events_status_start_idx on public.iycon_events(status,starts_at);

alter table public.iycon_events enable row level security;
drop policy if exists iycon_events_member_read on public.iycon_events;
create policy iycon_events_member_read on public.iycon_events
  for select to authenticated
  using(status='published' or public.has_platform_role('super_admin'));

drop policy if exists iycon_events_admin_manage on public.iycon_events;
create policy iycon_events_admin_manage on public.iycon_events
  for all to authenticated
  using(public.has_platform_role('super_admin'))
  with check(public.has_platform_role('super_admin'));

grant select on public.iycon_events to authenticated;
grant insert,update,delete on public.iycon_events to authenticated;

create or replace function public.iycon_events_touch_updated_at()
returns trigger language plpgsql set search_path=public as $$
begin new.updated_at=now(); return new; end; $$;
drop trigger if exists iycon_events_touch_updated_at on public.iycon_events;
create trigger iycon_events_touch_updated_at before update on public.iycon_events
for each row execute function public.iycon_events_touch_updated_at();

notify pgrst,'reload schema';
commit;
