-- IYCON security hardening for restricted rooms and executive meetings.
begin;

drop policy if exists "rooms_create_authenticated" on public.chat_rooms;
create policy "rooms_create_permitted" on public.chat_rooms for insert to authenticated
with check (
  created_by=auth.uid()
  and (
    room_type in ('public','group','private','anonymous','departmental')
    or (room_type='executive' and public.has_platform_role('super_admin'))
  )
);

drop policy if exists "room_members_join_self" on public.chat_room_members;
create policy "room_members_join_public" on public.chat_room_members for insert to authenticated
with check (
  user_id=auth.uid()
  and exists(select 1 from public.chat_rooms r where r.id=room_id and r.room_type='public' and r.is_active)
);
create policy "room_owner_invite_members" on public.chat_room_members for insert to authenticated
with check (
  exists(select 1 from public.chat_rooms r where r.id=room_id and
    (r.created_by=auth.uid() or public.has_platform_role('super_admin')))
);

drop policy if exists "meetings_create_self" on public.meetings;
create policy "meetings_create_authorised" on public.meetings for insert to authenticated
with check (
  host_id=auth.uid()
  and (
    (access_level <> 'executives' and meeting_type not in ('executive_council','emergency_executive'))
    or public.has_platform_role('super_admin')
  )
);

drop policy if exists "meetings_update_host_admin" on public.meetings;
create policy "meetings_update_host_admin" on public.meetings for update to authenticated
using (host_id=auth.uid() or public.has_platform_role('super_admin'))
with check (
  (host_id=auth.uid() or public.has_platform_role('super_admin'))
  and (
    (access_level <> 'executives' and meeting_type not in ('executive_council','emergency_executive'))
    or public.has_platform_role('super_admin')
  )
);

commit;
