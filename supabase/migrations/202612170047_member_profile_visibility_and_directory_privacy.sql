-- IYCON DIGITAL HEADQUARTERS
-- MIGRATION 047: MEMBER PROFILE VISIBILITY AND DIRECTORY PRIVACY
-- Signed-in members can view other members' approved public profile details.
-- Each member controls directory discoverability and contact visibility.

BEGIN;

CREATE TABLE IF NOT EXISTS public.iycon_member_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  notification_preferences JSONB NOT NULL DEFAULT '{"announcements":true,"messages":true,"events":true,"meetings":true,"community":true,"account":true}'::jsonb,
  privacy_preferences JSONB NOT NULL DEFAULT '{"showProfile":true,"showOnlineStatus":true,"searchable":true,"showContact":false}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.iycon_member_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS iycon_member_settings_select_own ON public.iycon_member_settings;
CREATE POLICY iycon_member_settings_select_own ON public.iycon_member_settings
FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS iycon_member_settings_insert_own ON public.iycon_member_settings;
CREATE POLICY iycon_member_settings_insert_own ON public.iycon_member_settings
FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS iycon_member_settings_update_own ON public.iycon_member_settings;
CREATE POLICY iycon_member_settings_update_own ON public.iycon_member_settings
FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE ON public.iycon_member_settings TO authenticated;

-- Keep the directory view limited: never expose email, date of birth,
-- authentication data or private contact information.
CREATE OR REPLACE VIEW public.member_directory
WITH (security_barrier = true)
AS
SELECT
  p.id,
  COALESCE(NULLIF(TRIM(p.full_name), ''), p.display_name) AS full_name,
  CASE
    WHEN COALESCE((s.privacy_preferences->>'showContact')::boolean, false)
    THEN p.phone_number
    ELSE NULL
  END AS phone_number,
  p.state_of_residence,
  p.area_of_residence,
  p.lga,
  p.locality,
  p.clan_name,
  p.family_name,
  p.occupation,
  p.bio,
  p.avatar_url,
  p.membership_status,
  p.created_at,
  COALESCE((s.privacy_preferences->>'searchable')::boolean, true) AS is_searchable
FROM public.profiles p
LEFT JOIN public.iycon_member_settings s ON s.user_id = p.id
WHERE p.membership_status NOT IN ('suspended', 'rejected')
  AND COALESCE((s.privacy_preferences->>'showProfile')::boolean, true) = true;

REVOKE ALL ON public.member_directory FROM PUBLIC, anon;
GRANT SELECT ON public.member_directory TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
