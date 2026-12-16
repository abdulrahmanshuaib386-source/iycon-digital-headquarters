-- IYCON Migration 007: Executive Office Operations
-- Requires Migration 002 (public.executive_offices) and Migration 001 (has_platform_role).
begin;

create table if not exists public.office_workspace_members (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.executive_offices(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  access_level text not null default 'member'
    check (access_level in ('office_head','officer','member','viewer')),
  is_active boolean not null default true,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (office_id,user_id)
);
create index if not exists office_workspace_members_user_idx
  on public.office_workspace_members(user_id) where is_active;

create or replace function public.is_office_workspace_member(target_office uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.office_workspace_members m
    where m.office_id = target_office
      and m.user_id = auth.uid()
      and m.is_active = true
  );
$$;

create table if not exists public.office_responsibilities (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.executive_offices(id) on delete cascade,
  title text not null,
  description text,
  priority text not null default 'normal' check (priority in ('low','normal','high','critical')),
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.office_tasks (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.executive_offices(id) on delete cascade,
  title text not null,
  description text,
  assigned_to uuid references auth.users(id) on delete set null,
  created_by uuid not null references auth.users(id) on delete restrict,
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'open' check (status in ('open','in_progress','blocked','completed','cancelled')),
  due_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists office_tasks_office_status_idx on public.office_tasks(office_id,status,created_at desc);
create index if not exists office_tasks_assignee_idx on public.office_tasks(assigned_to,status);

create table if not exists public.office_correspondence (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.executive_offices(id) on delete cascade,
  direction text not null check (direction in ('incoming','outgoing','internal')),
  reference_number text,
  subject text not null,
  body text,
  sender_name text,
  recipient_name text,
  status text not null default 'received' check (status in ('draft','received','under_review','replied','dispatched','archived')),
  confidentiality text not null default 'office' check (confidentiality in ('office','restricted')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists office_correspondence_office_date_idx
  on public.office_correspondence(office_id,created_at desc);

create table if not exists public.office_documents (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.executive_offices(id) on delete cascade,
  title text not null,
  description text,
  document_type text not null default 'general',
  storage_path text not null,
  file_name text not null,
  mime_type text,
  file_size bigint check (file_size is null or file_size >= 0),
  visibility text not null default 'office' check (visibility in ('office','restricted')),
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index if not exists office_documents_office_date_idx on public.office_documents(office_id,created_at desc);

create table if not exists public.office_activity_logs (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.executive_offices(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  activity_type text not null,
  description text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists office_activity_logs_office_date_idx
  on public.office_activity_logs(office_id,created_at desc);

create table if not exists public.office_notifications (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.executive_offices(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text,
  category text not null default 'office',
  action_url text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists office_notifications_user_idx
  on public.office_notifications(user_id,created_at desc) where read_at is null;

alter table public.office_workspace_members enable row level security;
alter table public.office_responsibilities enable row level security;
alter table public.office_tasks enable row level security;
alter table public.office_correspondence enable row level security;
alter table public.office_documents enable row level security;
alter table public.office_activity_logs enable row level security;
alter table public.office_notifications enable row level security;

-- Membership is assigned by a Super Administrator, never self-appointed.
drop policy if exists office_members_read_self_admin on public.office_workspace_members;
create policy office_members_read_self_admin on public.office_workspace_members
for select to authenticated
using (user_id = auth.uid() or public.has_platform_role('super_admin'));
drop policy if exists office_members_admin_manage on public.office_workspace_members;
create policy office_members_admin_manage on public.office_workspace_members
for all to authenticated
using (public.has_platform_role('super_admin'))
with check (public.has_platform_role('super_admin'));

-- Office members can collaborate inside their own office; Super Admin has oversight.
do $policies$
declare t text;
begin
  foreach t in array array[
    'office_responsibilities','office_tasks','office_correspondence',
    'office_documents','office_activity_logs'
  ] loop
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (public.is_office_workspace_member(office_id) or public.has_platform_role(''super_admin''))',
      t || '_read', t
    );
  end loop;
end
$policies$;

-- Correct actor ownership checks for activity logs and content inserts.
drop policy if exists office_responsibilities_insert on public.office_responsibilities;
create policy office_responsibilities_insert on public.office_responsibilities
for insert to authenticated
with check (created_by = auth.uid() and (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin')));

drop policy if exists office_activity_logs_insert on public.office_activity_logs;
create policy office_activity_logs_insert on public.office_activity_logs
for insert to authenticated
with check (actor_id = auth.uid() and (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin')));

drop policy if exists office_tasks_insert on public.office_tasks;
create policy office_tasks_insert on public.office_tasks
for insert to authenticated
with check (created_by = auth.uid() and (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin')));

drop policy if exists office_correspondence_insert on public.office_correspondence;
create policy office_correspondence_insert on public.office_correspondence
for insert to authenticated
with check (created_by = auth.uid() and (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin')));

drop policy if exists office_documents_insert on public.office_documents;
create policy office_documents_insert on public.office_documents
for insert to authenticated
with check (uploaded_by = auth.uid() and (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin')));

drop policy if exists office_correspondence_read on public.office_correspondence;
create policy office_correspondence_read on public.office_correspondence
for select to authenticated
using (
  (public.is_office_workspace_member(office_id) and confidentiality = 'office')
  or (public.has_platform_role('super_admin'))
  or exists (
    select 1 from public.office_workspace_members m
    where m.office_id = office_correspondence.office_id
      and m.user_id = auth.uid() and m.is_active = true
      and m.access_level = 'office_head'
  )
);

drop policy if exists office_documents_read on public.office_documents;
create policy office_documents_read on public.office_documents
for select to authenticated
using (
  (public.is_office_workspace_member(office_id) and visibility = 'office')
  or public.has_platform_role('super_admin')
  or exists (
    select 1 from public.office_workspace_members m
    where m.office_id = office_documents.office_id
      and m.user_id = auth.uid() and m.is_active = true
      and m.access_level = 'office_head'
  )
);

-- Office members and Super Admin can update operational records.
drop policy if exists office_responsibilities_update on public.office_responsibilities;
create policy office_responsibilities_update on public.office_responsibilities
for update to authenticated
using (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin'))
with check (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin'));

drop policy if exists office_tasks_update on public.office_tasks;
create policy office_tasks_update on public.office_tasks
for update to authenticated
using (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin'))
with check (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin'));

drop policy if exists office_correspondence_update on public.office_correspondence;
create policy office_correspondence_update on public.office_correspondence
for update to authenticated
using (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin'))
with check (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin'));

drop policy if exists office_documents_update on public.office_documents;
create policy office_documents_update on public.office_documents
for update to authenticated
using (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin'))
with check (public.is_office_workspace_member(office_id) or public.has_platform_role('super_admin'));

drop policy if exists office_notifications_read_own on public.office_notifications;
create policy office_notifications_read_own on public.office_notifications
for select to authenticated
using (user_id = auth.uid() or public.has_platform_role('super_admin'));
drop policy if exists office_notifications_update_own on public.office_notifications;
create policy office_notifications_update_own on public.office_notifications
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());
drop policy if exists office_notifications_insert_member on public.office_notifications;
create policy office_notifications_insert_member on public.office_notifications
for insert to authenticated
with check (
  public.is_office_workspace_member(office_id)
  and exists (
    select 1 from public.office_workspace_members m
    where m.office_id = office_notifications.office_id
      and m.user_id = office_notifications.user_id
      and m.is_active = true
  )
);

commit;
