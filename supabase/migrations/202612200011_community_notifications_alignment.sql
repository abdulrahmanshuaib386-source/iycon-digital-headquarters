-- Align IYCON Community and Pulse alerts with the live in-app notification centre.
begin;

create or replace function public.iycon_notify_community_post_tag()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
declare v_title text;
begin
  select coalesce(nullif(title,''),'a community post')
  into v_title from public.community_gallery_posts where id=new.post_id;
  insert into public.iycon_notifications(
    user_id,sender_id,notification_type,title,body,data
  )
  values (
    new.tagged_user_id,
    new.tagged_by,
    'community',
    'You were tagged in a community post',
    'A member tagged you in: '||left(coalesce(v_title,'a community post'),120),
    jsonb_build_object('post_id',new.post_id,'route','/community')
  );
  return new;
end;
$$;

create or replace function public.iycon_reply_to_story(
  p_story_id uuid,
  p_body text,
  p_mentioned_user_ids uuid[] default '{}'::uuid[]
)
returns uuid
language plpgsql
security definer
set search_path=public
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
  if char_length(trim(coalesce(p_body,''))) not between 1 and 1000 then
    raise exception 'Reply must contain between 1 and 1000 characters';
  end if;

  select user_id into v_owner_id
  from public.iycon_member_stories
  where id=p_story_id and deleted_at is null and expires_at>now();
  if v_owner_id is null then
    raise exception 'This story is no longer available';
  end if;

  select coalesce(array_agg(distinct x),'{}'::uuid[])
  into v_mentions
  from unnest(coalesce(p_mentioned_user_ids,'{}'::uuid[])) as x
  where x is not null and x<>v_user_id
    and exists(select 1 from auth.users u where u.id=x);
  if cardinality(v_mentions)>10 then
    raise exception 'You can mention up to 10 members in one reply';
  end if;

  insert into public.iycon_story_replies(story_id,sender_id,body,mentioned_user_ids)
  values(p_story_id,v_user_id,trim(p_body),v_mentions)
  returning id into v_reply_id;

  v_excerpt:=left(trim(p_body),140);

  if v_owner_id<>v_user_id then
    insert into public.iycon_notifications(user_id,sender_id,notification_type,title,body,data)
    values(v_owner_id,v_user_id,'community','New reply to your Pulse',v_excerpt,
      jsonb_build_object('story_id',p_story_id,'reply_id',v_reply_id,'route','/community'));
  end if;

  foreach v_target in array v_mentions loop
    insert into public.iycon_notifications(user_id,sender_id,notification_type,title,body,data)
    values(v_target,v_user_id,'community','You were mentioned in a Pulse reply',v_excerpt,
      jsonb_build_object('story_id',p_story_id,'reply_id',v_reply_id,'route','/community'));
  end loop;

  return v_reply_id;
end;
$$;

revoke all on function public.iycon_reply_to_story(uuid,text,uuid[]) from public;
grant execute on function public.iycon_reply_to_story(uuid,text,uuid[]) to authenticated;

notify pgrst,'reload schema';
commit;
