-- IYCON Migration 016: Secure host participant management and co-host privileges
begin;

create table if not exists public.meeting_participant_admin_audit (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete restrict,
  target_user_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('role_changed','participant_removed')),
  previous_role text,
  new_role text,
  created_at timestamptz not null default now()
);

alter table public.meeting_participant_admin_audit enable row level security;

drop policy if exists meeting_participant_admin_audit_host_read
  on public.meeting_participant_admin_audit;
create policy meeting_participant_admin_audit_host_read
on public.meeting_participant_admin_audit
for select to authenticated
using (
  public.has_platform_role('super_admin')
  or exists (
    select 1 from public.meetings m
    where m.id = meeting_id and m.host_id = auth.uid()
  )
);

create or replace function public.iycon_host_set_meeting_participant_role(
  p_meeting_id uuid,
  p_user_id uuid,
  p_role text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $iycon_role$
declare
  v_actor uuid := auth.uid();
  v_host uuid;
  v_old_role text;
begin
  if v_actor is null then
    raise exception 'Sign in is required.';
  end if;
  if p_role not in ('participant','presenter','co_host') then
    raise exception 'Invalid meeting participant role.';
  end if;

  select host_id into v_host
  from public.meetings
  where id = p_meeting_id
  for update;

  if not found then raise exception 'Meeting not found.'; end if;
  if v_host <> v_actor and not coalesce(public.has_platform_role('super_admin'), false) then
    raise exception 'Only the meeting host or Super Admin can manage participant roles.';
  end if;
  if p_user_id = v_host then
    raise exception 'The meeting host role cannot be reassigned here.';
  end if;

  select participant_role into v_old_role
  from public.meeting_participants
  where meeting_id = p_meeting_id and user_id = p_user_id
    and invitation_status <> 'removed'
  for update;

  if not found then raise exception 'Active meeting participant not found.'; end if;

  update public.meeting_participants
  set participant_role = p_role
  where meeting_id = p_meeting_id and user_id = p_user_id;

  insert into public.meeting_participant_admin_audit
    (meeting_id,actor_id,target_user_id,action,previous_role,new_role)
  values
    (p_meeting_id,v_actor,p_user_id,'role_changed',v_old_role,p_role);

  return jsonb_build_object('success',true,'role',p_role);
end;
$iycon_role$;

create or replace function public.iycon_host_remove_meeting_participant(
  p_meeting_id uuid,
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $iycon_remove$
declare
  v_actor uuid := auth.uid();
  v_host uuid;
  v_old_role text;
begin
  if v_actor is null then raise exception 'Sign in is required.'; end if;

  select host_id into v_host
  from public.meetings
  where id = p_meeting_id
  for update;

  if not found then raise exception 'Meeting not found.'; end if;
  if v_host <> v_actor and not coalesce(public.has_platform_role('super_admin'), false) then
    raise exception 'Only the meeting host or Super Admin can remove participants.';
  end if;
  if p_user_id = v_host then raise exception 'The meeting host cannot remove themselves.'; end if;

  select participant_role into v_old_role
  from public.meeting_participants
  where meeting_id = p_meeting_id and user_id = p_user_id
    and invitation_status <> 'removed'
  for update;

  if not found then raise exception 'Active meeting participant not found.'; end if;

  update public.meeting_participants
  set invitation_status = 'removed', responded_at = now()
  where meeting_id = p_meeting_id and user_id = p_user_id;

  insert into public.meeting_participant_admin_audit
    (meeting_id,actor_id,target_user_id,action,previous_role,new_role)
  values
    (p_meeting_id,v_actor,p_user_id,'participant_removed',v_old_role,'removed');

  return jsonb_build_object('success',true,'removed',true);
end;
$iycon_remove$;

revoke all on function public.iycon_host_set_meeting_participant_role(uuid,uuid,text) from public;
revoke all on function public.iycon_host_remove_meeting_participant(uuid,uuid) from public;
grant execute on function public.iycon_host_set_meeting_participant_role(uuid,uuid,text) to authenticated;
grant execute on function public.iycon_host_remove_meeting_participant(uuid,uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
