-- IYCON unread message badge and read tracking
begin;
create or replace function public.iycon_unread_message_count()
returns bigint language sql stable security definer set search_path=public as $$
 select count(m.id)::bigint
 from public.communication_conversation_members cm
 join public.communication_messages m on m.conversation_id=cm.conversation_id
 where cm.user_id=auth.uid() and m.sender_id<>auth.uid()
   and m.deleted_at is null
   and m.created_at>coalesce(cm.last_read_at,cm.joined_at);
$$;
revoke all on function public.iycon_unread_message_count() from public;
grant execute on function public.iycon_unread_message_count() to authenticated;
notify pgrst,'reload schema';
commit;