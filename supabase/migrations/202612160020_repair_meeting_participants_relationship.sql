-- IYCON Migration 020: Repair meeting participant foreign-key relationship
-- Fixes PostgREST: Could not find a relationship between meetings and meeting_participants.
begin;

do $$
begin
  if to_regclass('public.meetings') is null then
    raise exception 'public.meetings does not exist. Apply the meeting foundation migration before this repair.';
  end if;

  if to_regclass('public.meeting_participants') is null then
    create table public.meeting_participants (
      meeting_id uuid not null,
      user_id uuid not null references auth.users(id) on delete cascade,
      participant_role text not null default 'participant'
        check (participant_role in ('host','co_host','presenter','participant')),
      invitation_status text not null default 'invited'
        check (invitation_status in ('invited','accepted','declined','tentative','removed')),
      invited_by uuid references auth.users(id) on delete set null,
      invited_at timestamptz not null default now(),
      responded_at timestamptz,
      primary key (meeting_id,user_id)
    );
  end if;

  -- Ensure columns used by MeetingCentre exist on older/incomplete installations.
  alter table public.meeting_participants
    add column if not exists participant_role text not null default 'participant';
  alter table public.meeting_participants
    add column if not exists invitation_status text not null default 'invited';
  alter table public.meeting_participants
    add column if not exists invited_by uuid references auth.users(id) on delete set null;
  alter table public.meeting_participants
    add column if not exists invited_at timestamptz not null default now();
  alter table public.meeting_participants
    add column if not exists responded_at timestamptz;

  -- Add the missing FK only when no FK to meetings already exists.
  if not exists (
    select 1
    from pg_constraint c
    join pg_attribute a
      on a.attrelid = c.conrelid
     and a.attnum = any(c.conkey)
    where c.contype = 'f'
      and c.conrelid = 'public.meeting_participants'::regclass
      and c.confrelid = 'public.meetings'::regclass
      and a.attname = 'meeting_id'
  ) then
    if exists (
      select 1 from public.meeting_participants p
      left join public.meetings m on m.id = p.meeting_id
      where m.id is null
    ) then
      raise exception 'Orphan meeting_participants rows exist. Resolve them before adding the foreign key.';
    end if;
    alter table public.meeting_participants
      add constraint meeting_participants_meeting_id_fkey
      foreign key (meeting_id) references public.meetings(id) on delete cascade;
  end if;
end $$;

create index if not exists meeting_participants_meeting_idx
  on public.meeting_participants(meeting_id);
create index if not exists meeting_participants_user_idx
  on public.meeting_participants(user_id);

alter table public.meeting_participants enable row level security;

notify pgrst, 'reload schema';

commit;
