-- IYCON additional announcement and meeting-record safeguards
BEGIN;

DROP POLICY IF EXISTS iycon_announcements_delete_admin ON public.iycon_announcements;
CREATE POLICY iycon_announcements_delete_admin
ON public.iycon_announcements FOR DELETE TO authenticated
USING (public.has_platform_role('super_admin'));
GRANT DELETE ON public.iycon_announcements TO authenticated;

-- The Meeting Centre frontend checks all linked records before offering deletion.
-- This server-side condition also protects invitation history.
DROP POLICY IF EXISTS meetings_delete_empty_host_admin ON public.meetings;
CREATE POLICY meetings_delete_empty_host_admin
ON public.meetings FOR DELETE TO authenticated
USING (
  (host_id=auth.uid() OR public.has_platform_role('super_admin'))
  AND NOT EXISTS (SELECT 1 FROM public.meeting_attendance a WHERE a.meeting_id=id)
  AND NOT EXISTS (SELECT 1 FROM public.meeting_agenda_items a WHERE a.meeting_id=id)
  AND NOT EXISTS (SELECT 1 FROM public.meeting_minutes a WHERE a.meeting_id=id)
  AND NOT EXISTS (SELECT 1 FROM public.meeting_resolutions r WHERE r.meeting_id=id)
  AND NOT EXISTS (SELECT 1 FROM public.meeting_action_items a WHERE a.meeting_id=id)
  AND NOT EXISTS (SELECT 1 FROM public.meeting_recordings r WHERE r.meeting_id=id)
  AND NOT EXISTS (SELECT 1 FROM public.meeting_chat_messages c WHERE c.meeting_id=id)
  AND NOT EXISTS (SELECT 1 FROM public.meeting_highlights h WHERE h.meeting_id=id)
  AND NOT EXISTS (SELECT 1 FROM public.meeting_participants p WHERE p.meeting_id=id)
);

NOTIFY pgrst,'reload schema';
COMMIT;
