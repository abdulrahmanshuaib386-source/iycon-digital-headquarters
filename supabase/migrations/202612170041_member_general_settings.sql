-- IYCON DIGITAL HEADQUARTERS
-- MIGRATION 041: MEMBER GENERAL SETTINGS
-- Per-member privacy and notification preferences.
BEGIN;

CREATE TABLE IF NOT EXISTS public.iycon_member_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  notification_preferences JSONB NOT NULL DEFAULT '{"announcements":true,"messages":true,"events":true,"meetings":true,"community":true,"account":true}'::jsonb,
  privacy_preferences JSONB NOT NULL DEFAULT '{"showProfile":true,"showOnlineStatus":true,"searchable":true,"showContact":false}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.iycon_member_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS iycon_member_settings_select_own ON public.iycon_member_settings;
CREATE POLICY iycon_member_settings_select_own
ON public.iycon_member_settings FOR SELECT TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS iycon_member_settings_insert_own ON public.iycon_member_settings;
CREATE POLICY iycon_member_settings_insert_own
ON public.iycon_member_settings FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS iycon_member_settings_update_own ON public.iycon_member_settings;
CREATE POLICY iycon_member_settings_update_own
ON public.iycon_member_settings FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE ON public.iycon_member_settings TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
