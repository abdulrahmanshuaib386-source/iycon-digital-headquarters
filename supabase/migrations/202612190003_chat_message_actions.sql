-- IYCON chat message actions: owner edit/unsend and per-user hide
begin;

alter table public.communication_messages
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz;

create table if not exists public.communication_message_hidden (
  message_id uuid not null references public.communication_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  hidden_at timestamptz not null default now(),
  primary key (message_id,user_id)
);

alter table public.communication_message_hidden enable row level security;

drop policy if exists communication_message_hidden_read_own on public.communication_message_hidden;
create policy communication_message_hidden_read_own
on public.communication_message_hidden for select to authenticated
using (user_id=auth.uid());

drop policy if exists communication_message_hidden_insert_own on public.communication_message_hidden;
create policy communication_message_hidden_insert_own
on public.communication_message_hidden for insert to authenticated
with check (
  user_id=auth.uid()
  and exists (
    select 1 from public.communication_messages m
    where m.id=message_id
      and public.is_communication_member(m.conversation_id)
      and m.deleted_at is null
  )
);

grant select,insert on public.communication_message_hidden to authenticated;

-- Message edits and unsends are restricted to the original sender.
drop policy if exists communication_messages_edit_own on public.communication_messages;
create policy communication_messages_edit_own
on public.communication_messages for update to authenticated
using (sender_id=auth.uid() and deleted_at is null)
with check (sender_id=auth.uid());

grant update on public.communication_messages to authenticated;

notify pgrst,'reload schema';
commit;
