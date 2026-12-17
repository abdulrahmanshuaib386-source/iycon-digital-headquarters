-- IYCON MIGRATION 034
-- Storage bucket repair, larger media capacity and authorised deletion.
-- Run this migration in Supabase SQL Editor after the earlier storage migrations.

BEGIN;

-- Create/repair every bucket currently referenced by the application.
-- 1 GiB per file is the application-level ceiling; total capacity still
-- depends on the Supabase project's purchased storage quota.
INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES
('iycon-public-files','iycon-public-files',FALSE,1073741824,ARRAY['image/*','video/*','audio/*','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/csv','application/zip']),
('iycon-file-centre','iycon-file-centre',FALSE,1073741824,ARRAY['image/*','video/*','audio/*','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/csv','application/zip']),
('cultural-heritage','cultural-heritage',FALSE,1073741824,ARRAY['image/*','video/*','audio/*']),
('community-gallery','community-gallery',FALSE,1073741824,ARRAY['image/*','video/*','audio/*']),
('iycon-office-documents','iycon-office-documents',FALSE,1073741824,ARRAY['image/*','video/*','audio/*','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/csv','application/zip']),
('iycon-files','iycon-files',FALSE,1073741824,ARRAY['image/*','video/*','audio/*','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/csv','application/zip']),
('iycon-payment-receipts','iycon-payment-receipts',FALSE,52428800,ARRAY['image/jpeg','image/png','image/webp','application/pdf']),
('iycon-profile-avatars','iycon-profile-avatars',TRUE,5242880,ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET
  name=EXCLUDED.name,
  public=EXCLUDED.public,
  file_size_limit=EXCLUDED.file_size_limit,
  allowed_mime_types=EXCLUDED.allowed_mime_types;

-- Existing File Centre table had a 50 MB database constraint.
ALTER TABLE public.iycon_file_centre
  DROP CONSTRAINT IF EXISTS iycon_file_centre_file_size_check;
ALTER TABLE public.iycon_file_centre
  DROP CONSTRAINT IF EXISTS iycon_file_centre_file_size_check1;
ALTER TABLE public.iycon_file_centre
  ADD CONSTRAINT iycon_file_centre_file_size_check
  CHECK (file_size >= 0 AND file_size <= 1073741824);

-- Allow authorised managers to permanently remove Face of the Week records.
DROP POLICY IF EXISTS iycon_face_of_week_admin_delete ON public.iycon_face_of_week;
CREATE POLICY iycon_face_of_week_admin_delete
ON public.iycon_face_of_week
FOR DELETE TO authenticated
USING (
  public.has_platform_role('super_admin')
  OR public.has_platform_role('media_manager')
);

-- Allow authorised managers to permanently remove library records.
DROP POLICY IF EXISTS iycon_public_files_manager_delete ON public.iycon_public_files;
CREATE POLICY iycon_public_files_manager_delete
ON public.iycon_public_files
FOR DELETE TO authenticated
USING (
  public.has_platform_role('super_admin')
  OR public.has_platform_role('media_manager')
);

GRANT DELETE ON public.iycon_face_of_week TO authenticated;
GRANT DELETE ON public.iycon_public_files TO authenticated;

-- Recreate the Face of the Week media delete policy (bucket may have been absent).
DROP POLICY IF EXISTS iycon_public_files_storage_delete_manager ON storage.objects;
CREATE POLICY iycon_public_files_storage_delete_manager
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id='iycon-public-files'
  AND (
    public.has_platform_role('super_admin')
    OR public.has_platform_role('media_manager')
  )
);

NOTIFY pgrst, 'reload schema';
COMMIT;
