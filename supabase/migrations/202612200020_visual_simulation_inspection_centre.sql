-- IYCON Phase 8: Isolated Visual Simulation & Inspection Centre
-- All simulation data is stored separately from live organisational records.
begin;

create table if not exists public.iycon_simulation_sessions (
  id uuid primary key default gen_random_uuid(),
  session_name text not null check (char_length(btrim(session_name)) between 3 and 120),
  description text not null default '',
  module_name text not null check (module_name in (
    'Membership & Identity','Membership Administration','Presidential Continuity',
    'Meeting Centre','Meeting Register','Executive Register','Executive Notifications',
    'Communication Centre','Security & Access','Platform-wide Inspection'
  )),
  environment text not null default 'SIMULATION' check (environment = 'SIMULATION'),
  session_status text not null default 'active' check (session_status in ('active','completed')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.iycon_simulation_test_runs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.iycon_simulation_sessions(id) on delete cascade,
  test_name text not null check (char_length(btrim(test_name)) between 3 and 140),
  test_category text not null default 'functional'
    check (test_category in ('functional','security','permissions','mobile','performance','accessibility')),
  test_status text not null default 'not_tested'
    check (test_status in ('not_tested','running','passed','failed','blocked')),
  result_summary text not null default '',
  environment text not null default 'SIMULATION' check (environment = 'SIMULATION'),
  started_by uuid not null references auth.users(id) on delete restrict,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.iycon_simulation_test_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.iycon_simulation_sessions(id) on delete cascade,
  test_run_id uuid references public.iycon_simulation_test_runs(id) on delete set null,
  event_type text not null,
  event_description text not null,
  event_data jsonb not null default '{}'::jsonb,
  environment text not null default 'SIMULATION' check (environment = 'SIMULATION'),
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists iycon_sim_sessions_created_idx
  on public.iycon_simulation_sessions(created_at desc);
create index if not exists iycon_sim_test_runs_session_idx
  on public.iycon_simulation_test_runs(session_id,created_at desc);
create index if not exists iycon_sim_events_session_idx
  on public.iycon_simulation_test_events(session_id,created_at desc);

create or replace function public.iycon_is_simulation_authorized()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.has_platform_role('super_admin')
      or public.has_platform_role('software_development_officer');
$$;

create or replace function public.iycon_simulation_touch_updated_at()
returns trigger language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.iycon_simulation_protect_session()
returns trigger language plpgsql
set search_path = public
as $$
begin
  if new.created_by is distinct from old.created_by
     or new.environment <> 'SIMULATION' then
    raise exception 'Simulation ownership and environment are immutable';
  end if;
  if new.session_status = 'completed' and new.completed_at is null then
    new.completed_at := now();
  elsif new.session_status = 'active' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create or replace function public.iycon_simulation_protect_test()
returns trigger language plpgsql
set search_path = public
as $$
begin
  if new.session_id is distinct from old.session_id
     or new.started_by is distinct from old.started_by
     or new.test_name is distinct from old.test_name
     or new.test_category is distinct from old.test_category
     or new.environment <> 'SIMULATION' then
    raise exception 'Simulation test identity and environment are immutable';
  end if;
  if new.test_status = 'running' and new.started_at is null then
    new.started_at := now();
  end if;
  if new.test_status in ('passed','failed','blocked') and new.completed_at is null then
    new.completed_at := now();
  elsif new.test_status in ('running','not_tested') then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create or replace function public.iycon_simulation_record_session_event()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.session_status is distinct from old.session_status then
    insert into public.iycon_simulation_test_events
      (session_id,event_type,event_description,event_data,environment,recorded_by)
    values
      (new.id,'session_status_changed',
       'Simulation session status changed to ' || new.session_status,
       jsonb_build_object('previous_status',old.session_status,'new_status',new.session_status),
       'SIMULATION',auth.uid());
  end if;
  return new;
end;
$$;

create or replace function public.iycon_simulation_record_test_event()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.test_status is distinct from old.test_status then
    insert into public.iycon_simulation_test_events
      (session_id,test_run_id,event_type,event_description,event_data,environment,recorded_by)
    values
      (new.session_id,new.id,'status_changed',
       'Test status changed to ' || new.test_status,
       jsonb_build_object('previous_status',old.test_status,'new_status',new.test_status),
       'SIMULATION',auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists iycon_sim_sessions_touch on public.iycon_simulation_sessions;
create trigger iycon_sim_sessions_touch before update on public.iycon_simulation_sessions
for each row execute function public.iycon_simulation_touch_updated_at();
drop trigger if exists iycon_sim_sessions_protect on public.iycon_simulation_sessions;
create trigger iycon_sim_sessions_protect before update on public.iycon_simulation_sessions
for each row execute function public.iycon_simulation_protect_session();
drop trigger if exists iycon_sim_sessions_event on public.iycon_simulation_sessions;
create trigger iycon_sim_sessions_event after update on public.iycon_simulation_sessions
for each row execute function public.iycon_simulation_record_session_event();

drop trigger if exists iycon_sim_tests_touch on public.iycon_simulation_test_runs;
create trigger iycon_sim_tests_touch before update on public.iycon_simulation_test_runs
for each row execute function public.iycon_simulation_touch_updated_at();
drop trigger if exists iycon_sim_tests_protect on public.iycon_simulation_test_runs;
create trigger iycon_sim_tests_protect before update on public.iycon_simulation_test_runs
for each row execute function public.iycon_simulation_protect_test();
drop trigger if exists iycon_sim_tests_event on public.iycon_simulation_test_runs;
create trigger iycon_sim_tests_event after update on public.iycon_simulation_test_runs
for each row execute function public.iycon_simulation_record_test_event();

alter table public.iycon_simulation_sessions enable row level security;
alter table public.iycon_simulation_test_runs enable row level security;
alter table public.iycon_simulation_test_events enable row level security;

drop policy if exists iycon_sim_sessions_read on public.iycon_simulation_sessions;
create policy iycon_sim_sessions_read on public.iycon_simulation_sessions
for select to authenticated using (public.iycon_is_simulation_authorized());

drop policy if exists iycon_sim_sessions_insert on public.iycon_simulation_sessions;
create policy iycon_sim_sessions_insert on public.iycon_simulation_sessions
for insert to authenticated with check (
  public.iycon_is_simulation_authorized()
  and created_by = auth.uid()
  and environment = 'SIMULATION'
);

drop policy if exists iycon_sim_sessions_update on public.iycon_simulation_sessions;
create policy iycon_sim_sessions_update on public.iycon_simulation_sessions
for update to authenticated
using (public.iycon_is_simulation_authorized())
with check (public.iycon_is_simulation_authorized() and environment = 'SIMULATION');

drop policy if exists iycon_sim_tests_read on public.iycon_simulation_test_runs;
create policy iycon_sim_tests_read on public.iycon_simulation_test_runs
for select to authenticated using (public.iycon_is_simulation_authorized());

drop policy if exists iycon_sim_tests_insert on public.iycon_simulation_test_runs;
create policy iycon_sim_tests_insert on public.iycon_simulation_test_runs
for insert to authenticated with check (
  public.iycon_is_simulation_authorized()
  and started_by = auth.uid()
  and environment = 'SIMULATION'
  and exists (
    select 1 from public.iycon_simulation_sessions s
    where s.id = session_id and s.session_status = 'active'
  )
);

drop policy if exists iycon_sim_tests_update on public.iycon_simulation_test_runs;
create policy iycon_sim_tests_update on public.iycon_simulation_test_runs
for update to authenticated
using (public.iycon_is_simulation_authorized())
with check (public.iycon_is_simulation_authorized() and environment = 'SIMULATION');

drop policy if exists iycon_sim_events_read on public.iycon_simulation_test_events;
create policy iycon_sim_events_read on public.iycon_simulation_test_events
for select to authenticated using (public.iycon_is_simulation_authorized());

drop policy if exists iycon_sim_events_insert on public.iycon_simulation_test_events;
create policy iycon_sim_events_insert on public.iycon_simulation_test_events
for insert to authenticated with check (
  public.iycon_is_simulation_authorized()
  and recorded_by = auth.uid()
  and environment = 'SIMULATION'
);

revoke all on public.iycon_simulation_sessions from anon;
revoke all on public.iycon_simulation_test_runs from anon;
revoke all on public.iycon_simulation_test_events from anon;
grant select,insert,update on public.iycon_simulation_sessions to authenticated;
grant select,insert,update on public.iycon_simulation_test_runs to authenticated;
grant select,insert on public.iycon_simulation_test_events to authenticated;
grant execute on function public.iycon_is_simulation_authorized() to authenticated;

notify pgrst, 'reload schema';
commit;
