-- =====================================================
-- IYCON DIGITAL HEADQUARTERS
-- MIGRATION 008
-- OFFICE REPORTING & RECORDS CENTRE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.office_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.executive_offices(id) ON DELETE CASCADE,
  report_reference TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  report_type TEXT NOT NULL DEFAULT 'monthly'
    CHECK (report_type IN ('monthly','quarterly','annual','project','activity','financial','welfare','other')),
  reporting_period TEXT NOT NULL,
  period_start DATE,
  period_end DATE,
  executive_summary TEXT,
  activities_completed TEXT,
  achievements TEXT,
  challenges TEXT,
  financial_summary TEXT,
  next_steps TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','submitted','under_review','approved','returned','archived')),
  submitted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  submitted_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS office_reports_office_period_idx
ON public.office_reports(office_id, period_start DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS office_reports_status_idx
ON public.office_reports(status, submitted_at DESC);

ALTER TABLE public.office_documents
  ADD COLUMN IF NOT EXISTS report_id UUID
  REFERENCES public.office_reports(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS office_documents_report_id_idx
ON public.office_documents(report_id);

CREATE TABLE IF NOT EXISTS public.office_report_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES public.office_reports(id) ON DELETE CASCADE,
  office_id UUID NOT NULL REFERENCES public.executive_offices(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  note TEXT,
  event_details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS office_report_history_report_idx
ON public.office_report_history(report_id, created_at DESC);

ALTER TABLE public.office_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.office_report_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Office members read reports" ON public.office_reports;
CREATE POLICY "Office members read reports"
ON public.office_reports FOR SELECT TO authenticated
USING (
  public.has_platform_role('super_admin')
  OR public.is_office_workspace_member(office_id)
);

DROP POLICY IF EXISTS "Office heads create reports" ON public.office_reports;
CREATE POLICY "Office heads create reports"
ON public.office_reports FOR INSERT TO authenticated
WITH CHECK (
  public.has_platform_role('super_admin')
  OR public.is_office_workspace_head(office_id)
);

DROP POLICY IF EXISTS "Office heads update draft reports and admins manage" ON public.office_reports;
CREATE POLICY "Office heads update draft reports and admins manage"
ON public.office_reports FOR UPDATE TO authenticated
USING (
  public.has_platform_role('super_admin')
  OR (public.is_office_workspace_head(office_id) AND status IN ('draft','returned'))
)
WITH CHECK (
  public.has_platform_role('super_admin')
  OR (public.is_office_workspace_head(office_id) AND status IN ('draft','submitted','returned'))
);

DROP POLICY IF EXISTS "Super admins delete reports" ON public.office_reports;
CREATE POLICY "Super admins delete reports"
ON public.office_reports FOR DELETE TO authenticated
USING (public.has_platform_role('super_admin'));

DROP POLICY IF EXISTS "Office members read report history" ON public.office_report_history;
CREATE POLICY "Office members read report history"
ON public.office_report_history FOR SELECT TO authenticated
USING (
  public.has_platform_role('super_admin')
  OR public.is_office_workspace_member(office_id)
);

DROP POLICY IF EXISTS "Report actors write history" ON public.office_report_history;
CREATE POLICY "Report actors write history"
ON public.office_report_history FOR INSERT TO authenticated
WITH CHECK (
  public.has_platform_role('super_admin')
  OR public.is_office_workspace_head(office_id)
);

CREATE OR REPLACE FUNCTION public.capture_office_report_history()
RETURNS TRIGGER
LANGUAGE PLPGSQL
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID;
  v_event TEXT;
BEGIN
  v_actor := auth.uid();

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.office_report_history (
      report_id, office_id, actor_id, event_type, new_status, note, event_details
    ) VALUES (
      NEW.id, NEW.office_id, COALESCE(v_actor, NEW.submitted_by),
      'report_created', NEW.status, NEW.review_note,
      jsonb_build_object('title', NEW.title, 'report_reference', NEW.report_reference,
                         'report_type', NEW.report_type, 'reporting_period', NEW.reporting_period)
    );
    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    v_event := CASE
      WHEN NEW.status = 'submitted' THEN 'report_submitted'
      WHEN NEW.status = 'under_review' THEN 'report_under_review'
      WHEN NEW.status = 'approved' THEN 'report_approved'
      WHEN NEW.status = 'returned' THEN 'report_returned'
      WHEN NEW.status = 'archived' THEN 'report_archived'
      ELSE 'report_status_changed'
    END;

    INSERT INTO public.office_report_history (
      report_id, office_id, actor_id, event_type, previous_status, new_status, note, event_details
    ) VALUES (
      NEW.id, NEW.office_id, v_actor, v_event, OLD.status, NEW.status,
      NEW.review_note, jsonb_build_object('title', NEW.title, 'report_reference', NEW.report_reference)
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS office_report_history_capture ON public.office_reports;
CREATE TRIGGER office_report_history_capture
AFTER INSERT OR UPDATE ON public.office_reports
FOR EACH ROW EXECUTE FUNCTION public.capture_office_report_history();

CREATE OR REPLACE FUNCTION public.set_office_report_updated_at()
RETURNS TRIGGER
LANGUAGE PLPGSQL
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS office_report_updated_at ON public.office_reports;
CREATE TRIGGER office_report_updated_at
BEFORE UPDATE ON public.office_reports
FOR EACH ROW EXECUTE FUNCTION public.set_office_report_updated_at();

-- =====================================================
-- MIGRATION 008 COMPLETE
-- =====================================================