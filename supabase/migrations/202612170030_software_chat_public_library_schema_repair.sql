-- IYCON MIGRATION 030
-- Repair missing Software Office, Chat and Public File Library schema.
-- Safe to run after earlier migrations; all objects are idempotent.

BEGIN;

-- 1) SOFTWARE & DEVELOPMENT OFFICE RECORDS
CREATE TABLE IF NOT EXISTS public.software_office_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_type text NOT NULL CHECK (record_type IN ('engineering','infrastructure','security','support','change')),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','critical')),
  reference_url text,
  due_date date,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS software_office_records_type_status_idx
  ON public.software_office_records(record_type,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS software_office_records_created_idx
  ON public.software_office_records(created_at DESC);
ALTER TABLE public.software_office_records ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.software_office_records TO authenticated;
DROP POLICY IF EXISTS software_office_records_read ON public.software_office_records;
CREATE POLICY software_office_records_read ON public.software_office_records
FOR SELECT TO authenticated USING (
  public.has_platform_role('software_development_officer') OR public.has_platform_role('super_admin')
);
DROP POLICY IF EXISTS software_office_records_insert ON public.software_office_records;
CREATE POLICY software_office_records_insert ON public.software_office_records
FOR INSERT TO authenticated WITH CHECK (
  created_by=auth.uid() AND
  (public.has_platform_role('software_development_officer') OR public.has_platform_role('super_admin'))
);
DROP POLICY IF EXISTS software_office_records_update ON public.software_office_records;
CREATE POLICY software_office_records_update ON public.software_office_records
FOR UPDATE TO authenticated USING (
  public.has_platform_role('software_development_officer') OR public.has_platform_role('super_admin')
) WITH CHECK (
  updated_by=auth.uid() AND
  (public.has_platform_role('software_development_officer') OR public.has_platform_role('super_admin'))
);
DROP POLICY IF EXISTS software_office_records_delete ON public.software_office_records;
CREATE POLICY software_office_records_delete ON public.software_office_records
FOR DELETE TO authenticated USING (
  public.has_platform_role('software_development_officer') OR public.has_platform_role('super_admin')
);
CREATE OR REPLACE FUNCTION public.set_software_office_record_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN NEW.updated_at=now(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS software_office_records_updated_at ON public.software_office_records;
CREATE TRIGGER software_office_records_updated_at BEFORE UPDATE ON public.software_office_records
FOR EACH ROW EXECUTE FUNCTION public.set_software_office_record_updated_at();

-- 2) CHAT TABLES (the full messaging policies/RPC are installed by Migration 028)
CREATE TABLE IF NOT EXISTS public.communication_identities (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_alias text NOT NULL,
  use_pseudonym boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS communication_identities_alias_unique
  ON public.communication_identities(lower(trim(display_alias)));
CREATE TABLE IF NOT EXISTS public.communication_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_type text NOT NULL DEFAULT 'group' CHECK (conversation_type IN ('direct','group','committee','executive')),
  title text,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.communication_conversation_members (
  conversation_id uuid NOT NULL REFERENCES public.communication_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  member_role text NOT NULL DEFAULT 'member' CHECK (member_role IN ('owner','moderator','member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_read_at timestamptz,
  muted boolean NOT NULL DEFAULT false,
  PRIMARY KEY(conversation_id,user_id)
);
CREATE TABLE IF NOT EXISTS public.communication_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.communication_conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  body text NOT NULL,
  message_type text NOT NULL DEFAULT 'text' CHECK (message_type IN ('text','system')),
  created_at timestamptz NOT NULL DEFAULT now(),
  edited_at timestamptz,
  deleted_at timestamptz
);
CREATE TABLE IF NOT EXISTS public.communication_user_blocks (
  blocker_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(blocker_id,blocked_id),
  CHECK(blocker_id<>blocked_id)
);
CREATE TABLE IF NOT EXISTS public.communication_message_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.communication_messages(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.communication_conversations(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'open',
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS communication_members_user_idx
  ON public.communication_conversation_members(user_id,joined_at DESC);
CREATE INDEX IF NOT EXISTS communication_messages_conversation_idx
  ON public.communication_messages(conversation_id,created_at DESC);
CREATE INDEX IF NOT EXISTS communication_reports_status_idx
  ON public.communication_message_reports(status,created_at DESC);

-- 3) PUBLIC FILE LIBRARY: align DB columns with current frontend's access controls.
CREATE TABLE IF NOT EXISTS public.iycon_public_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  mime_type text,
  file_size bigint,
  category text NOT NULL DEFAULT 'general',
  access_level text NOT NULL DEFAULT 'public',
  restricted_role text,
  authorized_user_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  status text NOT NULL DEFAULT 'draft',
  uploaded_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  published_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.iycon_public_files
  ADD COLUMN IF NOT EXISTS access_level text NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS restricted_role text,
  ADD COLUMN IF NOT EXISTS authorized_user_ids uuid[] NOT NULL DEFAULT '{}'::uuid[];
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.iycon_public_files'::regclass
      AND conname='iycon_public_files_access_level_check'
  ) THEN
    ALTER TABLE public.iycon_public_files
      ADD CONSTRAINT iycon_public_files_access_level_check
      CHECK (access_level IN ('public','members','office','private'));
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS iycon_public_files_access_status_idx
  ON public.iycon_public_files(access_level,status,created_at DESC);

ALTER TABLE public.iycon_public_files ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS iycon_public_files_member_read ON public.iycon_public_files;
CREATE POLICY iycon_public_files_member_read ON public.iycon_public_files
FOR SELECT TO authenticated USING (
  (status='published' AND (
    access_level IN ('public','members')
    OR (access_level='office' AND restricted_role IS NOT NULL
        AND public.has_platform_role(restricted_role))
    OR (access_level='private' AND auth.uid()=ANY(authorized_user_ids))
  ))
  OR uploaded_by=auth.uid()
  OR public.has_platform_role('super_admin')
  OR public.has_platform_role('media_manager')
);
GRANT SELECT,INSERT,UPDATE ON public.iycon_public_files TO authenticated;

-- Make the schema visible to PostgREST immediately.
NOTIFY pgrst,'reload schema';
COMMIT;
