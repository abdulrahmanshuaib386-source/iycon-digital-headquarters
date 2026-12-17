-- =====================================================
-- IYCON DIGITAL HEADQUARTERS
-- MIGRATION 006: EXECUTIVE DECISION CENTRE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.executive_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID REFERENCES public.executive_offices(id) ON DELETE SET NULL,
  reference_number TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  decision_type TEXT NOT NULL DEFAULT 'executive',
  proposal TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('draft','submitted','approved','rejected','deferred','implemented','withdrawn')),
  submitted_by UUID NOT NULL REFERENCES auth.users(id),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_by UUID REFERENCES auth.users(id),
  decided_at TIMESTAMPTZ,
  decision_note TEXT,
  effective_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS executive_decisions_status_idx
  ON public.executive_decisions(status, submitted_at DESC);
CREATE INDEX IF NOT EXISTS executive_decisions_office_idx
  ON public.executive_decisions(office_id, submitted_at DESC);

ALTER TABLE public.executive_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Executive decision readers" ON public.executive_decisions;
CREATE POLICY "Executive decision readers"
ON public.executive_decisions FOR SELECT TO authenticated
USING (
  public.has_platform_role('super_admin')
  OR (office_id IS NOT NULL AND public.is_office_workspace_member(office_id))
);

DROP POLICY IF EXISTS "Office heads submit executive decisions" ON public.executive_decisions;
CREATE POLICY "Office heads submit executive decisions"
ON public.executive_decisions FOR INSERT TO authenticated
WITH CHECK (
  submitted_by = auth.uid()
  AND (
    public.has_platform_role('super_admin')
    OR (office_id IS NOT NULL AND public.is_office_workspace_head(office_id))
  )
);

DROP POLICY IF EXISTS "Super admins manage executive decisions" ON public.executive_decisions;
CREATE POLICY "Super admins manage executive decisions"
ON public.executive_decisions FOR UPDATE TO authenticated
USING (public.has_platform_role('super_admin'))
WITH CHECK (public.has_platform_role('super_admin'));

DROP POLICY IF EXISTS "Super admins delete executive decisions" ON public.executive_decisions;
CREATE POLICY "Super admins delete executive decisions"
ON public.executive_decisions FOR DELETE TO authenticated
USING (public.has_platform_role('super_admin'));

CREATE OR REPLACE FUNCTION public.set_executive_decision_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  IF OLD.status IS DISTINCT FROM NEW.status
     AND NEW.status IN ('approved','rejected','deferred','implemented','withdrawn') THEN
    NEW.decided_by = auth.uid();
    NEW.decided_at = NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS executive_decision_updated_at ON public.executive_decisions;
CREATE TRIGGER executive_decision_updated_at
BEFORE UPDATE ON public.executive_decisions
FOR EACH ROW
EXECUTE FUNCTION public.set_executive_decision_updated_at();

-- Office heads may submit proposals for their own office.
-- Only Super Admin can approve, reject, defer, implement or withdraw them.
