-- IYCON EVENT INVITATION STUDIO
-- Draft ownership, approval workflow and published invitation visibility.
BEGIN;
CREATE TABLE IF NOT EXISTS public.iycon_event_invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title text NOT NULL,
 category text NOT NULL DEFAULT 'Community Gathering',
 organiser text NOT NULL DEFAULT 'Iwo Youth Community of Nigeria',
 date date,
 time text,
 venue text,
 location text,
 description text,
 guests text,
 rsvp text,
 contact text,
 template text NOT NULL DEFAULT 'formal',
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending_approval','approved','published','rejected','archived')),
 created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 reviewed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.iycon_event_invitations ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS iycon_event_invitations_owner_idx ON public.iycon_event_invitations(created_by,updated_at DESC);
CREATE INDEX IF NOT EXISTS iycon_event_invitations_status_idx ON public.iycon_event_invitations(status,updated_at DESC);
DROP POLICY IF EXISTS iycon_invites_read ON public.iycon_event_invitations;
CREATE POLICY iycon_invites_read ON public.iycon_event_invitations FOR SELECT TO authenticated
USING(created_by=auth.uid() OR status='published' OR public.has_platform_role('super_admin'));
DROP POLICY IF EXISTS iycon_invites_insert ON public.iycon_event_invitations;
CREATE POLICY iycon_invites_insert ON public.iycon_event_invitations FOR INSERT TO authenticated
WITH CHECK(created_by=auth.uid() AND status IN ('draft','pending_approval'));
DROP POLICY IF EXISTS iycon_invites_owner_update ON public.iycon_event_invitations;
CREATE POLICY iycon_invites_owner_update ON public.iycon_event_invitations FOR UPDATE TO authenticated
USING(created_by=auth.uid() AND status IN ('draft','rejected'))
WITH CHECK(created_by=auth.uid() AND status IN ('draft','pending_approval'));
DROP POLICY IF EXISTS iycon_invites_admin_update ON public.iycon_event_invitations;
CREATE POLICY iycon_invites_admin_update ON public.iycon_event_invitations FOR UPDATE TO authenticated
USING(public.has_platform_role('super_admin'))
WITH CHECK(public.has_platform_role('super_admin'));
GRANT SELECT,INSERT,UPDATE ON public.iycon_event_invitations TO authenticated;
CREATE OR REPLACE FUNCTION public.iycon_event_invitations_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN NEW.updated_at=now(); RETURN NEW; END;
$$;
DROP TRIGGER IF EXISTS iycon_event_invitations_touch_updated_at ON public.iycon_event_invitations;
CREATE TRIGGER iycon_event_invitations_touch_updated_at BEFORE UPDATE ON public.iycon_event_invitations
FOR EACH ROW EXECUTE FUNCTION public.iycon_event_invitations_touch_updated_at();
NOTIFY pgrst,'reload schema';
COMMIT;
