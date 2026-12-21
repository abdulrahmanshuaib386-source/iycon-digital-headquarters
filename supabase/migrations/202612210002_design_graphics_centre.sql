-- IYCON DESIGN & GRAPHICS CENTRE
BEGIN;
CREATE TABLE IF NOT EXISTS public.iycon_graphic_designs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title text NOT NULL,
 category text NOT NULL DEFAULT 'Announcement',
 headline text NOT NULL DEFAULT '',
 message text NOT NULL DEFAULT '',
 date text NOT NULL DEFAULT '',
 venue text NOT NULL DEFAULT '',
 contact text NOT NULL DEFAULT '',
 template text NOT NULL DEFAULT 'executive',
 status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending_approval','approved','published','rejected','archived')),
 created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 reviewed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS iycon_graphic_designs_owner_idx ON public.iycon_graphic_designs(created_by,updated_at DESC);
CREATE INDEX IF NOT EXISTS iycon_graphic_designs_status_idx ON public.iycon_graphic_designs(status,updated_at DESC);
ALTER TABLE public.iycon_graphic_designs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "graphic designs read own or published" ON public.iycon_graphic_designs;
CREATE POLICY "graphic designs read own or published" ON public.iycon_graphic_designs FOR SELECT TO authenticated USING (created_by=auth.uid() OR status='published' OR public.has_platform_role('super_admin'));
DROP POLICY IF EXISTS "graphic designs insert own" ON public.iycon_graphic_designs;
CREATE POLICY "graphic designs insert own" ON public.iycon_graphic_designs FOR INSERT TO authenticated WITH CHECK (created_by=auth.uid() AND status IN ('draft','pending_approval'));
DROP POLICY IF EXISTS "graphic designs update own drafts" ON public.iycon_graphic_designs;
CREATE POLICY "graphic designs update own drafts" ON public.iycon_graphic_designs FOR UPDATE TO authenticated USING (created_by=auth.uid() AND status IN ('draft','rejected')) WITH CHECK (created_by=auth.uid() AND status IN ('draft','pending_approval'));
DROP POLICY IF EXISTS "graphic designs admin review" ON public.iycon_graphic_designs;
CREATE POLICY "graphic designs admin review" ON public.iycon_graphic_designs FOR UPDATE TO authenticated USING (public.has_platform_role('super_admin')) WITH CHECK (public.has_platform_role('super_admin'));
GRANT SELECT,INSERT,UPDATE ON public.iycon_graphic_designs TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
