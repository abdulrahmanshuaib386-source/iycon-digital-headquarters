-- IYCON MIGRATION 026
-- Face of the Week and downloadable public files
-- Run after the existing IYCON migrations.

BEGIN;

-- 1. FACE OF THE WEEK
CREATE TABLE IF NOT EXISTS public.iycon_face_of_week (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL CHECK (length(trim(display_name)) BETWEEN 2 AND 120),
  story TEXT NOT NULL DEFAULT '',
  photo_path TEXT,
  week_start DATE NOT NULL,
  week_end DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','published','archived')),
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  published_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (week_end >= week_start)
);

CREATE INDEX IF NOT EXISTS iycon_face_of_week_status_dates_idx
  ON public.iycon_face_of_week(status, week_start DESC);

CREATE UNIQUE INDEX IF NOT EXISTS iycon_face_of_week_one_published_per_week
  ON public.iycon_face_of_week(week_start)
  WHERE status = 'published';

ALTER TABLE public.iycon_face_of_week ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS iycon_face_of_week_member_read
  ON public.iycon_face_of_week;
CREATE POLICY iycon_face_of_week_member_read
  ON public.iycon_face_of_week
  FOR SELECT TO authenticated
  USING (
    status = 'published'
    OR created_by = auth.uid()
    OR public.has_platform_role('super_admin')
    OR public.has_platform_role('media_manager')
  );

DROP POLICY IF EXISTS iycon_face_of_week_admin_insert
  ON public.iycon_face_of_week;
CREATE POLICY iycon_face_of_week_admin_insert
  ON public.iycon_face_of_week
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND status = 'draft'
    AND published_at IS NULL
    AND published_by IS NULL
    AND (
      public.has_platform_role('super_admin')
      OR public.has_platform_role('media_manager')
    )
  );

DROP POLICY IF EXISTS iycon_face_of_week_admin_update
  ON public.iycon_face_of_week;
CREATE POLICY iycon_face_of_week_admin_update
  ON public.iycon_face_of_week
  FOR UPDATE TO authenticated
  USING (
    public.has_platform_role('super_admin')
    OR public.has_platform_role('media_manager')
  )
  WITH CHECK (
    public.has_platform_role('super_admin')
    OR public.has_platform_role('media_manager')
  );

-- 2. PUBLIC FILE LIBRARY
CREATE TABLE IF NOT EXISTS public.iycon_public_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 180),
  description TEXT NOT NULL DEFAULT '',
  storage_path TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  mime_type TEXT,
  file_size BIGINT CHECK (file_size IS NULL OR file_size >= 0),
  category TEXT NOT NULL DEFAULT 'general',
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','published','archived')),
  uploaded_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  published_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS iycon_public_files_status_date_idx
  ON public.iycon_public_files(status, created_at DESC);

ALTER TABLE public.iycon_public_files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS iycon_public_files_member_read
  ON public.iycon_public_files;
CREATE POLICY iycon_public_files_member_read
  ON public.iycon_public_files
  FOR SELECT TO authenticated
  USING (
    status = 'published'
    OR uploaded_by = auth.uid()
    OR public.has_platform_role('super_admin')
    OR public.has_platform_role('media_manager')
  );

DROP POLICY IF EXISTS iycon_public_files_manager_insert
  ON public.iycon_public_files;
CREATE POLICY iycon_public_files_manager_insert
  ON public.iycon_public_files
  FOR INSERT TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND status = 'draft'
    AND (
      public.has_platform_role('super_admin')
      OR public.has_platform_role('media_manager')
    )
  );

DROP POLICY IF EXISTS iycon_public_files_manager_update
  ON public.iycon_public_files;
CREATE POLICY iycon_public_files_manager_update
  ON public.iycon_public_files
  FOR UPDATE TO authenticated
  USING (
    public.has_platform_role('super_admin')
    OR public.has_platform_role('media_manager')
  )
  WITH CHECK (
    public.has_platform_role('super_admin')
    OR public.has_platform_role('media_manager')
  );

-- 3. PRIVATE STORAGE BUCKET WITH POLICY-CONTROLLED DOWNLOADS
INSERT INTO storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'iycon-public-files',
  'iycon-public-files',
  FALSE,
  52428800,
  ARRAY[
    'image/jpeg','image/png','image/webp','image/gif',
    'video/mp4','video/webm','video/quicktime',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = FALSE,
    file_size_limit = 52428800,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS iycon_public_files_storage_upload
  ON storage.objects;
CREATE POLICY iycon_public_files_storage_upload
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'iycon-public-files'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND (
      public.has_platform_role('super_admin')
      OR public.has_platform_role('media_manager')
    )
  );

DROP POLICY IF EXISTS iycon_public_files_storage_read_published
  ON storage.objects;
CREATE POLICY iycon_public_files_storage_read_published
  ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'iycon-public-files'
    AND (
      EXISTS (
        SELECT 1 FROM public.iycon_public_files f
        WHERE f.storage_path = name
          AND f.status = 'published'
      )
      OR EXISTS (
        SELECT 1 FROM public.iycon_face_of_week w
        WHERE w.photo_path = name
          AND w.status = 'published'
      )
      OR (
        (storage.foldername(name))[1] = auth.uid()::text
        AND (
          public.has_platform_role('super_admin')
          OR public.has_platform_role('media_manager')
        )
      )
    )
  );

DROP POLICY IF EXISTS iycon_public_files_storage_delete_manager
  ON storage.objects;
CREATE POLICY iycon_public_files_storage_delete_manager
  ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'iycon-public-files'
    AND (
      public.has_platform_role('super_admin')
      OR public.has_platform_role('media_manager')
    )
  );

GRANT SELECT, INSERT, UPDATE ON public.iycon_face_of_week TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.iycon_public_files TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
