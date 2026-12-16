-- IYCON Migration 010: Central private file storage
-- Bucket: iycon-files
-- Initial access model: members manage files only inside their own UID folder.
-- Shared office/meeting/chat files will receive feature-specific policies in later migrations.

begin;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'iycon-files',
  'iycon-files',
  false,
  52428800,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'text/csv',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif'
  ]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "iycon_files_select_own_or_admin" on storage.objects;
create policy "iycon_files_select_own_or_admin"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'iycon-files'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.has_platform_role('super_admin')
  )
);

drop policy if exists "iycon_files_insert_own_folder" on storage.objects;
create policy "iycon_files_insert_own_folder"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'iycon-files'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "iycon_files_update_own_or_admin" on storage.objects;
create policy "iycon_files_update_own_or_admin"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'iycon-files'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.has_platform_role('super_admin')
  )
)
with check (
  bucket_id = 'iycon-files'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.has_platform_role('super_admin')
  )
);

drop policy if exists "iycon_files_delete_own_or_admin" on storage.objects;
create policy "iycon_files_delete_own_or_admin"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'iycon-files'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.has_platform_role('super_admin')
  )
);

commit;
