-- IYCON Migration 040: Unified Community Communication Centre
-- Run after migrations 028 (communication schema) and 015 (community gallery).
begin;

-- A single shared conversation for every authenticated IYCON member.
create or replace function public.iycon_join_community_chat()
returns uuid language plpgsql security definer set search_path=public as $$
declare cid uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select id into cid from public.communication_conversations
 where title='IYCON Community Chat' and conversation_type='group'
 order by created_at limit 1;
 if cid is null then
   insert into public.communication_conversations(conversation_type,title,created_by)
   values('group','IYCON Community Chat',auth.uid()) returning id into cid;
 end if;
 insert into public.communication_conversation_members(conversation_id,user_id,member_role)
 values(cid,auth.uid(),'member') on conflict(conversation_id,user_id) do nothing;
 return cid;
end $$;
revoke all on function public.iycon_join_community_chat() from public;
grant execute on function public.iycon_join_community_chat() to authenticated;

-- Anonymous posts keep the author mapping in a private table. Members only
-- receive the safe view, never the author UUID.
create table if not exists public.iycon_anonymous_posts(
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(trim(body)) between 2 and 4000),
 created_at timestamptz not null default now(),
 status text not null default 'published' check(status in ('published','hidden','removed'))
);
create index if not exists iycon_anonymous_posts_feed_idx on public.iycon_anonymous_posts(status,created_at desc);
alter table public.iycon_anonymous_posts enable row level security;
revoke all on public.iycon_anonymous_posts from anon,authenticated;
create or replace view public.iycon_anonymous_feed as
 select id,body,created_at from public.iycon_anonymous_posts where status='published';
grant select on public.iycon_anonymous_feed to authenticated;
create or replace function public.iycon_submit_anonymous_post(post_body text)
returns uuid language plpgsql security definer set search_path=public as $$
declare new_id uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if char_length(trim(coalesce(post_body,''))) not between 2 and 4000 then raise exception 'Write between 2 and 4000 characters'; end if;
 insert into public.iycon_anonymous_posts(author_id,body) values(auth.uid(),trim(post_body)) returning id into new_id;
 return new_id;
end $$;
revoke all on function public.iycon_submit_anonymous_post(text) from public;
grant execute on function public.iycon_submit_anonymous_post(text) to authenticated;
create or replace function public.iycon_moderate_anonymous_post(post_id uuid,new_status text)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not (public.has_platform_role('moderator') or public.has_platform_role('super_admin')) then raise exception 'Moderator access required'; end if;
 if new_status not in ('published','hidden','removed') then raise exception 'Invalid status'; end if;
 update public.iycon_anonymous_posts set status=new_status where id=post_id;
end $$;
revoke all on function public.iycon_moderate_anonymous_post(uuid,text) from public;
grant execute on function public.iycon_moderate_anonymous_post(uuid,text) to authenticated;

-- Official announcements. Publishing is deliberately restricted to platform
-- administrators until IYCON's approved executive-role mapping is configured.
create table if not exists public.iycon_announcements(
 id uuid primary key default gen_random_uuid(),
 title text not null check(char_length(trim(title)) between 3 and 180),
 body text not null check(char_length(trim(body)) between 2 and 8000),
 created_by uuid not null references auth.users(id),
 pinned boolean not null default false,
 status text not null default 'published' check(status in ('draft','published','archived')),
 created_at timestamptz not null default now()
);
alter table public.iycon_announcements enable row level security;
drop policy if exists iycon_announcements_read on public.iycon_announcements;
create policy iycon_announcements_read on public.iycon_announcements for select to authenticated
using(status='published' or public.has_platform_role('super_admin'));
drop policy if exists iycon_announcements_publish on public.iycon_announcements;
create policy iycon_announcements_publish on public.iycon_announcements for insert to authenticated
with check(created_by=auth.uid() and public.has_platform_role('super_admin'));
drop policy if exists iycon_announcements_manage on public.iycon_announcements;
create policy iycon_announcements_manage on public.iycon_announcements for update to authenticated
using(public.has_platform_role('super_admin')) with check(public.has_platform_role('super_admin'));
grant select,insert,update on public.iycon_announcements to authenticated;

create table if not exists public.iycon_announcement_acknowledgements(
 announcement_id uuid not null references public.iycon_announcements(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 acknowledged_at timestamptz not null default now(),
 primary key(announcement_id,user_id)
);
alter table public.iycon_announcement_acknowledgements enable row level security;
drop policy if exists iycon_announcement_ack_read on public.iycon_announcement_acknowledgements;
create policy iycon_announcement_ack_read on public.iycon_announcement_acknowledgements for select to authenticated using(user_id=auth.uid() or public.has_platform_role('super_admin'));
drop policy if exists iycon_announcement_ack_insert on public.iycon_announcement_acknowledgements;
create policy iycon_announcement_ack_insert on public.iycon_announcement_acknowledgements for insert to authenticated with check(user_id=auth.uid());
grant select,insert on public.iycon_announcement_acknowledgements to authenticated;

-- Reactions and comments extend the existing moderated Community Gallery posts.
create table if not exists public.community_gallery_likes(
 post_id uuid not null references public.community_gallery_posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(post_id,user_id)
);
create table if not exists public.community_gallery_comments(
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.community_gallery_posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(trim(body)) between 1 and 1500),
 created_at timestamptz not null default now()
);
alter table public.community_gallery_likes enable row level security;
alter table public.community_gallery_comments enable row level security;
drop policy if exists community_gallery_likes_read on public.community_gallery_likes;
create policy community_gallery_likes_read on public.community_gallery_likes for select to authenticated
using(exists(select 1 from public.community_gallery_posts p where p.id=post_id and (p.status='approved' or p.submitted_by=auth.uid())));
drop policy if exists community_gallery_likes_manage on public.community_gallery_likes;
create policy community_gallery_likes_manage on public.community_gallery_likes for all to authenticated
using(user_id=auth.uid()) with check(user_id=auth.uid() and exists(select 1 from public.community_gallery_posts p where p.id=post_id and p.status='approved'));
drop policy if exists community_gallery_comments_read on public.community_gallery_comments;
create policy community_gallery_comments_read on public.community_gallery_comments for select to authenticated
using(exists(select 1 from public.community_gallery_posts p where p.id=post_id and (p.status='approved' or p.submitted_by=auth.uid())));
drop policy if exists community_gallery_comments_add on public.community_gallery_comments;
create policy community_gallery_comments_add on public.community_gallery_comments for insert to authenticated
with check(user_id=auth.uid() and exists(select 1 from public.community_gallery_posts p where p.id=post_id and p.status='approved'));
grant select,insert,delete on public.community_gallery_likes to authenticated;
grant select,insert on public.community_gallery_comments to authenticated;


-- Author identity lookup is available only to designated moderators/admins.
create or replace function public.iycon_anonymous_author_for_moderation(post_id uuid)
returns uuid language plpgsql stable security definer set search_path=public as $$

declare author uuid;
begin
 if not (public.has_platform_role('moderator') or public.has_platform_role('super_admin')) then
   raise exception 'Moderator access required';
 end if;
 select author_id into author from public.iycon_anonymous_posts where id=post_id;
 return author;
end $$;
revoke all on function public.iycon_anonymous_author_for_moderation(uuid) from public;
grant execute on function public.iycon_anonymous_author_for_moderation(uuid) to authenticated;

-- Community chat realtime is already enabled by Migration 028.
notify pgrst,'reload schema';
commit;
