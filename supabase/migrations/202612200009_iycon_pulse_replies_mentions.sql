-- IYCON PULSE: private story replies, member mentions and notifications
begin;

create table if not exists public.iycon_story_replies (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.iycon_member_stories(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  mentioned_user_ids uuid[] not null default '{}'::uuid[],
  created_at timestamptz not null default now()
);

create index if not exists iycon_story_replies_story_idx
  on public.iycon_story_replies(story_id, created_at asc);

alter table public.iycon_story_replies enable row level security;

drop policy if exists iycon_story_replies_read_participants on public.iycon_story_replies;
create policy iycon_story_replies_read_participants
on public.iycon_story_replies for select to authenticated
using (
  sender_id = auth.uid()
  or exists (
    select 1 from public.iycon_member_stories s
    where s.id = story_id and s.user_id = auth.uid()
  )
  or auth.uid() = any(mentioned_user_ids)
);

grant select on public.iycon_story_replies to authenticated;

create or replace function public.iycon_reply_to_story(
  p_story_id uuid,
  p_body text,
  p_mentioned_user_ids uuid[] default '{}'::uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
  v_reply_id uuid;
  v_mentions uuid[];
  v_excerpt text;
  v_target uuid;
begin
  if v_user_id is null then
    raise exception 'Sign in is required to reply to a story';
  end if;

  if char_length(trim(coalesce(p_body, ''))) not between 1 and 1000 then
    raise exception 'Reply must contain between 1 and 1000 characters';
  end if;

  select user_id into v_owner_id
  from public.iycon_member_stories
  where id = p_story_id
    and deleted_at is null
    and expires_at > now();

  if v_owner_id is null then
    raise exception 'This story is no longer available';
  end if;

  select coalesce(array_agg(distinct x), '{}'::uuid[])
    into v_mentions
  from unnest(coalesce(p_mentioned_user_ids, '{}'::uuid[])) as x
  where x is not null
    and x <> v_user_id
    and exists (select 1 from auth.users u where u.id = x);

  if cardinality(v_mentions) > 10 then
    raise exception 'You can mention up to 10 members in one reply';
  end if;

  insert into public.iycon_story_replies(
    story_id, sender_id, body, mentioned_user_ids
  )
  values (p_story_id, v_user_id, trim(p_body), v_mentions)
  returning id into v_reply_id;

  v_excerpt := left(trim(p_body), 140);

  if v_owner_id <> v_user_id then
    insert into public.notifications(user_id, category, title, body)
    values (v_owner_id, 'community', 'New reply to your Pulse', v_excerpt);
  end if;

  foreach v_target in array v_mentions loop
    insert into public.notifications(user_id, category, title, body)
    values (v_target, 'community', 'You were mentioned in a Pulse reply', v_excerpt);
  end loop;

  return v_reply_id;
end;
$$;

revoke all on function public.iycon_reply_to_story(uuid, text, uuid[]) from public;
grant execute on function public.iycon_reply_to_story(uuid, text, uuid[]) to authenticated;

notify pgrst, 'reload schema';
commit;
