-- IYCON Meeting Centre: remove recursive RLS evaluation on public.meetings.
-- Child-table RLS policies can query meetings; the old DELETE policy queried
-- those child tables directly and caused "infinite recursion detected in policy".

begin;

create or replace function public.iycon_meeting_can_view(target_meeting uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
set row_security = off
as $$
declare
  meeting_row record;
begin
  if auth.uid() is null then
    return false;
  end if;

  select id, host_id, access_level, office_meeting_id
    into meeting_row
  from public.meetings
  where id = target_meeting;

  if not found then
    return false;
  end if;

  if meeting_row.host_id = auth.uid()
     or public.has_platform_role('super_admin')
     or meeting_row.access_level = 'public' then
    return true;
  end if;

  if meeting_row.access_level = 'members' and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and lower(trim(coalesce(p.membership_status,''))) in ('active','approved','verified','member')
  ) then
    return true;
  end if;

  if exists (
    select 1 from public.meeting_participants mp
    where mp.meeting_id = target_meeting
      and mp.user_id = auth.uid()
      and mp.invitation_status in ('invited','accepted','tentative')
  ) then
    return true;
  end if;

  if meeting_row.office_meeting_id is not null and exists (
    select 1 from public.office_meetings om
    where om.id = meeting_row.office_meeting_id
      and public.is_office_workspace_member(om.office_id)
  ) then
    return true;
  end if;

  return false;
end;
$$;

create or replace function public.iycon_meeting_has_linked_records(target_meeting uuid)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select
    exists(select 1 from public.meeting_attendance where meeting_id = target_meeting)
    or exists(select 1 from public.meeting_agenda_items where meeting_id = target_meeting)
    or exists(select 1 from public.meeting_minutes where meeting_id = target_meeting)
    or exists(select 1 from public.meeting_resolutions where meeting_id = target_meeting)
    or exists(select 1 from public.meeting_action_items where meeting_id = target_meeting)
    or exists(select 1 from public.meeting_recordings where meeting_id = target_meeting)
    or exists(select 1 from public.meeting_chat_messages where meeting_id = target_meeting)
    or exists(select 1 from public.meeting_highlights where meeting_id = target_meeting)
    or exists(select 1 from public.meeting_participants where meeting_id = target_meeting);
$$;

revoke all on function public.iycon_meeting_can_view(uuid) from public;
revoke all on function public.iycon_meeting_has_linked_records(uuid) from public;
grant execute on function public.iycon_meeting_can_view(uuid) to authenticated;
grant execute on function public.iycon_meeting_has_linked_records(uuid) to authenticated;

-- Replace the overlapping SELECT policies with one policy that delegates to
-- a SECURITY DEFINER helper running with row_security disabled.
drop policy if exists "meetings_read_authorised" on public.meetings;
drop policy if exists meetings_member_register_read on public.meetings;
drop policy if exists meetings_office_members_read on public.meetings;
drop policy if exists meetings_safe_read on public.meetings;

create policy meetings_safe_read
on public.meetings
for select to authenticated
using (public.iycon_meeting_can_view(id));

-- The deletion check must not directly SELECT RLS-protected child tables.
drop policy if exists meetings_delete_empty_host_admin on public.meetings;
create policy meetings_delete_empty_host_admin
on public.meetings
for delete to authenticated
using (
  (host_id = auth.uid() or public.has_platform_role('super_admin'))
  and not public.iycon_meeting_has_linked_records(id)
);

grant delete on public.meetings to authenticated;

notify pgrst, 'reload schema';
commit;
