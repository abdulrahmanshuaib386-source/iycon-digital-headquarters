-- IYCON Migration 015: Community Gallery and Meeting Highlights
-- Requires Migration 001 (profiles, has_platform_role, notifications) and Migration 001 meeting tables.
begin;

create table if not exists public.community_gallery_posts (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 160),
  caption text not null default '',
  post_type text not null default 'community' check (post_type in ('community','mcm','throwback','event','achievement')),
  media_path text not null,
  media_type text not null check (media_type in ('image','video')),
  location text,
  captured_at date,
  credit text,
  status text not null default 'pending' check (status in ('pending','approved','changes_requested','rejected')),
  moderation_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists community_gallery_status_date_idx
  on public.community_gallery_posts(status, created_at desc);
create index if not exists community_gallery_submitter_idx
  on public.community_gallery_posts(submitted_by, created_at desc);

alter table public.community_gallery_posts enable row level security;
drop policy if exists community_gallery_read_approved_or_own on public.community_gallery_posts;
create policy community_gallery_read_approved_or_own
on public.community_gallery_posts for select to authenticated
using (status = 'approved' or submitted_by = auth.uid() or public.has_platform_role('super_admin'));
drop policy if exists community_gallery_submit_own on public.community_gallery_posts;
create policy community_gallery_submit_own
on public.community_gallery_posts for insert to authenticated
with check (submitted_by = auth.uid() and status = 'pending' and reviewed_by is null and reviewed_at is null);
drop policy if exists community_gallery_admin_review on public.community_gallery_posts;
create policy community_gallery_admin_review
on public.community_gallery_posts for update to authenticated
using (public.has_platform_role('super_admin'))
with check (public.has_platform_role('super_admin'));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('community-gallery','community-gallery',false,52428800,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=false, file_size_limit=52428800,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists community_gallery_storage_upload_own on storage.objects;
create policy community_gallery_storage_upload_own on storage.objects
for insert to authenticated with check (
  bucket_id='community-gallery' and (storage.foldername(name))[1]=auth.uid()::text
);
drop policy if exists community_gallery_storage_read_approved_or_admin on storage.objects;
create policy community_gallery_storage_read_approved_or_admin on storage.objects
for select to authenticated using (
  bucket_id='community-gallery' and (
    exists (select 1 from public.community_gallery_posts p
      where p.media_path=name and (p.status='approved' or p.submitted_by=auth.uid()))
    or public.has_platform_role('super_admin')
  )
);
drop policy if exists community_gallery_storage_delete_own_pending on storage.objects;
create policy community_gallery_storage_delete_own_pending on storage.objects
for delete to authenticated using (
  bucket_id='community-gallery' and (storage.foldername(name))[1]=auth.uid()::text
  and not exists (select 1 from public.community_gallery_posts p where p.media_path=name and p.status='approved')
);

-- A concise, separately publishable summary of an official meeting.
create table if not exists public.meeting_highlights (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 180),
  summary text not null check (length(trim(summary)) between 2 and 5000),
  highlight_type text not null default 'summary'
    check (highlight_type in ('summary','resolution','announcement','photo_caption')),
  visibility text not null default 'members' check (visibility in ('members','public')),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_by uuid not null references auth.users(id) on delete restrict,
  published_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists meeting_highlights_published_idx
  on public.meeting_highlights(status,published_at desc);

alter table public.meeting_highlights enable row level security;
drop policy if exists meeting_highlights_read_published on public.meeting_highlights;
create policy meeting_highlights_read_published on public.meeting_highlights
for select to authenticated using (
  (status='published' and visibility='members')
  or public.has_platform_role('super_admin')
  or created_by=auth.uid()
  or exists (select 1 from public.meetings m where m.id=meeting_id and m.host_id=auth.uid())
);
drop policy if exists meeting_highlights_insert_host_admin on public.meeting_highlights;
create policy meeting_highlights_insert_host_admin on public.meeting_highlights
for insert to authenticated with check (
  created_by=auth.uid()
  and (public.has_platform_role('super_admin')
    or exists (select 1 from public.meetings m where m.id=meeting_id and m.host_id=auth.uid()))
  and status='draft' and published_by is null and published_at is null
);
drop policy if exists meeting_highlights_update_host_admin on public.meeting_highlights;
create policy meeting_highlights_update_host_admin on public.meeting_highlights
for update to authenticated using (
  public.has_platform_role('super_admin')
  or exists (select 1 from public.meetings m where m.id=meeting_id and m.host_id=auth.uid())
) with check (
  public.has_platform_role('super_admin')
  or exists (select 1 from public.meetings m where m.id=meeting_id and m.host_id=auth.uid())
);

commit;
