-- IYCON Executive Office: meeting records, private document storage and task alerts.
-- Run after the office workspace and permission migrations.

BEGIN;

CREATE TABLE IF NOT EXISTS public.office_meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id UUID NOT NULL REFERENCES public.executive_offices(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  agenda TEXT,
  meeting_type TEXT NOT NULL DEFAULT 'office',
  meeting_mode TEXT NOT NULL DEFAULT 'online',
  meeting_link TEXT,
  location TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'scheduled',
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT office_meetings_status_check CHECK (status IN ('scheduled','in_progress','completed','cancelled')),
  CONSTRAINT office_meetings_mode_check CHECK (meeting_mode IN ('online','physical','hybrid'))
);

CREATE INDEX IF NOT EXISTS office_meetings_office_start_idx
  ON public.office_meetings (office_id, starts_at DESC);

ALTER TABLE public.office_meetings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS office_meetings_select ON public.office_meetings;
CREATE POLICY office_meetings_select ON public.office_meetings
FOR SELECT TO authenticated
USING (
  public.has_platform_role('super_admin')
  OR public.is_office_workspace_member(office_id)
);

DROP POLICY IF EXISTS office_meetings_insert ON public.office_meetings;
CREATE POLICY office_meetings_insert ON public.office_meetings
FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND (
    public.has_platform_role('super_admin')
    OR public.is_office_workspace_member(office_id)
  )
);

DROP POLICY IF EXISTS office_meetings_update ON public.office_meetings;
CREATE POLICY office_meetings_update ON public.office_meetings
FOR UPDATE TO authenticated
USING (
  public.has_platform_role('super_admin')
  OR public.is_office_workspace_head(office_id)
)
WITH CHECK (
  public.has_platform_role('super_admin')
  OR public.is_office_workspace_head(office_id)
);

DROP POLICY IF EXISTS office_meetings_delete ON public.office_meetings;
CREATE POLICY office_meetings_delete ON public.office_meetings
FOR DELETE TO authenticated
USING (
  public.has_platform_role('super_admin')
  OR public.is_office_workspace_head(office_id)
);

-- Private bucket: file paths must begin with the office UUID.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'iycon-office-documents',
  'iycon-office-documents',
  FALSE,
  52428800,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = 52428800,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS iycon_office_files_select ON storage.objects;
CREATE POLICY iycon_office_files_select ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'iycon-office-documents'
  AND (
    public.has_platform_role('super_admin')
    OR (
      public.is_office_workspace_member((storage.foldername(name))[1]::UUID)
      AND (
        (storage.foldername(name))[2] IS DISTINCT FROM 'restricted'
        OR public.is_office_workspace_head((storage.foldername(name))[1]::UUID)
      )
    )
  )
);

DROP POLICY IF EXISTS iycon_office_files_insert ON storage.objects;
CREATE POLICY iycon_office_files_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'iycon-office-documents'
  AND (
    public.has_platform_role('super_admin')
    OR (
      public.is_office_workspace_member((storage.foldername(name))[1]::UUID)
      AND (
        (storage.foldername(name))[2] IS DISTINCT FROM 'restricted'
        OR public.is_office_workspace_head((storage.foldername(name))[1]::UUID)
      )
    )
  )
);

DROP POLICY IF EXISTS iycon_office_files_update ON storage.objects;
CREATE POLICY iycon_office_files_update ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'iycon-office-documents'
  AND (
    public.has_platform_role('super_admin')
    OR public.is_office_workspace_head((storage.foldername(name))[1]::UUID)
  )
)
WITH CHECK (
  bucket_id = 'iycon-office-documents'
  AND (
    public.has_platform_role('super_admin')
    OR public.is_office_workspace_head((storage.foldername(name))[1]::UUID)
  )
);

DROP POLICY IF EXISTS iycon_office_files_delete ON storage.objects;
CREATE POLICY iycon_office_files_delete ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'iycon-office-documents'
  AND (
    public.has_platform_role('super_admin')
    OR public.is_office_workspace_head((storage.foldername(name))[1]::UUID)
  )
);

-- Notify the assignee whenever an office task is assigned or reassigned.
CREATE OR REPLACE FUNCTION public.iycon_notify_office_task_assignment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_office_name TEXT;
BEGIN
  IF NEW.assigned_to IS NOT NULL
     AND (
       TG_OP = 'INSERT'
       OR OLD.assigned_to IS DISTINCT FROM NEW.assigned_to
     )
  THEN
    SELECT office_name INTO v_office_name
    FROM public.executive_offices
    WHERE id = NEW.office_id;

    INSERT INTO public.office_notifications
      (office_id, user_id, title, body, category, action_url)
    VALUES (
      NEW.office_id,
      NEW.assigned_to,
      'New office task assigned',
      'You have been assigned: ' || NEW.title || ' (' || COALESCE(v_office_name,'IYCON Office') || ').',
      'task',
      '#executive-offices'
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS iycon_office_task_assignment_notice ON public.office_tasks;
CREATE TRIGGER iycon_office_task_assignment_notice
AFTER INSERT OR UPDATE OF assigned_to ON public.office_tasks
FOR EACH ROW EXECUTE FUNCTION public.iycon_notify_office_task_assignment();

COMMIT;
