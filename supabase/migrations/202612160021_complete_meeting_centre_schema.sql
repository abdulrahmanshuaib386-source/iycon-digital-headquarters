-- IYCON Migration 021
-- Complete and reconcile Meeting Centre schema.
-- Preserves legacy Executive Meetings by moving their references to
-- meeting_participants.executive_meeting_id, while reserving meeting_id
-- for the dedicated public.meetings table used by Meeting Centre.

begin;

-- ---------------------------------------------------------------------
-- 1. Meetings: LiveKit provider and call lifecycle fields
-- ---------------------------------------------------------------------
alter table public.meetings
  add column if not exists call_started_at timestamptz,
  add column if not exists call_ended_at timestamptz;

do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.meetings'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%provider%'
  loop
    execute format('alter table public.meetings drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.meetings
  add constraint meetings_provider_check
  check (provider is null or provider in ('jitsi','livekit','other'));

create index if not exists meetings_starts_idx
  on public.meetings(starts_at);
create index if not exists meetings_status_starts_idx
  on public.meetings(status, starts_at);

-- ---------------------------------------------------------------------
-- 2. Separate legacy Executive Meeting participant links from Meeting
--    Centre participant links. Never delete the legacy meeting records.
-- ---------------------------------------------------------------------
alter table public.meeting_participants
  add column if not exists executive_meeting_id uuid;

do $$
declare
  c record;
begin
  -- Preserve every currently linked legacy record before freeing meeting_id.
  update public.meeting_participants p
     set executive_meeting_id = p.meeting_id
   where p.meeting_id is not null
     and p.executive_meeting_id is null
     and exists (
       select 1 from public.executive_meetings em
       where em.id = p.meeting_id
     );

  -- Remove only meeting_id foreign keys that point to executive_meetings.
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.meeting_participants'::regclass
      and contype = 'f'
      and confrelid = 'public.executive_meetings'::regclass
  loop
    execute format(
      'alter table public.meeting_participants drop constraint %I',
      c.conname
    );
  end loop;

  -- Any remaining non-null meeting_id belonged to the old FK/table.
  -- The legacy value is now retained in executive_meeting_id.
  update public.meeting_participants p
     set executive_meeting_id = p.meeting_id
   where p.meeting_id is not null
     and p.executive_meeting_id is null;

  update public.meeting_participants
     set meeting_id = null
   where meeting_id is not null;
end $$;

-- Add/repair the explicit legacy FK.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.meeting_participants'::regclass
      and contype = 'f'
      and conkey = array[
        (select attnum from pg_attribute
         where attrelid = 'public.meeting_participants'::regclass
           and attname = 'executive_meeting_id')
      ]::smallint[]
      and confrelid = 'public.executive_meetings'::regclass
  ) then
    alter table public.meeting_participants
      add constraint meeting_participants_executive_meeting_id_fkey
      foreign key (executive_meeting_id)
      references public.executive_meetings(id)
      on delete cascade;
  end if;
end $$;

-- Ensure meeting_id points only to the Meeting Centre's meetings table.
do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_attribute a
      on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
    where c.contype = 'f'
      and c.conrelid = 'public.meeting_participants'::regclass
      and c.confrelid = 'public.meetings'::regclass
      and a.attname = 'meeting_id'
  ) then
    alter table public.meeting_participants
      add constraint meeting_participants_meeting_id_fkey
      foreign key (meeting_id)
      references public.meetings(id)
      on delete cascade;
  end if;
end $$;

create index if not exists meeting_participants_meeting_idx
  on public.meeting_participants(meeting_id);
create index if not exists meeting_participants_executive_meeting_idx
  on public.meeting_participants(executive_meeting_id);
create index if not exists meeting_participants_user_idx
  on public.meeting_participants(user_id);

-- ---------------------------------------------------------------------
-- 3. Participant invitations: hosts manage invitations; invitees respond
--    only to their own invitation.
-- ---------------------------------------------------------------------
alter table public.meeting_participants
  add column if not exists participant_role text not null default 'participant',
  add column if not exists invitation_status text not null default 'invited',
  add column if not exists invited_by uuid references auth.users(id) on delete set null,
  add column if not exists invited_at timestamptz not null default now(),
  add column if not exists responded_at timestamptz;

alter table public.meeting_participants
  alter column meeting_id drop not null;

drop policy if exists meeting_participants_read_authorised
  on public.meeting_participants;
create policy meeting_participants_read_authorised
on public.meeting_participants for select to authenticated
using (
  user_id = auth.uid()
  or public.has_platform_role('super_admin')
  or exists (
    select 1 from public.meetings m
    where m.id = meeting_id and m.host_id = auth.uid()
  )
);

drop policy if exists meeting_participants_host_manage
  on public.meeting_participants;
create policy meeting_participants_host_manage
on public.meeting_participants for all to authenticated
using (
  meeting_id is not null and exists (
    select 1 from public.meetings m
    where m.id = meeting_id
      and (m.host_id = auth.uid() or public.has_platform_role('super_admin'))
  )
)
with check (
  meeting_id is not null and exists (
    select 1 from public.meetings m
    where m.id = meeting_id
      and (m.host_id = auth.uid() or public.has_platform_role('super_admin'))
  )
);

drop policy if exists meeting_participants_respond_own
  on public.meeting_participants;
create policy meeting_participants_respond_own
on public.meeting_participants for update to authenticated
using (user_id = auth.uid() and meeting_id is not null)
with check (user_id = auth.uid() and meeting_id is not null);

-- ---------------------------------------------------------------------
-- 4. Attendance register: supports both signed-in members and manual
--    guest entries (name/phone), as used by MeetingCentre.jsx.
-- ---------------------------------------------------------------------
create table if not exists public.meeting_attendance (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  attendee_name text,
  attendee_phone text,
  attendance_status text not null default 'present',
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  attendance_source text not null default 'online',
  recorded_by uuid references auth.users(id) on delete set null
);

alter table public.meeting_attendance
  alter column user_id drop not null;

alter table public.meeting_attendance
  add column if not exists attendee_name text,
  add column if not exists attendee_phone text,
  add column if not exists attendance_status text not null default 'present',
  add column if not exists attendance_source text not null default 'online',
  add column if not exists recorded_by uuid references auth.users(id) on delete set null;

update public.meeting_attendance
set attendance_status = 'present'
where attendance_status is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.meeting_attendance'::regclass
      and conname = 'meeting_attendance_status_check'
  ) then
    alter table public.meeting_attendance
      add constraint meeting_attendance_status_check
      check (attendance_status in ('present','absent','late','excused'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.meeting_attendance'::regclass
      and conname = 'meeting_attendance_source_check'
  ) then
    alter table public.meeting_attendance
      add constraint meeting_attendance_source_check
      check (attendance_source in ('online','manual'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.meeting_attendance'::regclass
      and conname = 'meeting_attendance_person_check'
  ) then
    alter table public.meeting_attendance
      add constraint meeting_attendance_person_check
      check (user_id is not null or nullif(trim(attendee_name),'') is not null);
  end if;
end $$;

create index if not exists meeting_attendance_meeting_idx
  on public.meeting_attendance(meeting_id, joined_at desc);
create index if not exists meeting_attendance_user_idx
  on public.meeting_attendance(user_id);

drop policy if exists attendance_host_manage on public.meeting_attendance;
create policy attendance_host_manage
on public.meeting_attendance for all to authenticated
using (
  exists (
    select 1 from public.meetings m
    where m.id = meeting_id
      and (m.host_id = auth.uid() or public.has_platform_role('super_admin'))
  )
)
with check (
  exists (
    select 1 from public.meetings m
    where m.id = meeting_id
      and (m.host_id = auth.uid() or public.has_platform_role('super_admin'))
  )
);

-- ---------------------------------------------------------------------
-- 5. Ensure meeting records tables and their core fields exist.
--    These are the durable register behind the Meeting Centre tabs.
-- ---------------------------------------------------------------------
create table if not exists public.meeting_agenda_items (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  title text not null,
  description text,
  sequence_no integer not null default 1,
  planned_minutes integer,
  presenter_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.meeting_minutes (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null unique references public.meetings(id) on delete cascade,
  content text not null,
  status text not null default 'draft',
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
  decision_status text not null default 'proposed',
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
  status text not null default 'open',
  created_by uuid references auth.users(id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.meeting_chat_messages (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.meeting_recordings (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  storage_path text not null,
  duration_seconds integer,
  consent_confirmed boolean not null default false,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists meeting_agenda_meeting_idx
  on public.meeting_agenda_items(meeting_id, sequence_no);
create index if not exists meeting_resolutions_meeting_idx
  on public.meeting_resolutions(meeting_id, created_at);
create index if not exists meeting_actions_meeting_idx
  on public.meeting_action_items(meeting_id, status);
create index if not exists meeting_chat_meeting_idx
  on public.meeting_chat_messages(meeting_id, created_at);
create index if not exists meeting_recordings_meeting_idx
  on public.meeting_recordings(meeting_id, created_at);

-- ---------------------------------------------------------------------
-- 6. Meeting highlights, if the earlier gallery/highlights migration was
--    not applied successfully in this database.
-- ---------------------------------------------------------------------
create table if not exists public.meeting_highlights (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  title text not null,
  summary text not null,
  highlight_type text not null default 'summary',
  visibility text not null default 'members',
  status text not null default 'draft',
  created_by uuid not null references auth.users(id) on delete restrict,
  published_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists meeting_highlights_meeting_idx
  on public.meeting_highlights(meeting_id, created_at desc);

-- ---------------------------------------------------------------------
-- 7. Meeting participant helper. Security definer prevents recursive RLS.
-- ---------------------------------------------------------------------
create or replace function public.is_meeting_participant(target_meeting uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1
      from public.meeting_participants mp
      where mp.meeting_id = target_meeting
        and mp.user_id = auth.uid()
        and mp.invitation_status in ('invited','accepted','tentative')
    )
    or exists (
      select 1 from public.meetings m
      where m.id = target_meeting and m.host_id = auth.uid()
    );
$$;

revoke all on function public.is_meeting_participant(uuid) from public;
grant execute on function public.is_meeting_participant(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 8. Ensure host/admin can manage agenda, minutes, resolutions and actions.
-- ---------------------------------------------------------------------
alter table public.meeting_agenda_items enable row level security;
alter table public.meeting_minutes enable row level security;
alter table public.meeting_resolutions enable row level security;
alter table public.meeting_action_items enable row level security;
alter table public.meeting_chat_messages enable row level security;
alter table public.meeting_recordings enable row level security;
alter table public.meeting_highlights enable row level security;
alter table public.meeting_attendance enable row level security;
alter table public.meeting_participants enable row level security;

drop policy if exists agenda_read_participants on public.meeting_agenda_items;
create policy agenda_read_participants
on public.meeting_agenda_items for select to authenticated
using (public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));
drop policy if exists agenda_host_manage on public.meeting_agenda_items;
create policy agenda_host_manage
on public.meeting_agenda_items for all to authenticated
using (exists (select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))))
with check (exists (select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))));

drop policy if exists minutes_read_participants on public.meeting_minutes;
create policy minutes_read_participants
on public.meeting_minutes for select to authenticated
using (public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));
drop policy if exists minutes_host_manage on public.meeting_minutes;
create policy minutes_host_manage
on public.meeting_minutes for all to authenticated
using (exists (select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))))
with check (exists (select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))));

drop policy if exists resolutions_read_participants on public.meeting_resolutions;
create policy resolutions_read_participants
on public.meeting_resolutions for select to authenticated
using (public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));
drop policy if exists resolutions_host_manage on public.meeting_resolutions;
create policy resolutions_host_manage
on public.meeting_resolutions for all to authenticated
using (exists (select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))))
with check (exists (select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))));

drop policy if exists actions_read_participants on public.meeting_action_items;
create policy actions_read_participants
on public.meeting_action_items for select to authenticated
using (assigned_to=auth.uid() or public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));
drop policy if exists actions_host_manage on public.meeting_action_items;
create policy actions_host_manage
on public.meeting_action_items for all to authenticated
using (exists (select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))))
with check (exists (select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))));

-- Highlights are private drafts until the meeting host/admin publishes them.
drop policy if exists meeting_highlights_read on public.meeting_highlights;
create policy meeting_highlights_read
on public.meeting_highlights for select to authenticated
using (
  (status='published' and visibility='members')
  or created_by=auth.uid()
  or public.has_platform_role('super_admin')
  or exists (select 1 from public.meetings m where m.id=meeting_id and m.host_id=auth.uid())
);
drop policy if exists meeting_highlights_insert_host on public.meeting_highlights;
create policy meeting_highlights_insert_host
on public.meeting_highlights for insert to authenticated
with check (
  created_by=auth.uid()
  and status='draft'
  and exists (select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin')))
);
drop policy if exists meeting_highlights_update_host on public.meeting_highlights;
create policy meeting_highlights_update_host
on public.meeting_highlights for update to authenticated
using (exists (select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))))
with check (exists (select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin'))));

-- ---------------------------------------------------------------------
-- 9. Meeting chat and recording access policies + realtime publication.
-- ---------------------------------------------------------------------
drop policy if exists meeting_chat_read_participants on public.meeting_chat_messages;
create policy meeting_chat_read_participants
on public.meeting_chat_messages for select to authenticated
using (public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));

drop policy if exists meeting_chat_send_participants on public.meeting_chat_messages;
create policy meeting_chat_send_participants
on public.meeting_chat_messages for insert to authenticated
with check (sender_id=auth.uid() and public.is_meeting_participant(meeting_id));

drop policy if exists recordings_read_participants on public.meeting_recordings;
create policy recordings_read_participants
on public.meeting_recordings for select to authenticated
using (public.is_meeting_participant(meeting_id) or public.has_platform_role('super_admin'));

drop policy if exists recordings_host_upload on public.meeting_recordings;
create policy recordings_host_upload
on public.meeting_recordings for insert to authenticated
with check (
  uploaded_by=auth.uid() and consent_confirmed=true
  and exists (select 1 from public.meetings m where m.id=meeting_id and (m.host_id=auth.uid() or public.has_platform_role('super_admin')))
);

do $
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    begin alter publication supabase_realtime add table public.meeting_chat_messages; exception when duplicate_object then null; end;
  end if;
end $;

-- ---------------------------------------------------------------------
-- 10. Ensure Supabase REST can see the repaired foreign-key relationships.
-- ---------------------------------------------------------------------
notify pgrst, 'reload schema';

commit;
