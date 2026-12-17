-- IYCON Migration 024: Events, member support inbox and member-visible meeting registers
begin;

create table if not exists public.iycon_events (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 description text,
 event_type text not null default 'community',
 status text not null default 'published' check(status in ('draft','published','cancelled')),
 starts_at timestamptz,
 ends_at timestamptz,
 venue text,
 location text,
 cover_image_url text,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(ends_at is null or starts_at is null or ends_at >= starts_at)
);
create index if not exists iycon_events_dates_idx on public.iycon_events(starts_at,ends_at);
alter table public.iycon_events enable row level security;
drop policy if exists iycon_events_member_read on public.iycon_events;
create policy iycon_events_member_read on public.iycon_events for select to authenticated using(status='published' or public.has_platform_role('super_admin'));
drop policy if exists iycon_events_admin_manage on public.iycon_events;
create policy iycon_events_admin_manage on public.iycon_events for all to authenticated using(public.has_platform_role('super_admin')) with check(public.has_platform_role('super_admin'));

create table if not exists public.iycon_support_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 subject text not null,
 category text not null default 'general',
 priority text not null default 'normal' check(priority in ('low','normal','high','urgent')),
 message text not null,
 status text not null default 'open' check(status in ('open','in_progress','resolved','closed')),
 assigned_to uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists iycon_support_requests_status_idx on public.iycon_support_requests(status,created_at desc);
create index if not exists iycon_support_requests_user_idx on public.iycon_support_requests(user_id,created_at desc);
alter table public.iycon_support_requests enable row level security;
drop policy if exists iycon_support_member_read_own on public.iycon_support_requests;
create policy iycon_support_member_read_own on public.iycon_support_requests for select to authenticated using(user_id=auth.uid() or public.has_platform_role('super_admin'));
drop policy if exists iycon_support_member_create on public.iycon_support_requests;
create policy iycon_support_member_create on public.iycon_support_requests for insert to authenticated with check(user_id=auth.uid() and status='open');
drop policy if exists iycon_support_admin_update on public.iycon_support_requests;
create policy iycon_support_admin_update on public.iycon_support_requests for update to authenticated using(public.has_platform_role('super_admin')) with check(public.has_platform_role('super_admin'));

create table if not exists public.iycon_support_replies (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.iycon_support_requests(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 message text not null,
 is_staff_reply boolean not null default false,
 created_at timestamptz not null default now()
);
create index if not exists iycon_support_replies_request_idx on public.iycon_support_replies(request_id,created_at);
alter table public.iycon_support_replies enable row level security;
drop policy if exists iycon_support_replies_read on public.iycon_support_replies;
create policy iycon_support_replies_read on public.iycon_support_replies for select to authenticated using(
 exists(select 1 from public.iycon_support_requests r where r.id=request_id and (r.user_id=auth.uid() or public.has_platform_role('super_admin')))
);
drop policy if exists iycon_support_replies_insert on public.iycon_support_replies;
create policy iycon_support_replies_insert on public.iycon_support_replies for insert to authenticated with check(
 sender_id=auth.uid() and (
  (is_staff_reply=true and public.has_platform_role('super_admin'))
  or (is_staff_reply=false and exists(select 1 from public.iycon_support_requests r where r.id=request_id and r.user_id=auth.uid()))
 )
);

-- All signed-in members can view the shared meeting register and records for
-- meetings designated for members/public; invitation-only meetings remain private.
drop policy if exists meetings_member_register_read on public.meetings;
create policy meetings_member_register_read on public.meetings for select to authenticated using(
 access_level in ('members','public') or host_id=auth.uid()
 or public.is_meeting_participant(id) or public.has_platform_role('super_admin')
);
drop policy if exists meeting_attendance_member_register_read on public.meeting_attendance;
create policy meeting_attendance_member_register_read on public.meeting_attendance for select to authenticated using(
 exists(select 1 from public.meetings m where m.id=meeting_id and (m.access_level in ('members','public') or m.host_id=auth.uid() or public.is_meeting_participant(m.id)))
 or public.has_platform_role('super_admin')
);
drop policy if exists meeting_agenda_member_register_read on public.meeting_agenda_items;
create policy meeting_agenda_member_register_read on public.meeting_agenda_items for select to authenticated using(
 exists(select 1 from public.meetings m where m.id=meeting_id and (m.access_level in ('members','public') or m.host_id=auth.uid() or public.is_meeting_participant(m.id)))
 or public.has_platform_role('super_admin')
);
drop policy if exists meeting_minutes_member_register_read on public.meeting_minutes;
create policy meeting_minutes_member_register_read on public.meeting_minutes for select to authenticated using(
 exists(select 1 from public.meetings m where m.id=meeting_id and (m.access_level in ('members','public') or m.host_id=auth.uid() or public.is_meeting_participant(m.id)))
 or public.has_platform_role('super_admin')
);
drop policy if exists meeting_resolutions_member_register_read on public.meeting_resolutions;
create policy meeting_resolutions_member_register_read on public.meeting_resolutions for select to authenticated using(
 exists(select 1 from public.meetings m where m.id=meeting_id and (m.access_level in ('members','public') or m.host_id=auth.uid() or public.is_meeting_participant(m.id)))
 or public.has_platform_role('super_admin')
);
drop policy if exists meeting_highlights_member_register_read on public.meeting_highlights;
create policy meeting_highlights_member_register_read on public.meeting_highlights for select to authenticated using(
 (status='published' and visibility='members')
 or created_by=auth.uid()
 or exists(select 1 from public.meetings m where m.id=meeting_id and (m.access_level in ('members','public') or m.host_id=auth.uid() or public.is_meeting_participant(m.id)))
 or public.has_platform_role('super_admin')
);

notify pgrst,'reload schema';
commit;