-- IYCON PULSE: 24-hour member stories/status
begin;

create table if not exists public.iycon_member_stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  caption text not null default '',
  media_path text not null,
  media_type text not null check (media_type in ('image','video')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  deleted_at timestamptz
);
create index if not exists iycon_member_stories_live_idx
  on public.iycon_member_stories(created_at desc)
  where deleted_at is null;

create table if not exists public.iycon_member_story_views (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.iycon_member_stories(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  unique(story_id, viewer_id)
);
create index if not exists iycon_member_story_views_story_idx
  on public.iycon_member_story_views(story_id, viewed_at desc);

alter table public.iycon_member_stories enable row level security;
alter table public.iycon_member_story_views enable row level security;

drop policy if exists iycon_stories_read_live on public.iycon_member_stories;
create policy iycon_stories_read_live on public.iycon_member_stories
for select to authenticated
using (deleted_at is null and expires_at > now());

drop policy if exists iycon_stories_insert_own on public.iycon_member_stories;
create policy iycon_stories_insert_own on public.iycon_member_stories
for insert to authenticated
with check (user_id = auth.uid() and expires_at <= now() + interval '24 hours 1 minute'
  and expires_at > now() and char_length(caption) <= 500);

drop policy if exists iycon_stories_delete_own on public.iycon_member_stories;
create policy iycon_stories_delete_own on public.iycon_member_stories
for delete to authenticated using (user_id = auth.uid());

drop policy if exists iycon_story_views_insert_own on public.iycon_member_story_views;
create policy iycon_story_views_insert_own on public.iycon_member_story_views
for insert to authenticated with check (
  viewer_id = auth.uid() and exists (
    select 1 from public.iycon_member_stories s
    where s.id = story_id and s.deleted_at is null and s.expires_at > now()
  )
);

drop policy if exists iycon_story_views_read_owner_or_self on public.iycon_member_story_views;
create policy iycon_story_views_read_owner_or_self on public.iycon_member_story_views
for select to authenticated using (
  viewer_id = auth.uid() or exists (
    select 1 from public.iycon_member_stories s
    where s.id = story_id and s.user_id = auth.uid()
  )
);

grant select, insert, delete on public.iycon_member_stories to authenticated;
grant select, insert on public.iycon_member_story_views to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('iycon-stories','iycon-stories',false,52428800,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=false,file_size_limit=52428800,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists iycon_stories_storage_read on storage.objects;
create policy iycon_stories_storage_read on storage.objects
for select to authenticated using (bucket_id='iycon-stories');

drop policy if exists iycon_stories_storage_insert_own on storage.objects;
create policy iycon_stories_storage_insert_own on storage.objects
for insert to authenticated with check (
  bucket_id='iycon-stories' and (storage.foldername(name))[1]=auth.uid()::text
);

drop policy if exists iycon_stories_storage_delete_own on storage.objects;
create policy iycon_stories_storage_delete_own on storage.objects
for delete to authenticated using (
  bucket_id='iycon-stories' and (storage.foldername(name))[1]=auth.uid()::text
);

notify pgrst,'reload schema';
commit;
