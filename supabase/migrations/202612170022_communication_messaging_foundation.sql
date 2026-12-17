-- ============================================================
-- IYCON DIGITAL HEADQUARTERS
-- MIGRATION 022: COMMUNICATION & MESSAGING FOUNDATION
-- Persistent community/direct messaging, display identities,
-- user blocks and message reporting.
-- ============================================================

begin;

create table if not exists public.communication_identities (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_alias text not null,
  use_pseudonym boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint communication_alias_length check (
    char_length(trim(display_alias)) between 2 and 40
  )
);

create unique index if not exists communication_identities_alias_unique
  on public.communication_identities (lower(trim(display_alias)));

create table if not exists public.communication_conversations (
  id uuid primary key default gen_random_uuid(),
  conversation_type text not null default 'group'
    check (conversation_type in ('direct','group','committee','executive')),
  title text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.communication_conversation_members (
  conversation_id uuid not null references public.communication_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null default 'member'
    check (member_role in ('owner','moderator','member')),
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  muted boolean not null default false,
  primary key (conversation_id,user_id)
);

create table if not exists public.communication_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.communication_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete restrict,
  body text not null,
  message_type text not null default 'text'
    check (message_type in ('text','system')),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  constraint communication_message_body_length check (
    char_length(trim(body)) between 1 and 5000
  )
);

create table if not exists public.communication_user_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id,blocked_id),
  constraint communication_no_self_block check (blocker_id <> blocked_id)
);

create table if not exists public.communication_message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.communication_messages(id) on delete cascade,
  conversation_id uuid not null references public.communication_conversations(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null
    check (reason in ('harassment','spam','threats','hate','impersonation','other')),
  details text,
  status text not null default 'open'
    check (status in ('open','reviewing','actioned','dismissed')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists communication_members_user_idx
  on public.communication_conversation_members(user_id,joined_at desc);
create index if not exists communication_messages_conversation_idx
  on public.communication_messages(conversation_id,created_at desc);
create index if not exists communication_reports_status_idx
  on public.communication_message_reports(status,created_at desc);

-- Security-definer helpers avoid recursive RLS policy evaluation.
create or replace function public.is_communication_member(target_conversation uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.communication_conversation_members cm
    where cm.conversation_id = target_conversation
      and cm.user_id = auth.uid()
  );
$$;

create or replace function public.is_communication_creator(target_conversation uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.communication_conversations c
    where c.id = target_conversation and c.created_by = auth.uid()
  );
$$;

create or replace function public.communication_users_blocked(user_a uuid,user_b uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.communication_user_blocks b
    where (b.blocker_id=user_a and b.blocked_id=user_b)
       or (b.blocker_id=user_b and b.blocked_id=user_a)
  );
$$;

revoke all on function public.is_communication_member(uuid) from public;
revoke all on function public.is_communication_creator(uuid) from public;
revoke all on function public.communication_users_blocked(uuid,uuid) from public;
grant execute on function public.is_communication_member(uuid) to authenticated;
grant execute on function public.is_communication_creator(uuid) to authenticated;
grant execute on function public.communication_users_blocked(uuid,uuid) to authenticated;

alter table public.communication_identities enable row level security;
alter table public.communication_conversations enable row level security;
alter table public.communication_conversation_members enable row level security;
alter table public.communication_messages enable row level security;
alter table public.communication_user_blocks enable row level security;
alter table public.communication_message_reports enable row level security;

-- Display aliases are visible only to signed-in users. The user's real
-- account identity remains protected by Supabase Auth and existing profile RLS.
drop policy if exists communication_identity_read on public.communication_identities;
create policy communication_identity_read
on public.communication_identities for select to authenticated
using (true);

drop policy if exists communication_identity_manage_own on public.communication_identities;
create policy communication_identity_manage_own
on public.communication_identities for all to authenticated
using (user_id=auth.uid())
with check (user_id=auth.uid());

drop policy if exists communication_conversations_read_members on public.communication_conversations;
create policy communication_conversations_read_members
on public.communication_conversations for select to authenticated
using (public.is_communication_member(id) or public.has_platform_role('super_admin'));

drop policy if exists communication_conversations_create on public.communication_conversations;
create policy communication_conversations_create
on public.communication_conversations for insert to authenticated
with check (created_by=auth.uid());

drop policy if exists communication_conversations_update_owner on public.communication_conversations;
create policy communication_conversations_update_owner
on public.communication_conversations for update to authenticated
using (created_by=auth.uid() or public.has_platform_role('super_admin'))
with check (created_by=auth.uid() or public.has_platform_role('super_admin'));

drop policy if exists communication_members_read on public.communication_conversation_members;
create policy communication_members_read
on public.communication_conversation_members for select to authenticated
using (user_id=auth.uid() or public.is_communication_member(conversation_id)
       or public.has_platform_role('super_admin'));

drop policy if exists communication_members_add on public.communication_conversation_members;
create policy communication_members_add
on public.communication_conversation_members for insert to authenticated
with check (
  user_id=auth.uid()
  or (
    public.is_communication_creator(conversation_id)
    and exists (
      select 1 from public.communication_conversations c
      where c.id=conversation_id and c.conversation_type<>'direct'
    )
  )
  or public.has_platform_role('super_admin')
);

drop policy if exists communication_members_leave on public.communication_conversation_members;
create policy communication_members_leave
on public.communication_conversation_members for delete to authenticated
using (user_id=auth.uid() or public.is_communication_creator(conversation_id)
       or public.has_platform_role('super_admin'));

drop policy if exists communication_messages_read_members on public.communication_messages;
create policy communication_messages_read_members
on public.communication_messages for select to authenticated
using (public.is_communication_member(conversation_id)
       or public.has_platform_role('super_admin'));

drop policy if exists communication_messages_send_members on public.communication_messages;
create policy communication_messages_send_members
on public.communication_messages for insert to authenticated
with check (
  sender_id=auth.uid()
  and message_type='text'
  and public.is_communication_member(conversation_id)
  and not exists (
    select 1
    from public.communication_conversation_members other_member
    where other_member.conversation_id=communication_messages.conversation_id
      and other_member.user_id<>auth.uid()
      and public.communication_users_blocked(auth.uid(),other_member.user_id)
  )
);

drop policy if exists communication_messages_edit_own on public.communication_messages;
create policy communication_messages_edit_own
on public.communication_messages for update to authenticated
using (sender_id=auth.uid() and deleted_at is null)
with check (sender_id=auth.uid());

drop policy if exists communication_blocks_read_own on public.communication_user_blocks;
create policy communication_blocks_read_own
on public.communication_user_blocks for select to authenticated
using (blocker_id=auth.uid());

drop policy if exists communication_blocks_manage_own on public.communication_user_blocks;
create policy communication_blocks_manage_own
on public.communication_user_blocks for all to authenticated
using (blocker_id=auth.uid())
with check (blocker_id=auth.uid());

drop policy if exists communication_reports_submit on public.communication_message_reports;
create policy communication_reports_submit
on public.communication_message_reports for insert to authenticated
with check (
  reporter_id=auth.uid()
  and public.is_communication_member(conversation_id)
  and exists (
    select 1 from public.communication_messages m
    where m.id=message_id and m.conversation_id=communication_message_reports.conversation_id
  )
);

drop policy if exists communication_reports_read_own_or_moderator on public.communication_message_reports;
create policy communication_reports_read_own_or_moderator
on public.communication_message_reports for select to authenticated
using (
  reporter_id=auth.uid()
  or public.has_platform_role('moderator')
  or public.has_platform_role('super_admin')
);

drop policy if exists communication_reports_moderator_update on public.communication_message_reports;
create policy communication_reports_moderator_update
on public.communication_message_reports for update to authenticated
using (public.has_platform_role('moderator') or public.has_platform_role('super_admin'))
with check (public.has_platform_role('moderator') or public.has_platform_role('super_admin'));

-- Create or return a one-to-one conversation. A block in either direction
-- prevents opening a new direct conversation.
create or replace function public.start_communication_direct_conversation(target_user uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  found_conversation uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;
  if target_user is null or target_user=current_user_id then
    raise exception 'Choose another valid member';
  end if;
  if not exists(select 1 from auth.users where id=target_user) then
    raise exception 'Member not found';
  end if;
  if public.communication_users_blocked(current_user_id,target_user) then
    raise exception 'This private conversation is unavailable';
  end if;

  select c.id into found_conversation
  from public.communication_conversations c
  where c.conversation_type='direct'
    and exists(select 1 from public.communication_conversation_members a
      where a.conversation_id=c.id and a.user_id=current_user_id)
    and exists(select 1 from public.communication_conversation_members b
      where b.conversation_id=c.id and b.user_id=target_user)
    and (select count(*) from public.communication_conversation_members n
      where n.conversation_id=c.id)=2
  order by c.created_at desc
  limit 1;

  if found_conversation is not null then
    return found_conversation;
  end if;

  insert into public.communication_conversations(conversation_type,created_by)
  values('direct',current_user_id)
  returning id into found_conversation;

  insert into public.communication_conversation_members(conversation_id,user_id,member_role)
  values (found_conversation,current_user_id,'owner'),
         (found_conversation,target_user,'member');

  return found_conversation;
end;
$$;

revoke all on function public.start_communication_direct_conversation(uuid) from public;
grant execute on function public.start_communication_direct_conversation(uuid) to authenticated;

grant select, insert, update on public.communication_identities to authenticated;
grant select, insert, update on public.communication_conversations to authenticated;
grant select, insert, delete, update on public.communication_conversation_members to authenticated;
grant select, insert, update on public.communication_messages to authenticated;
grant select, insert, delete on public.communication_user_blocks to authenticated;
grant select, insert, update on public.communication_message_reports to authenticated;

-- Enable live message delivery for Supabase Realtime.
do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.communication_messages;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

notify pgrst, 'reload schema';

commit;
