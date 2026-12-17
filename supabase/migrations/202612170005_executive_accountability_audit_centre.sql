-- IYCON Executive Accountability & Audit Centre
create table if not exists public.executive_resolutions (
  id uuid primary key default gen_random_uuid(),
  office_id uuid references public.executive_offices(id) on delete set null,
  resolution_number text not null unique,
  title text not null,
  decision text not null,
  status text not null default 'active' check (status in ('active','implemented','superseded','withdrawn')),
  meeting_date date,
  recorded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists executive_resolutions_office_idx on public.executive_resolutions(office_id,created_at desc);
alter table public.executive_resolutions enable row level security;
drop policy if exists "Super admins manage executive resolutions" on public.executive_resolutions;
create policy "Super admins manage executive resolutions"
on public.executive_resolutions for all to authenticated
using (public.has_platform_role('super_admin'))
with check (public.has_platform_role('super_admin'));

create table if not exists public.executive_task_history (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  office_id uuid not null references public.executive_offices(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  previous_status text,
  new_status text,
  previous_assignee uuid,
  new_assignee uuid,
  due_at timestamptz,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists executive_task_history_created_idx on public.executive_task_history(created_at desc);
create index if not exists executive_task_history_office_idx on public.executive_task_history(office_id,created_at desc);
alter table public.executive_task_history enable row level security;
drop policy if exists "Super admins read executive task history" on public.executive_task_history;
create policy "Super admins read executive task history"
on public.executive_task_history for select to authenticated
using (public.has_platform_role('super_admin'));

create or replace function public.capture_executive_task_history()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_actor uuid;
  v_event text;
begin
  v_actor := auth.uid();
  if tg_op = 'INSERT' then
    insert into public.executive_task_history(task_id,office_id,actor_id,event_type,new_status,new_assignee,due_at,details)
    values(new.id,new.office_id,coalesce(v_actor,new.created_by),'task_created',new.status,new.assigned_to,new.due_at,jsonb_build_object('title',new.title));
    return new;
  end if;
  if old.status is distinct from new.status then
    v_event := case when new.status = 'completed' then 'task_completed' else 'task_status_changed' end;
    insert into public.executive_task_history(task_id,office_id,actor_id,event_type,previous_status,new_status,previous_assignee,new_assignee,due_at,details)
    values(new.id,new.office_id,v_actor,v_event,old.status,new.status,old.assigned_to,new.assigned_to,new.due_at,jsonb_build_object('title',new.title));
  end if;
  if old.assigned_to is distinct from new.assigned_to then
    insert into public.executive_task_history(task_id,office_id,actor_id,event_type,previous_status,new_status,previous_assignee,new_assignee,due_at,details)
    values(new.id,new.office_id,v_actor,'task_reassigned',old.status,new.status,old.assigned_to,new.assigned_to,new.due_at,jsonb_build_object('title',new.title));
  end if;
  if old.due_at is distinct from new.due_at then
    insert into public.executive_task_history(task_id,office_id,actor_id,event_type,previous_status,new_status,previous_assignee,new_assignee,due_at,details)
    values(new.id,new.office_id,v_actor,'task_deadline_changed',old.status,new.status,old.assigned_to,new.assigned_to,new.due_at,jsonb_build_object('title',new.title,'previous_due_at',old.due_at));
  end if;
  return new;
end $$;

drop trigger if exists executive_task_history_capture on public.office_tasks;
create trigger executive_task_history_capture
after insert or update of status,assigned_to,due_at on public.office_tasks
for each row execute function public.capture_executive_task_history();

-- Existing task records are intentionally not backfilled: this history starts at migration activation.
