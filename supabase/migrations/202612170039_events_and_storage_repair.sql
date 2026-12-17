-- IYCON MIGRATION 039
-- Repair missing Events schema and both application upload buckets.
-- Safe to run after earlier migrations; does not delete existing records.

BEGIN;

-- 1. EVENTS: ensure the exact table used by EventsCentre and CommunityHome exists.
CREATE TABLE IF NOT EXISTS public.iycon_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  event_type text NOT NULL DEFAULT 'community',
  status text NOT NULL DEFAULT 'draft',
  starts_at timestamptz,
  ends_at timestamptz,
  venue text,
  location text,
  cover_image_url text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.iycon_events
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS event_type text DEFAULT 'community',
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS venue text,
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS cover_image_url text,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

UPDATE public.iycon_events
SET event_type=coalesce(event_type,'community'),
    status=CASE WHEN status IN ('draft','published','cancelled') THEN status ELSE 'draft' END,
    created_at=coalesce(created_at,now()),
    updated_at=coalesce(updated_at,now())
WHERE event_type IS NULL OR status IS NULL
   OR status NOT IN ('draft','published','cancelled')
   OR created_at IS NULL OR updated_at IS NULL;

CREATE INDEX IF NOT EXISTS iycon_events_dates_idx
  ON public.iycon_events(starts_at,ends_at);
CREATE INDEX IF NOT EXISTS iycon_events_status_start_idx
  ON public.iycon_events(status,starts_at);

ALTER TABLE public.iycon_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS iycon_events_member_read ON public.iycon_events;
CREATE POLICY iycon_events_member_read ON public.iycon_events
  FOR SELECT TO authenticated
  USING (status='published' OR public.has_platform_role('super_admin'));
DROP POLICY IF EXISTS iycon_events_admin_manage ON public.iycon_events;
CREATE POLICY iycon_events_admin_manage ON public.iycon_events
  FOR ALL TO authenticated
  USING (public.has_platform_role('super_admin'))
  WITH CHECK (public.has_platform_role('super_admin'));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.iycon_events TO authenticated;

CREATE OR REPLACE FUNCTION public.iycon_events_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  NEW.updated_at=now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS iycon_events_touch_updated_at ON public.iycon_events;
CREATE TRIGGER iycon_events_touch_updated_at
  BEFORE UPDATE ON public.iycon_events
  FOR EACH ROW EXECUTE FUNCTION public.iycon_events_touch_updated_at();

-- 2. PRIVATE FILE CENTRE METADATA TABLE (personal member vault).
CREATE TABLE IF NOT EXISTS public.iycon_file_centre (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  mime_type text NOT NULL DEFAULT 'application/octet-stream',
  file_size bigint NOT NULL DEFAULT 0 CHECK(file_size >= 0 AND file_size <= 5368709120),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.iycon_file_centre
  DROP CONSTRAINT IF EXISTS iycon_file_centre_file_size_check,
  DROP CONSTRAINT IF EXISTS iycon_file_centre_file_size_check1;
ALTER TABLE public.iycon_file_centre
  ADD CONSTRAINT iycon_file_centre_file_size_check
  CHECK(file_size >= 0 AND file_size <= 5368709120);
CREATE INDEX IF NOT EXISTS iycon_file_centre_owner_created_idx
  ON public.iycon_file_centre(owner_id,created_at DESC);
ALTER TABLE public.iycon_file_centre ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,DELETE ON public.iycon_file_centre TO authenticated;
DROP POLICY IF EXISTS iycon_file_centre_owner_select ON public.iycon_file_centre;
CREATE POLICY iycon_file_centre_owner_select ON public.iycon_file_centre
  FOR SELECT TO authenticated USING(owner_id=auth.uid());
DROP POLICY IF EXISTS iycon_file_centre_owner_insert ON public.iycon_file_centre;
CREATE POLICY iycon_file_centre_owner_insert ON public.iycon_file_centre
  FOR INSERT TO authenticated WITH CHECK(owner_id=auth.uid());
DROP POLICY IF EXISTS iycon_file_centre_owner_delete ON public.iycon_file_centre;
CREATE POLICY iycon_file_centre_owner_delete ON public.iycon_file_centre
  FOR DELETE TO authenticated USING(owner_id=auth.uid());

-- 3. Ensure both buckets referenced by the two upload interfaces exist.
-- 5 GiB is the per-object limit; the Supabase project plan still controls total quota.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES
('iycon-file-centre','iycon-file-centre',false,5368709120,
 ARRAY['image/*','video/*','audio/*','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/csv','application/zip']),
('iycon-public-files','iycon-public-files',false,5368709120,
 ARRAY['image/*','video/*','audio/*','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/csv','application/zip'])
ON CONFLICT(id) DO UPDATE SET
  name=EXCLUDED.name,
  public=false,
  file_size_limit=5368709120,
  allowed_mime_types=EXCLUDED.allowed_mime_types;

-- Personal vault objects: each member can upload, read and delete only their own folder.
DROP POLICY IF EXISTS iycon_file_centre_storage_insert ON storage.objects;
CREATE POLICY iycon_file_centre_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK(bucket_id='iycon-file-centre' AND (storage.foldername(name))[1]=auth.uid()::text);
DROP POLICY IF EXISTS iycon_file_centre_storage_select ON storage.objects;
CREATE POLICY iycon_file_centre_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING(bucket_id='iycon-file-centre' AND (storage.foldername(name))[1]=auth.uid()::text);
DROP POLICY IF EXISTS iycon_file_centre_storage_delete ON storage.objects;
CREATE POLICY iycon_file_centre_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING(bucket_id='iycon-file-centre' AND (storage.foldername(name))[1]=auth.uid()::text);

-- Public Library objects: upload/delete remain restricted to authorised managers.
DROP POLICY IF EXISTS iycon_public_files_storage_upload ON storage.objects;
CREATE POLICY iycon_public_files_storage_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK(
    bucket_id='iycon-public-files'
    AND (storage.foldername(name))[1]=auth.uid()::text
    AND (public.has_platform_role('super_admin') OR public.has_platform_role('media_manager'))
  );
DROP POLICY IF EXISTS iycon_public_files_storage_delete_manager ON storage.objects;
CREATE POLICY iycon_public_files_storage_delete_manager ON storage.objects
  FOR DELETE TO authenticated
  USING(
    bucket_id='iycon-public-files'
    AND (public.has_platform_role('super_admin') OR public.has_platform_role('media_manager'))
  );

NOTIFY pgrst,'reload schema';
COMMIT;
