-- IYCON Community Moments: multi-image posts and member tagging
begin;

create table if not exists public.community_gallery_post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_gallery_posts(id) on delete cascade,
  media_path text not null,
  media_type text not null default 'image' check (media_type in ('image','video')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique(post_id, media_path)
);
create index if not exists community_gallery_post_media_order_idx
  on public.community_gallery_post_media(post_id, sort_order, created_at);

alter table public.community_gallery_post_media enable row level security;
drop policy if exists community_gallery_post_media_read on public.community_gallery_post_media;
create policy community_gallery_post_media_read
on public.community_gallery_post_media for select to authenticated
using (exists (
  select 1 from public.community_gallery_posts p
  where p.id=post_id and (p.status='approved' or p.submitted_by=auth.uid())
));

drop policy if exists community_gallery_post_media_insert_own on public.community_gallery_post_media;
create policy community_gallery_post_media_insert_own
on public.community_gallery_post_media for insert to authenticated
with check (exists (
  select 1 from public.community_gallery_posts p
  where p.id=post_id and p.submitted_by=auth.uid() and p.status='approved'
));
grant select, insert on public.community_gallery_post_media to authenticated;

-- Permit signed URLs for additional media attached to an approved post.
drop policy if exists community_gallery_storage_read_post_media on storage.objects;
create policy community_gallery_storage_read_post_media
on storage.objects for select to authenticated
using (
  bucket_id='community-gallery'
  and exists (
    select 1 from public.community_gallery_post_media pm
    join public.community_gallery_posts p on p.id=pm.post_id
    where pm.media_path=name and p.status='approved' and p.deleted_at is null
  )
);

create table if not exists public.community_gallery_post_tags (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_gallery_posts(id) on delete cascade,
  tagged_user_id uuid not null references auth.users(id) on delete cascade,
  tagged_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(post_id, tagged_user_id)
);
create index if not exists community_gallery_post_tags_user_idx
  on public.community_gallery_post_tags(tagged_user_id, created_at desc);

alter table public.community_gallery_post_tags enable row level security;
drop policy if exists community_gallery_post_tags_read on public.community_gallery_post_tags;
create policy community_gallery_post_tags_read
on public.community_gallery_post_tags for select to authenticated
using (
  tagged_user_id=auth.uid()
  or exists (
    select 1 from public.community_gallery_posts p
    where p.id=post_id and (p.submitted_by=auth.uid() or p.status='approved')
  )
);
drop policy if exists community_gallery_post_tags_insert_own on public.community_gallery_post_tags;
create policy community_gallery_post_tags_insert_own
on public.community_gallery_post_tags for insert to authenticated
with check (
  tagged_by=auth.uid()
  and tagged_user_id<>auth.uid()
  and exists (
    select 1 from public.community_gallery_posts p
    where p.id=post_id and p.submitted_by=auth.uid() and p.status='approved'
  )
);
grant select, insert on public.community_gallery_post_tags to authenticated;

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
  insert into public.notifications(user_id,category,title,body,action_url)
  values (
    new.tagged_user_id,
    'community',
    'You were tagged in a community post',
    'A member tagged you in: '||left(coalesce(v_title,'a community post'),120),
    '/community'
  );
  return new;
end;
$$;

drop trigger if exists iycon_community_post_tag_notification on public.community_gallery_post_tags;
create trigger iycon_community_post_tag_notification
after insert on public.community_gallery_post_tags
for each row execute function public.iycon_notify_community_post_tag();

notify pgrst,'reload schema';
commit;
