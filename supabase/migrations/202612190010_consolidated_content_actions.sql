-- IYCON DIGITAL HEADQUARTERS
-- Consolidated migration: Meeting Centre records + content action menus + IYCON AI history.
-- Safe to run if any of the individual action migrations have already been applied.
BEGIN;

-- =========================================================
-- 1. MEETING CENTRE: attendance register and continuity
-- =========================================================
ALTER TABLE public.meetings
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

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

CREATE INDEX IF NOT EXISTS meetings_active_schedule_idx
  ON public.meetings(starts_at) WHERE archived_at IS NULL;

DROP POLICY IF EXISTS attendance_host_manage ON public.meeting_attendance;
CREATE POLICY attendance_host_manage ON public.meeting_attendance
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.meetings m
    WHERE m.id=meeting_id AND (m.host_id=auth.uid() OR public.has_platform_role('super_admin'))
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.meetings m
    WHERE m.id=meeting_id AND (m.host_id=auth.uid() OR public.has_platform_role('super_admin'))
  ));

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

-- =========================================================
-- 2. CHAT: edit, unsend and delete-for-me
-- =========================================================
ALTER TABLE public.communication_messages
  ADD COLUMN IF NOT EXISTS edited_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE TABLE IF NOT EXISTS public.communication_message_hidden (
  message_id uuid NOT NULL REFERENCES public.communication_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  hidden_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(message_id,user_id)
);
ALTER TABLE public.communication_message_hidden ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS communication_message_hidden_read_own ON public.communication_message_hidden;
CREATE POLICY communication_message_hidden_read_own
ON public.communication_message_hidden FOR SELECT TO authenticated
USING(user_id=auth.uid());

DROP POLICY IF EXISTS communication_message_hidden_insert_own ON public.communication_message_hidden;
CREATE POLICY communication_message_hidden_insert_own
ON public.communication_message_hidden FOR INSERT TO authenticated
WITH CHECK (
  user_id=auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.communication_messages m
    WHERE m.id=message_id
      AND public.is_communication_member(m.conversation_id)
      AND m.deleted_at IS NULL
  )
);
GRANT SELECT,INSERT ON public.communication_message_hidden TO authenticated;

DROP POLICY IF EXISTS communication_messages_edit_own ON public.communication_messages;
CREATE POLICY communication_messages_edit_own
ON public.communication_messages FOR UPDATE TO authenticated
USING(sender_id=auth.uid() AND deleted_at IS NULL)
WITH CHECK(sender_id=auth.uid());
REVOKE UPDATE ON public.communication_messages FROM authenticated;\nGRANT UPDATE(body,edited_at,deleted_at) ON public.communication_messages TO authenticated;

-- =========================================================
-- 3. COMMUNITY MOMENTS AND COMMENTS
-- =========================================================
ALTER TABLE public.community_gallery_posts
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

DROP POLICY IF EXISTS community_gallery_owner_update_approved ON public.community_gallery_posts;
CREATE POLICY community_gallery_owner_update_approved
ON public.community_gallery_posts FOR UPDATE TO authenticated
USING(submitted_by=auth.uid() AND status='approved' AND deleted_at IS NULL)
WITH CHECK(submitted_by=auth.uid() AND status='approved');
GRANT UPDATE(title,caption,updated_at,deleted_at) ON public.community_gallery_posts TO authenticated;

DROP POLICY IF EXISTS community_gallery_comments_update_own ON public.community_gallery_comments;
CREATE POLICY community_gallery_comments_update_own
ON public.community_gallery_comments FOR UPDATE TO authenticated
USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());

DROP POLICY IF EXISTS community_gallery_comments_delete_own ON public.community_gallery_comments;
CREATE POLICY community_gallery_comments_delete_own
ON public.community_gallery_comments FOR DELETE TO authenticated
USING(user_id=auth.uid());
GRANT UPDATE(body) ON public.community_gallery_comments TO authenticated;\nGRANT DELETE ON public.community_gallery_comments TO authenticated;

-- =========================================================
-- 4. ANONYMOUS POSTS: private owner controls, identity hidden
-- =========================================================
CREATE OR REPLACE VIEW public.iycon_anonymous_feed AS
SELECT id,body,created_at,(author_id=auth.uid()) AS is_mine
FROM public.iycon_anonymous_posts
WHERE status='published';
GRANT SELECT ON public.iycon_anonymous_feed TO authenticated;

CREATE OR REPLACE FUNCTION public.iycon_edit_own_anonymous_post(post_id uuid,new_body text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF char_length(trim(coalesce(new_body,''))) NOT BETWEEN 2 AND 4000 THEN
    RAISE EXCEPTION 'Write between 2 and 4000 characters';
  END IF;
  UPDATE public.iycon_anonymous_posts
  SET body=trim(new_body)
  WHERE id=post_id AND author_id=auth.uid() AND status='published';
  IF NOT FOUND THEN RAISE EXCEPTION 'Post not found or no longer editable'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.iycon_delete_own_anonymous_post(post_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.iycon_anonymous_posts
  SET status='removed'
  WHERE id=post_id AND author_id=auth.uid() AND status='published';
  IF NOT FOUND THEN RAISE EXCEPTION 'Post not found or already removed'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.iycon_edit_own_anonymous_post(uuid,text) FROM public;
REVOKE ALL ON FUNCTION public.iycon_delete_own_anonymous_post(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.iycon_edit_own_anonymous_post(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.iycon_delete_own_anonymous_post(uuid) TO authenticated;

-- =========================================================
-- 5. IYCON AI: member-owned chat history deletion
-- =========================================================
DROP POLICY IF EXISTS iycon_ai_conversations_owner_delete ON public.iycon_ai_conversations;
CREATE POLICY iycon_ai_conversations_owner_delete
ON public.iycon_ai_conversations FOR DELETE TO authenticated
USING(user_id=auth.uid());
GRANT DELETE ON public.iycon_ai_conversations TO authenticated;
CREATE INDEX IF NOT EXISTS iycon_ai_conversations_owner_agent_updated_idx
ON public.iycon_ai_conversations(user_id,agent_id,updated_at DESC);

-- =========================================================
-- 6. PUBLIC LIBRARY: managers edit and delete file records
-- =========================================================
DROP POLICY IF EXISTS iycon_public_files_manager_update ON public.iycon_public_files;
CREATE POLICY iycon_public_files_manager_update
ON public.iycon_public_files FOR UPDATE TO authenticated
USING(public.has_platform_role('super_admin') OR public.has_platform_role('media_manager'))
WITH CHECK(public.has_platform_role('super_admin') OR public.has_platform_role('media_manager'));

DROP POLICY IF EXISTS iycon_public_files_manager_delete ON public.iycon_public_files;
CREATE POLICY iycon_public_files_manager_delete
ON public.iycon_public_files FOR DELETE TO authenticated
USING(public.has_platform_role('super_admin') OR public.has_platform_role('media_manager'));
GRANT UPDATE,DELETE ON public.iycon_public_files TO authenticated;

-- =========================================================
-- 7. MEETING RECORDS: protect approved/published institutional history
-- =========================================================
DROP POLICY IF EXISTS meeting_highlights_delete_draft_host ON public.meeting_highlights;
CREATE POLICY meeting_highlights_delete_draft_host
ON public.meeting_highlights FOR DELETE TO authenticated
USING (
  status='draft'
  AND EXISTS (
    SELECT 1 FROM public.meetings m
    WHERE m.id=meeting_id AND (m.host_id=auth.uid() OR public.has_platform_role('super_admin'))
  )
);

CREATE OR REPLACE FUNCTION public.iycon_protect_official_meeting_record_delete()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF TG_TABLE_NAME='meeting_minutes' THEN
    IF OLD.status='approved' THEN
      RAISE EXCEPTION 'Approved minutes are protected. Use the formal correction process.';
    END IF;
  ELSIF TG_TABLE_NAME='meeting_resolutions' THEN
    IF OLD.decision_status IN ('adopted','approved') THEN
      RAISE EXCEPTION 'Adopted resolutions are protected as institutional records.';
    END IF;
  ELSIF TG_TABLE_NAME='meeting_highlights' THEN
    IF OLD.status='published' THEN
      RAISE EXCEPTION 'Published meeting highlights are protected.';
    END IF;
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
CREATE TRIGGER protect_approved_minutes_delete BEFORE DELETE ON public.meeting_minutes
FOR EACH ROW EXECUTE FUNCTION public.iycon_protect_official_meeting_record_delete();

DROP TRIGGER IF EXISTS protect_adopted_resolutions_delete ON public.meeting_resolutions;
CREATE TRIGGER protect_adopted_resolutions_delete BEFORE DELETE ON public.meeting_resolutions
FOR EACH ROW EXECUTE FUNCTION public.iycon_protect_official_meeting_record_delete();

DROP TRIGGER IF EXISTS protect_published_highlights_delete ON public.meeting_highlights;
CREATE TRIGGER protect_published_highlights_delete BEFORE DELETE ON public.meeting_highlights
FOR EACH ROW EXECUTE FUNCTION public.iycon_protect_official_meeting_record_delete();

-- =========================================================
-- 8. OFFICIAL ANNOUNCEMENTS: administrator deletion
-- =========================================================
DROP POLICY IF EXISTS iycon_announcements_delete_admin ON public.iycon_announcements;
CREATE POLICY iycon_announcements_delete_admin
ON public.iycon_announcements FOR DELETE TO authenticated
USING(public.has_platform_role('super_admin'));
GRANT DELETE ON public.iycon_announcements TO authenticated;

NOTIFY pgrst,'reload schema';
COMMIT;
