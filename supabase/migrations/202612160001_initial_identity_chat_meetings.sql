-- IYCON Digital Headquarters: identity, chat and meeting foundation
-- Apply through Supabase SQL Editor or Supabase CLI. Review governance roles before assigning users.
begin;

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  email text,
  avatar_url text,
  membership_status text not null default 'unverified'
    check (membership_status in ('unverified','pending','active','suspended','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.platform_roles (
  id uuid primary key default gen_random_uuid(),
  role_key text not null unique,
  role_name text not null,
  description text,
  created_at timestamptz not null default now()
);

insert into public.platform_roles(role_key,role_name,description) values
 ('super_admin','Super Administrator','Institution-wide platform administration'),
 ('software_development_officer','Software and Development Officer','Technical operations and platform maintenance'),
 ('member','Member','Standard authenticated member'),
 ('moderator','Community Moderator','Moderation within explicitly assigned spaces')
on conflict (role_key) do nothing;

create table if not exists public.user_role_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id uuid not null references public.platform_roles(id) on delete restrict,
  scope_type text not null default 'global' check (scope_type in ('global','office','department','chat_room')),
  scope_id uuid,
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  revoked_at timestamptz,
  check ((scope_type = 'global' and scope_id is null) or (scope_type <> 'global' and scope_id is not null))
);
create index if not exists user_role_assignments_user_idx on public.user_role_assignments(user_id) where revoked_at is null;

create or replace function public.has_platform_role(required_role text)
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_role_assignments ura
    join public.platform_roles pr on pr.id = ura.role_id
    where ura.user_id = auth.uid()
      and pr.role_key = required_role
      and ura.scope_type = 'global'
      and ura.revoked_at is null
  );
$$;

create table if not exists public.chat_rooms (
  id uuid primary key default gen_random_uuid(),
  room_name text not null,
  room_type text not null check (room_type in ('public','group','private','anonymous','executive','departmental')),
  description text,
  created_by uuid references auth.users(id) on delete set null,
  is_active boolean not null default true,
  requires_approval boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_room_members (
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('owner','moderator','member')),
  joined_at timestamptz not null default now(),
  muted_until timestamptz,
  left_at timestamptz,
  primary key (room_id,user_id)
);
create index if not exists chat_room_members_user_idx on public.chat_room_members(user_id) where left_at is null;

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  anonymous_alias text,
  body text not null,
  reply_to uuid references public.chat_messages(id) on delete set null,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  check (length(trim(body)) > 0),
  check (anonymous_alias is null or length(anonymous_alias) <= 40)
);
create index if not exists chat_messages_room_created_idx on public.chat_messages(room_id,created_at desc);

create table if not exists public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text,
  file_size bigint check (file_size is null or file_size >= 0),
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.message_reactions (
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null,
  created_at timestamptz not null default now(),
  primary key(message_id,user_id,reaction)
);

create table if not exists public.message_reads (
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key(message_id,user_id)
);

create table if not exists public.message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique(message_id,reporter_id)
);

create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  meeting_type text not null check (meeting_type in ('executive_council','emergency_executive','committee','project_review','finance_administration','community','voice','video')),
  access_level text not null default 'invitation' check (access_level in ('public','members','invitation','executives')),
  modality text not null default 'video' check (modality in ('in_person','voice','video','hybrid')),
  status text not null default 'draft' check (status in ('draft','scheduled','live','completed','cancelled')),
  starts_at timestamptz,
  ends_at timestamptz,
  timezone text not null default 'Africa/Lagos',
  venue text,
  external_join_url text,
  provider text check (provider is null or provider in ('jitsi','other')),
  provider_room_name text unique,
  host_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create index if not exists meetings_starts_idx on public.meetings(starts_at);

create table if not exists public.meeting_participants (
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  participant_role text not null default 'participant' check (participant_role in ('host','co_host','presenter','participant')),
  invitation_status text not null default 'invited' check (invitation_status in ('invited','accepted','declined','tentative','removed')),
  invited_by uuid references auth.users(id) on delete set null,
  invited_at timestamptz not null default now(),
  responded_at timestamptz,
  primary key(meeting_id,user_id)
);

create table if not exists public.meeting_attendance (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  attendance_source text not null default 'online' check (attendance_source in ('online','manual')),
  recorded_by uuid references auth.users(id) on delete set null
);
create index if not exists meeting_attendance_lookup_idx on public.meeting_attendance(meeting_id,user_id);

create table if not exists public.meeting_agenda_items (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  title text not null,
  description text,
  sequence_no integer not null default 1,
  planned_minutes integer check (planned_minutes is null or planned_minutes > 0),
  presenter_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(meeting_id,sequence_no)
);

create table if not exists public.meeting_minutes (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null unique references public.meetings(id) on delete cascade,
  content text not null,
  status text not null default 'draft' check (status in ('draft','submitted','approved')),
  prepared_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.meeting_resolutions (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  resolution_text text not null,
  decision_status text not null default 'proposed' check (decision_status in ('proposed','approved','rejected','deferred')),
  moved_by uuid references auth.users(id) on delete set null,
  seconded_by uuid references auth.users(id) on delete set null,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.meeting_action_items (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  title text not null,
  description text,
  assigned_to uuid references auth.users(id) on delete set null,
  due_at timestamptz,
  status text not null default 'open' check (status in ('open','in_progress','completed','cancelled')),
  created_by uuid references auth.users(id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.meeting_chat_messages (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.meeting_recordings (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  storage_path text not null,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  consent_confirmed boolean not null default false,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  title text not null,
  body text,
  action_url text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_unread_idx on public.notifications(user_id,created_at desc) where read_at is null;

-- Membership and content visibility helpers.
create or replace function public.is_chat_room_member(target_room uuid)
returns boolean language sql stable security definer
set search_path = public
as $$
 select exists(select 1 from public.chat_room_members
   where room_id=target_room and user_id=auth.uid() and left_at is null);
$$;

create or replace function public.is_meeting_participant(target_meeting uuid)
returns boolean language sql stable security definer
set search_path = public
as $$
 select exists(select 1 from public.meeting_participants
   where meeting_id=target_meeting and user_id=auth.uid()
     and invitation_status in ('invited','accepted','tentative'))
 or exists(select 1 from public.meetings where id=target_meeting and host_id=auth.uid());
$$;

alter table public.profiles enable row level security;
alter table public.platform_roles enable row level security;
alter table public.user_role_assignments enable row level security;
alter table public.chat_rooms enable row level security;
alter table public.chat_room_members enable row level security;
alter table public.chat_messages enable row level security;
alter table public.message_attachments enable row level security;
alter table public.message_reactions enable row level security;
alter table public.message_reads enable row level security;
alter table public.message_reports enable row level security;
alter table public.meetings enable row level security;
alter table public.meeting_participants enable row level security;
alter table public.meeting_attendance enable row level security;
alter table public.meeting_agenda_items enable row level security;
alter table public.meeting_minutes enable row level security;
alter table public.meeting_resolutions enable row level security;
alter table public.meeting_action_items enable row level security;
alter table public.meeting_chat_messages enable row level security;
alter table public.meeting_recordings enable row level security;
alter table public.notifications enable row level security;

-- Profiles: users can read their own profile and update only their own basic profile.
create policy "profiles_select_self_or_admin" on public.profiles for select to authenticated
using (id=auth.uid() or public.has_platform_role('super_admin'));
create policy "profiles_update_self" on public.profiles for update to authenticated
using (id=auth.uid()) with check (id=auth.uid());

create policy "roles_read_authenticated" on public.platform_roles for select to authenticated using (true);
create policy "role_assignments_read_self_or_admin" on public.user_role_assignments for select to authenticated
using (user_id=auth.uid() or public.has_platform_role('super_admin'));
create policy "role_assignments_admin_manage" on public.user_role_assignments for all to authenticated
using (public.has_platform_role('super_admin')) with check (public.has_platform_role('super_admin'));

-- Rooms: public rooms are discoverable by signed-in users; private rooms require membership.
create policy "rooms_read_visible" on public.chat_rooms for select to authenticated
using ((room_type='public' and is_active) or public.is_chat_room_member(id) or created_by=auth.uid() or public.has_platform_role('super_admin'));
create policy "rooms_create_authenticated" on public.chat_rooms for insert to authenticated
with check (created_by=auth.uid() and room_type in ('public','group','private','anonymous'));
create policy "rooms_update_owner_admin" on public.chat_rooms for update to authenticated
using (created_by=auth.uid() or public.has_platform_role('super_admin'))
with check (created_by=auth.uid() or public.has_platform_role('super_admin'));

create policy "room_members_read" on public.chat_room_members for select to authenticated
using (user_id=auth.uid() or public.is_chat_room_member(room_id) or public.has_platform_role('super_admin'));
create policy "room_members_join_self" on public.chat_room_members for insert to authenticated
with check (user_id=auth.uid() and exists(select 1 from public.chat_rooms r where r.id=room_id and r.room_type='public' and r.is_active));
create policy "room_members_leave_self" on public.chat_room_members for update to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid());

create policy "messages_read_room_members" on public.chat_messages for select to authenticated
using (public.is_chat_room_member(room_id) or exists(select 1 from public.chat_rooms r where r.id=room_id and r.room_type='public' and r.is_active));
create policy "messages_send_room_members" on public.chat_messages for insert to authenticated
with check (sender_id=auth.uid() and (public.is_chat_room_member(room_id) or exists(select 1 from public.chat_rooms r where r.id=room_id and r.room_type='public' and r.is_active)));
create policy "messages_edit_own" on public.chat_messages for update to authenticated
using (sender_id=auth.uid()) with check (sender_id=auth.uid());

create policy "attachments_read_via_message" on public.message_attachments for select to authenticated
using (exists(select 1 from public.chat_messages m where m.id=message_id and
 (public.is_chat_room_member(m.room_id) or exists(select 1 from public.chat_rooms r where r.id=m.room_id and r.room_type='public' and r.is_active))));
create policy "attachments_add_own" on public.message_attachments for insert to authenticated
with check (uploaded_by=auth.uid() and exists(select 1 from public.chat_messages m where m.id=message_id and m.sender_id=auth.uid()));
create policy "reactions_read_visible" on public.message_reactions for select to authenticated
using (exists(select 1 from public.chat_messages m where m.id=message_id and (public.is_chat_room_member(m.room_id) or exists(select 1 from public.chat_rooms r where r.id=m.room_id and r.room_type='public' and r.is_active))));
create policy "reactions_manage_own" on public.message_reactions for all to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "reads_manage_own" on public.message_reads for all to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "reports_create_own" on public.message_reports for insert to authenticated with check (reporter_id=auth.uid());
create policy "reports_read_own_or_admin" on public.message_reports for select to authenticated
using (reporter_id=auth.uid() or public.has_platform_role('super_admin'));

-- Meetings: hosts and invited participants can see meeting records.
create policy "meetings_read_authorised" on public.meetings for select to authenticated
using (host_id=auth.uid() or public.is_meeting_participant(id) or access_level='public' or (access_level='members' and exists(select 1 from public.profiles p where p.id=auth.uid() and p.membership_status='active')) or public.has_platform_role('super_admin'));
create policy "meetings_create_self" on public.meetings for insert to authenticated with check (host_id=auth.uid());
create policy "meetings_update_host_admin" on public.meetings for update to authenticated
using (host_id=auth.uid() or public.has_platform_role('super_admin'))
with check (host_id=auth.uid() or public.has_platform_role('super_admin'));

create policy "meeting_participants_read_authorised" on public.meeting_participants for select to authenticated
using (user_id=auth.uid() or public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));
create policy "meeting_participants_host_manage" on public.meeting_participants for all to authenticated
using (exists(select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))))
with check (exists(select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))));

create policy "attendance_read_participants" on public.meeting_attendance for select to authenticated
using (user_id=auth.uid() or public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));
create policy "attendance_self_checkin" on public.meeting_attendance for insert to authenticated
with check (user_id=auth.uid() and public.is_meeting_participant(meeting_id));
create policy "attendance_self_checkout" on public.meeting_attendance for update to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid());

create policy "agenda_read_participants" on public.meeting_agenda_items for select to authenticated using (public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));
create policy "agenda_host_manage" on public.meeting_agenda_items for all to authenticated
using (exists(select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))))
with check (exists(select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))));

create policy "minutes_read_participants" on public.meeting_minutes for select to authenticated using (public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));
create policy "minutes_host_manage" on public.meeting_minutes for all to authenticated
using (exists(select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))))
with check (exists(select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))));

create policy "resolutions_read_participants" on public.meeting_resolutions for select to authenticated using (public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));
create policy "resolutions_host_manage" on public.meeting_resolutions for all to authenticated
using (exists(select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))))
with check (exists(select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))));

create policy "actions_read_participants" on public.meeting_action_items for select to authenticated using (assigned_to=auth.uid() or public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));
create policy "actions_host_manage" on public.meeting_action_items for all to authenticated
using (exists(select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))))
with check (exists(select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))));

create policy "meeting_chat_read_participants" on public.meeting_chat_messages for select to authenticated using (public.is_meeting_participant(meeting_id));
create policy "meeting_chat_send_participants" on public.meeting_chat_messages for insert to authenticated
with check (sender_id=auth.uid() and public.is_meeting_participant(meeting_id));

create policy "recordings_read_participants" on public.meeting_recordings for select to authenticated using (public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));
create policy "recordings_host_upload" on public.meeting_recordings for insert to authenticated
with check (uploaded_by=auth.uid() and exists(select 1 from public.meetings m where m.id=meeting_id and m.host_id=auth.uid()) and consent_confirmed=true);

create policy "notifications_read_own" on public.notifications for select to authenticated using (user_id=auth.uid());
create policy "notifications_update_own" on public.notifications for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

-- Enable realtime delivery for message and notification tables, safely if not already published.
do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    begin alter publication supabase_realtime add table public.chat_messages; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.meeting_chat_messages; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.notifications; exception when duplicate_object then null; end;
  end if;
end $$;

commit;
