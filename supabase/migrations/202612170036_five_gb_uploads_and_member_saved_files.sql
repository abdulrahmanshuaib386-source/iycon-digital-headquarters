-- IYCON MIGRATION 036
-- 5 GB per-file storage limit + member-saved public library files.
-- Run in Supabase SQL Editor. Supabase project-level upload limits and plan quota
-- must also permit 5 GB; this migration cannot increase the plan's total storage quota.

BEGIN;

-- Raise per-file bucket limits to 5 GiB for document/media buckets.
UPDATE storage.buckets
SET file_size_limit = 5368709120
WHERE id IN (
  'iycon-public-files',
  'iycon-file-centre',
  'cultural-heritage',
  'community-gallery',
  'iycon-office-documents',
  'iycon-files'
);

-- Keep the File Centre metadata constraint aligned with the bucket limit.
ALTER TABLE public.iycon_file_centre
  DROP CONSTRAINT IF EXISTS iycon_file_centre_file_size_check;
ALTER TABLE public.iycon_file_centre
  DROP CONSTRAINT IF EXISTS iycon_file_centre_file_size_check1;
ALTER TABLE public.iycon_file_centre
  ADD CONSTRAINT iycon_file_centre_file_size_check
  CHECK (file_size >= 0 AND file_size <= 5368709120);

-- Members can bookmark published resources they are already authorised to read.
CREATE TABLE IF NOT EXISTS public.iycon_saved_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES public.iycon_public_files(id) ON DELETE CASCADE,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, file_id)
);

CREATE INDEX IF NOT EXISTS iycon_saved_files_user_saved_idx
  ON public.iycon_saved_files (user_id, saved_at DESC);

ALTER TABLE public.iycon_saved_files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS iycon_saved_files_read_own ON public.iycon_saved_files;
CREATE POLICY iycon_saved_files_read_own
ON public.iycon_saved_files
FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS iycon_saved_files_add_accessible ON public.iycon_saved_files;
CREATE POLICY iycon_saved_files_add_accessible
ON public.iycon_saved_files
FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.iycon_public_files f
    WHERE f.id = file_id
      AND f.status = 'published'
      AND (
        f.access_level IN ('public', 'members')
        OR (
          f.access_level = 'office'
          AND f.restricted_role IS NOT NULL
          AND public.has_platform_role(f.restricted_role)
        )
        OR (
          f.access_level = 'private'
          AND auth.uid() = ANY(COALESCE(f.authorized_user_ids, ARRAY[]::UUID[]))
        )
      )
  )
);

DROP POLICY IF EXISTS iycon_saved_files_remove_own ON public.iycon_saved_files;
CREATE POLICY iycon_saved_files_remove_own
ON public.iycon_saved_files
FOR DELETE TO authenticated
USING (user_id = auth.uid());

GRANT SELECT, INSERT, DELETE ON public.iycon_saved_files TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
