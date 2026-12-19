-- IYCON Meeting Centre reliability and records hardening
-- Preserve official records: historical meetings are archived, not silently destroyed.
ALTER TABLE public.meetings
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- Manual register entries need a guest/member name and may not have an auth account.
ALTER TABLE public.meeting_attendance
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS attendee_name text,
  ADD COLUMN IF NOT EXISTS attendee_phone text,
  ADD COLUMN IF NOT EXISTS attendance_status text NOT NULL DEFAULT 'present',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.meeting_attendance
  DROP CONSTRAINT IF EXISTS meeting_attendance_attendance_status_check;
ALTER TABLE public.meeting_attendance
  ADD CONSTRAINT meeting_attendance_attendance_status_check
  CHECK (attendance_status IN ('present','late','absent','excused'));

-- Keep archived meetings out of normal meeting lists while retaining their records.
CREATE INDEX IF NOT EXISTS meetings_active_schedule_idx
  ON public.meetings(starts_at) WHERE archived_at IS NULL;

-- Hosts and Super Administrators may manage the official attendance register.
DROP POLICY IF EXISTS attendance_host_manage ON public.meeting_attendance;
CREATE POLICY attendance_host_manage ON public.meeting_attendance
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.meetings m
      WHERE m.id = meeting_id
        AND (m.host_id = auth.uid() OR public.has_platform_role('super_admin'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.meetings m
      WHERE m.id = meeting_id
        AND (m.host_id = auth.uid() OR public.has_platform_role('super_admin'))
    )
  );

-- A meeting can be physically deleted only when it has no official record children.
-- The UI will offer Archive for meetings with records so institutional history survives.
DROP POLICY IF EXISTS meetings_delete_empty_host_admin ON public.meetings;
CREATE POLICY meetings_delete_empty_host_admin ON public.meetings
  FOR DELETE TO authenticated
  USING (
    (host_id = auth.uid() OR public.has_platform_role('super_admin'))
    AND NOT EXISTS (SELECT 1 FROM public.meeting_attendance a WHERE a.meeting_id = id)
    AND NOT EXISTS (SELECT 1 FROM public.meeting_agenda_items a WHERE a.meeting_id = id)
    AND NOT EXISTS (SELECT 1 FROM public.meeting_minutes a WHERE a.meeting_id = id)
    AND NOT EXISTS (SELECT 1 FROM public.meeting_resolutions r WHERE r.meeting_id = id)
    AND NOT EXISTS (SELECT 1 FROM public.meeting_action_items a WHERE a.meeting_id = id)
    AND NOT EXISTS (SELECT 1 FROM public.meeting_recordings r WHERE r.meeting_id = id)
    AND NOT EXISTS (SELECT 1 FROM public.meeting_chat_messages c WHERE c.meeting_id = id)
    AND NOT EXISTS (SELECT 1 FROM public.meeting_highlights h WHERE h.meeting_id = id)
    AND NOT EXISTS (SELECT 1 FROM public.meeting_participants p WHERE p.meeting_id = id)
  );

-- Archived records are visible to their host, participants and Super Administrators.
