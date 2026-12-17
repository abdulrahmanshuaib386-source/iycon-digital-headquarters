-- =====================================================
-- IYCON DIGITAL HEADQUARTERS
-- MIGRATION 009
-- OFFICE MEETINGS <-> CENTRAL MEETING CENTRE
-- =====================================================
BEGIN;

ALTER TABLE public.office_meetings
  ADD COLUMN IF NOT EXISTS central_meeting_id UUID
  REFERENCES public.meetings(id) ON DELETE SET NULL;

ALTER TABLE public.meetings
  ADD COLUMN IF NOT EXISTS office_meeting_id UUID
  REFERENCES public.office_meetings(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS office_meetings_central_meeting_unique
  ON public.office_meetings(central_meeting_id)
  WHERE central_meeting_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS meetings_office_meeting_unique
  ON public.meetings(office_meeting_id)
  WHERE office_meeting_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS meetings_office_meeting_idx
  ON public.meetings(office_meeting_id);

-- Office members can see the central conference entry associated with
-- their own office. Hosts and Super Admin retain normal meeting access.
DROP POLICY IF EXISTS meetings_office_members_read
  ON public.meetings;
CREATE POLICY meetings_office_members_read
ON public.meetings FOR SELECT TO authenticated
USING (
  public.has_platform_role('super_admin')
  OR host_id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.office_meetings om
    WHERE om.id = office_meeting_id
      AND public.is_office_workspace_member(om.office_id)
  )
);

-- An authorised office workspace member may create a central meeting
-- only as themselves and only when linking it to their own office meeting.
DROP POLICY IF EXISTS meetings_office_members_create
  ON public.meetings;
CREATE POLICY meetings_office_members_create
ON public.meetings FOR INSERT TO authenticated
WITH CHECK (
  host_id = auth.uid()
  AND office_meeting_id IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.office_meetings om
    WHERE om.id = office_meeting_id
      AND public.is_office_workspace_member(om.office_id)
  )
);

-- Keep central/office references consistent when either side is removed.
CREATE OR REPLACE FUNCTION public.sync_iycon_office_meeting_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_TABLE_NAME = 'office_meetings' THEN
    IF TG_OP = 'DELETE' AND OLD.central_meeting_id IS NOT NULL THEN
      UPDATE public.meetings
         SET office_meeting_id = NULL
       WHERE id = OLD.central_meeting_id;
      RETURN OLD;
    END IF;
    IF NEW.central_meeting_id IS NOT NULL THEN
      UPDATE public.meetings
         SET office_meeting_id = NEW.id
       WHERE id = NEW.central_meeting_id
         AND office_meeting_id IS DISTINCT FROM NEW.id;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' AND OLD.office_meeting_id IS NOT NULL THEN
    UPDATE public.office_meetings
       SET central_meeting_id = NULL
     WHERE id = OLD.office_meeting_id;
    RETURN OLD;
  END IF;
  IF NEW.office_meeting_id IS NOT NULL THEN
    UPDATE public.office_meetings
       SET central_meeting_id = NEW.id
     WHERE id = NEW.office_meeting_id
       AND central_meeting_id IS DISTINCT FROM NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS office_meeting_link_sync
  ON public.office_meetings;
CREATE TRIGGER office_meeting_link_sync
AFTER INSERT OR UPDATE OF central_meeting_id OR DELETE
ON public.office_meetings
FOR EACH ROW EXECUTE FUNCTION public.sync_iycon_office_meeting_link();

DROP TRIGGER IF EXISTS central_meeting_link_sync
  ON public.meetings;
CREATE TRIGGER central_meeting_link_sync
AFTER INSERT OR UPDATE OF office_meeting_id OR DELETE
ON public.meetings
FOR EACH ROW EXECUTE FUNCTION public.sync_iycon_office_meeting_link();

NOTIFY pgrst, 'reload schema';
COMMIT;

-- =====================================================
-- MIGRATION 009 COMPLETE
-- =====================================================