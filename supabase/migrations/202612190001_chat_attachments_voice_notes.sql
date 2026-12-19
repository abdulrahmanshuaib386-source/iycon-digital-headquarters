-- IYCON CHAT: secure file attachments and voice notes
begin;
alter table public.communication_messages
  add column if not exists attachment_path text,
  add column if not exists attachment_name text,
  add column if not exists attachment_mime text,
  add column if not exists attachment_size bigint;
alter table public.communication_messages drop constraint if exists communication_messages_message_type_check;
alter table public.communication_messages add constraint communication_messages_message_type_check check (message_type in ('text','system','file','voice'));
drop policy if exists communication_messages_send_members on public.communication_messages;
create policy communication_messages_send_members on public.communication_messages for insert to authenticated
with check (
 sender_id=auth.uid() and message_type in ('text','file','voice')
 and public.is_communication_member(conversation_id)
 and (message_type='text' or (attachment_path is not null and attachment_name is not null and attachment_size between 1 and 20971520))
 and not exists (select 1 from public.communication_conversation_members other_member
   where other_member.conversation_id=communication_messages.conversation_id
   and other_member.user_id<>auth.uid()
   and public.communication_users_blocked(auth.uid(),other_member.user_id))
);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('iycon-chat-media','iycon-chat-media',false,20971520,
 array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/csv','image/jpeg','image/png','image/gif','image/webp','audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav','audio/x-wav'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists iycon_chat_media_read_members on storage.objects;
create policy iycon_chat_media_read_members on storage.objects for select to authenticated
using (case when bucket_id='iycon-chat-media' then public.is_communication_member((storage.foldername(name))[1]::uuid) else false end);
drop policy if exists iycon_chat_media_upload_members on storage.objects;
create policy iycon_chat_media_upload_members on storage.objects for insert to authenticated
with check (case when bucket_id='iycon-chat-media' then (storage.foldername(name))[2]=auth.uid()::text
 and public.is_communication_member((storage.foldername(name))[1]::uuid) else false end);
drop policy if exists iycon_chat_media_delete_own on storage.objects;
create policy iycon_chat_media_delete_own on storage.objects for delete to authenticated
using (case when bucket_id='iycon-chat-media' then (storage.foldername(name))[2]=auth.uid()::text
 and public.is_communication_member((storage.foldername(name))[1]::uuid) else false end);
notify pgrst,'reload schema';
commit;
