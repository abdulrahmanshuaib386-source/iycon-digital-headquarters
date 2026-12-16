-- IYCON Cultural Heritage submissions and private media storage
-- Apply this migration in the Supabase SQL Editor before using the upload form.

create table if not exists public.cultural_heritage_submissions (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  caption text not null check (char_length(caption) between 1 and 2500),
  location text,
  captured_at text,
  category text not null default 'Historical photograph',
  media_path text not null unique,
  media_type text not null check (media_type in ('image','video')),
  credit text,
  source_url text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cultural_heritage_status_created_idx
  on public.cultural_heritage_submissions(status, created_at desc);
create index if not exists cultural_heritage_submitted_by_idx
  on public.cultural_heritage_submissions(submitted_by, created_at desc);

alter table public.cultural_heritage_submissions enable row level security;

drop policy if exists "Members can view approved heritage media or their own submissions"
  on public.cultural_heritage_submissions;
create policy "Members can view approved heritage media or their own submissions"
  on public.cultural_heritage_submissions
  for select to authenticated
  using (status = 'approved' or submitted_by = auth.uid());

drop policy if exists "Members can submit their own heritage media"
  on public.cultural_heritage_submissions;
create policy "Members can submit their own heritage media"
  on public.cultural_heritage_submissions
  for insert to authenticated
  with check (submitted_by = auth.uid() and status = 'pending');

-- The bucket is private. The application creates short-lived signed URLs
-- only for approved gallery items. Uploads are limited to 50 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cultural-heritage',
  'cultural-heritage',
  false,
  52428800,
  array['image/jpeg','image/png','image/webp','image/gif','image/heic','video/mp4','video/webm','video/quicktime']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Authenticated members upload heritage files to own folder" on storage.objects;
create policy "Authenticated members upload heritage files to own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'cultural-heritage'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated members read heritage files" on storage.objects;
create policy "Authenticated members read heritage files"
  on storage.objects for select to authenticated
  using (bucket_id = 'cultural-heritage');

drop policy if exists "Members delete own heritage uploads" on storage.objects;
create policy "Members delete own heritage uploads"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'cultural-heritage'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Moderation is intentionally not open to ordinary members.
-- An authorised administrator/editor can approve or reject records from
-- the Supabase dashboard until the IYCON editorial moderation interface
-- is connected to the platform's verified admin-role schema.
