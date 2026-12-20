-- IYCON Agora migration: 25 concurrent participants per meeting.
-- Preserves all existing meeting records and adds server-side seat reservations.
begin;

alter table public.meetings drop constraint if exists meetings_provider_check;
alter table public.meetings
  add constraint meetings_provider_check
  check (provider is null or provider in ('jitsi','agora','other'));

create table if not exists public.meeting_live_sessions (
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  modality text not null check (modality in ('voice','video')),
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (meeting_id,user_id)
);

create index if not exists meeting_live_sessions_active_idx
  on public.meeting_live_sessions(meeting_id,last_seen_at)
  where left_at is null;

alter table public.meeting_live_sessions enable row level security;
revoke all on public.meeting_live_sessions from anon, authenticated;
grant select, insert, update, delete on public.meeting_live_sessions to service_role;

create or replace function public.iycon_reserve_meeting_seat(
  p_meeting_id uuid,
  p_user_id uuid,
  p_modality text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meeting public.meetings%rowtype;
  v_count integer;
  v_existing boolean;
begin
  if p_modality not in ('voice','video') then
    return jsonb_build_object('success',false,'error','Unsupported meeting modality.');
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_meeting_id::text, 0));

  select * into v_meeting
  from public.meetings
  where id = p_meeting_id
  for update;

  if not found then
    return jsonb_build_object('success',false,'error','Meeting not found.');
  end if;

  if v_meeting.status in ('cancelled','completed') then
    return jsonb_build_object('success',false,'error','This meeting is no longer available.');
  end if;

  select exists(
    select 1 from public.meeting_live_sessions
    where meeting_id=p_meeting_id and user_id=p_user_id
      and left_at is null and last_seen_at > now() - interval '90 seconds'
  ) into v_existing;

  update public.meeting_live_sessions
    set left_at=now()
    where meeting_id=p_meeting_id and left_at is null
      and last_seen_at <= now() - interval '90 seconds';

  select count(*) into v_count
  from public.meeting_live_sessions
  where meeting_id=p_meeting_id and left_at is null
    and last_seen_at > now() - interval '90 seconds';

  if not v_existing and v_count >= 25 then
    return jsonb_build_object('success',false,'error','This IYCON meeting has reached its 25-person limit. Please use the organiser’s Google Meet alternative.');
  end if;

  insert into public.meeting_live_sessions(meeting_id,user_id,modality,joined_at,last_seen_at,left_at)
  values(p_meeting_id,p_user_id,p_modality,now(),now(),null)
  on conflict(meeting_id,user_id) do update
    set modality=excluded.modality,last_seen_at=now(),left_at=null;

  return jsonb_build_object('success',true,'participants',least(v_count + case when v_existing then 0 else 1 end,25),'capacity',25);
end;
$$;

create or replace function public.iycon_release_meeting_seat(
  p_meeting_id uuid,
  p_user_id uuid
 ) returns boolean
language plpgsql
security definer
set search_path = public
as $
begin
  update public.meeting_live_sessions
    set left_at=now()
  where meeting_id=p_meeting_id and user_id=p_user_id and left_at is null;
  return found;
end;
$;

revoke all on function public.iycon_reserve_meeting_seat(uuid,uuid,text) from public, anon, authenticated;
revoke all on function public.iycon_release_meeting_seat(uuid,uuid) from public, anon, authenticated;
grant execute on function public.iycon_reserve_meeting_seat(uuid,uuid,text) to service_role;
grant execute on function public.iycon_release_meeting_seat(uuid,uuid) to service_role;

commit;
