-- IYCON MIGRATION 042
-- Ensure member profile-photo storage and profile avatar reference are ready.
-- Profile images are stored in Supabase Storage; profiles.avatar_url stores the URL.
-- Run in Supabase SQL Editor.

BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url text;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'iycon-profile-avatars',
  'iycon-profile-avatars',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  public = TRUE,
  file_size_limit = 5242880,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Anyone can view profile pictures. Only the signed-in owner can upload,
-- replace or delete files inside their own UUID-named folder.
DROP POLICY IF EXISTS iycon_avatar_public_read ON storage.objects;
CREATE POLICY iycon_avatar_public_read
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'iycon-profile-avatars');

DROP POLICY IF EXISTS iycon_avatar_upload_self ON storage.objects;
CREATE POLICY iycon_avatar_upload_self
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'iycon-profile-avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS iycon_avatar_update_self ON storage.objects;
CREATE POLICY iycon_avatar_update_self
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'iycon-profile-avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'iycon-profile-avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS iycon_avatar_delete_self ON storage.objects;
CREATE POLICY iycon_avatar_delete_self
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'iycon-profile-avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

NOTIFY pgrst, 'reload schema';
COMMIT;
