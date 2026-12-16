-- IYCON Migration 018: Private File Centre and voice-note archive
BEGIN;
CREATE TABLE IF NOT EXISTS public.iycon_file_centre (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 storage_path TEXT NOT NULL UNIQUE,
 file_name TEXT NOT NULL,
 mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
 file_size BIGINT NOT NULL CHECK(file_size >= 0 AND file_size <= 52428800),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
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
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('iycon-file-centre','iycon-file-centre',false,52428800,
 ARRAY['image/*','video/*','audio/*','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/csv','application/zip'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=52428800,allowed_mime_types=EXCLUDED.allowed_mime_types;
DROP POLICY IF EXISTS iycon_file_centre_storage_insert ON storage.objects;
CREATE POLICY iycon_file_centre_storage_insert ON storage.objects
 FOR INSERT TO authenticated WITH CHECK(bucket_id='iycon-file-centre' AND (storage.foldername(name))[1]=auth.uid()::text);
DROP POLICY IF EXISTS iycon_file_centre_storage_select ON storage.objects;
CREATE POLICY iycon_file_centre_storage_select ON storage.objects
 FOR SELECT TO authenticated USING(bucket_id='iycon-file-centre' AND (storage.foldername(name))[1]=auth.uid()::text);
DROP POLICY IF EXISTS iycon_file_centre_storage_delete ON storage.objects;
CREATE POLICY iycon_file_centre_storage_delete ON storage.objects
 FOR DELETE TO authenticated USING(bucket_id='iycon-file-centre' AND (storage.foldername(name))[1]=auth.uid()::text);
COMMIT;