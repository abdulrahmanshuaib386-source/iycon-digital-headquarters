-- IYCON MIGRATION 037
-- Enforce the same file visibility rules in database reads and Storage downloads.
-- Run in Supabase SQL Editor after migrations 026/030/036.

BEGIN;

-- The metadata row and the underlying object must enforce identical access.
DROP POLICY IF EXISTS iycon_public_files_member_read ON public.iycon_public_files;
CREATE POLICY iycon_public_files_member_read
ON public.iycon_public_files
FOR SELECT TO authenticated
USING (
  (
    status = 'published'
    AND (
      access_level IN ('public', 'members')
      OR (
        access_level = 'office'
        AND restricted_role IS NOT NULL
        AND public.has_platform_role(restricted_role)
      )
      OR (
        access_level = 'private'
        AND auth.uid() = ANY(COALESCE(authorized_user_ids, ARRAY[]::uuid[]))
      )
    )
  )
  OR uploaded_by = auth.uid()
  OR public.has_platform_role('super_admin')
  OR public.has_platform_role('media_manager')
);

-- Replace the older policy that allowed every authenticated user to download
-- any published object, including office-restricted and private files.
DROP POLICY IF EXISTS iycon_public_files_storage_read_published ON storage.objects;
CREATE POLICY iycon_public_files_storage_read_published
ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'iycon-public-files'
  AND (
    EXISTS (
      SELECT 1
      FROM public.iycon_public_files f
      WHERE f.storage_path = name
        AND (
          (
            f.status = 'published'
            AND (
              f.access_level IN ('public', 'members')
              OR (
                f.access_level = 'office'
                AND f.restricted_role IS NOT NULL
                AND public.has_platform_role(f.restricted_role)
              )
              OR (
                f.access_level = 'private'
                AND auth.uid() = ANY(COALESCE(f.authorized_user_ids, ARRAY[]::uuid[]))
              )
            )
          )
          OR f.uploaded_by = auth.uid()
          OR public.has_platform_role('super_admin')
          OR public.has_platform_role('media_manager')
        )
    )
    OR EXISTS (
      SELECT 1
      FROM public.iycon_face_of_week w
      WHERE w.photo_path = name
        AND w.status = 'published'
    )
  )
);

GRANT SELECT ON public.iycon_public_files TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
