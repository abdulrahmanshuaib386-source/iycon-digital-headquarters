-- IYCON additional content-action safeguards
BEGIN;

-- Public library metadata is editable/removable only by authorised managers.
DROP POLICY IF EXISTS iycon_public_files_manager_update ON public.iycon_public_files;
CREATE POLICY iycon_public_files_manager_update
ON public.iycon_public_files FOR UPDATE TO authenticated
USING (public.has_platform_role('super_admin') OR public.has_platform_role('media_manager'))
WITH CHECK (public.has_platform_role('super_admin') OR public.has_platform_role('media_manager'));

DROP POLICY IF EXISTS iycon_public_files_manager_delete ON public.iycon_public_files;
CREATE POLICY iycon_public_files_manager_delete
ON public.iycon_public_files FOR DELETE TO authenticated
USING (public.has_platform_role('super_admin') OR public.has_platform_role('media_manager'));

GRANT UPDATE,DELETE ON public.iycon_public_files TO authenticated;

-- Draft highlights may be removed by their meeting host/admin.
DROP POLICY IF EXISTS meeting_highlights_delete_draft_host ON public.meeting_highlights;
CREATE POLICY meeting_highlights_delete_draft_host
ON public.meeting_highlights FOR DELETE TO authenticated
USING (
  status='draft'
  AND EXISTS (
    SELECT 1 FROM public.meetings m
    WHERE m.id=meeting_id
      AND (m.host_id=auth.uid() OR public.has_platform_role('super_admin'))
  )
);

-- Never silently delete approved minutes, adopted resolutions or published highlights.
CREATE OR REPLACE FUNCTION public.iycon_protect_official_meeting_record_delete()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF TG_TABLE_NAME='meeting_minutes' AND OLD.status='approved' THEN
    RAISE EXCEPTION 'Approved minutes are protected. Use the formal correction process.';
  END IF;
  IF TG_TABLE_NAME='meeting_resolutions' AND OLD.decision_status IN ('adopted','approved') THEN
    RAISE EXCEPTION 'Adopted resolutions are protected as institutional records.';
  END IF;
  IF TG_TABLE_NAME='meeting_highlights' AND OLD.status='published' THEN
    RAISE EXCEPTION 'Published meeting highlights are protected.';
  END IF;
  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.iycon_protect_official_meeting_record_update()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF TG_TABLE_NAME='meeting_minutes' THEN
    IF OLD.status='approved' THEN
      RAISE EXCEPTION 'Approved minutes cannot be edited. Use the formal correction process.';
    END IF;
  ELSIF TG_TABLE_NAME='meeting_resolutions' THEN
    IF OLD.decision_status IN ('adopted','approved') THEN
      RAISE EXCEPTION 'Adopted resolutions cannot be edited.';
    END IF;
  ELSIF TG_TABLE_NAME='meeting_highlights' THEN
    IF OLD.status='published' THEN
      RAISE EXCEPTION 'Published meeting highlights cannot be edited.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_approved_minutes_update ON public.meeting_minutes;
CREATE TRIGGER protect_approved_minutes_update BEFORE UPDATE ON public.meeting_minutes
FOR EACH ROW EXECUTE FUNCTION public.iycon_protect_official_meeting_record_update();

DROP TRIGGER IF EXISTS protect_adopted_resolutions_update ON public.meeting_resolutions;
CREATE TRIGGER protect_adopted_resolutions_update BEFORE UPDATE ON public.meeting_resolutions
FOR EACH ROW EXECUTE FUNCTION public.iycon_protect_official_meeting_record_update();

DROP TRIGGER IF EXISTS protect_published_highlights_update ON public.meeting_highlights;
CREATE TRIGGER protect_published_highlights_update BEFORE UPDATE ON public.meeting_highlights
FOR EACH ROW EXECUTE FUNCTION public.iycon_protect_official_meeting_record_update();

DROP TRIGGER IF EXISTS protect_approved_minutes_delete ON public.meeting_minutes;
CREATE TRIGGER protect_approved_minutes_delete
BEFORE DELETE ON public.meeting_minutes
FOR EACH ROW EXECUTE FUNCTION public.iycon_protect_official_meeting_record_delete();

DROP TRIGGER IF EXISTS protect_adopted_resolutions_delete ON public.meeting_resolutions;
CREATE TRIGGER protect_adopted_resolutions_delete
BEFORE DELETE ON public.meeting_resolutions
FOR EACH ROW EXECUTE FUNCTION public.iycon_protect_official_meeting_record_delete();

DROP TRIGGER IF EXISTS protect_published_highlights_delete ON public.meeting_highlights;
CREATE TRIGGER protect_published_highlights_delete
BEFORE DELETE ON public.meeting_highlights
FOR EACH ROW EXECUTE FUNCTION public.iycon_protect_official_meeting_record_delete();

NOTIFY pgrst,'reload schema';
COMMIT;
