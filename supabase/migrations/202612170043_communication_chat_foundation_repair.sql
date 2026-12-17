-- ============================================================
-- IYCON MIGRATION 043: COMMUNICATION CHAT FOUNDATION REPAIR
-- Repairs missing conversation tables and installs the two RPCs
-- used by Community Chat and one-to-one Direct Messages.
-- Safe to run more than once.
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.communication_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_type text NOT NULL DEFAULT 'group'
    CHECK (conversation_type IN ('direct','group','committee','executive')),
  title text,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.communication_conversation_members (
  conversation_id uuid NOT NULL REFERENCES public.communication_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  member_role text NOT NULL DEFAULT 'member'
    CHECK (member_role IN ('owner','moderator','member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_read_at timestamptz,
  muted boolean NOT NULL DEFAULT false,
  PRIMARY KEY (conversation_id,user_id)
);

CREATE TABLE IF NOT EXISTS public.communication_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.communication_conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  body text NOT NULL,
  message_type text NOT NULL DEFAULT 'text'
    CHECK (message_type IN ('text','system')),
  created_at timestamptz NOT NULL DEFAULT now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  CONSTRAINT communication_message_body_length
    CHECK (char_length(trim(body)) BETWEEN 1 AND 5000)
);

CREATE TABLE IF NOT EXISTS public.communication_user_blocks (
  blocker_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id,blocked_id),
  CONSTRAINT communication_no_self_block CHECK (blocker_id <> blocked_id)
);

CREATE TABLE IF NOT EXISTS public.communication_message_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.communication_messages(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.communication_conversations(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL DEFAULT 'other'
    CHECK (reason IN ('harassment','spam','threats','hate','impersonation','other')),
  details text,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open','reviewing','actioned','dismissed')),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS communication_members_user_idx
  ON public.communication_conversation_members(user_id,joined_at DESC);
CREATE INDEX IF NOT EXISTS communication_messages_conversation_idx
  ON public.communication_messages(conversation_id,created_at DESC);

CREATE OR REPLACE FUNCTION public.is_communication_member(target_conversation uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.communication_conversation_members cm
    WHERE cm.conversation_id=target_conversation AND cm.user_id=auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.communication_users_blocked(user_a uuid,user_b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.communication_user_blocks b
    WHERE (b.blocker_id=user_a AND b.blocked_id=user_b)
       OR (b.blocker_id=user_b AND b.blocked_id=user_a)
  );
$$;

REVOKE ALL ON FUNCTION public.is_communication_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.communication_users_blocked(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_communication_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.communication_users_blocked(uuid,uuid) TO authenticated;

ALTER TABLE public.communication_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_user_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_message_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS communication_conversations_read_members ON public.communication_conversations;
CREATE POLICY communication_conversations_read_members
ON public.communication_conversations FOR SELECT TO authenticated
USING (public.is_communication_member(id) OR public.has_platform_role('super_admin'));

DROP POLICY IF EXISTS communication_conversations_create ON public.communication_conversations;
CREATE POLICY communication_conversations_create
ON public.communication_conversations FOR INSERT TO authenticated
WITH CHECK (created_by=auth.uid());

DROP POLICY IF EXISTS communication_members_read ON public.communication_conversation_members;
CREATE POLICY communication_members_read
ON public.communication_conversation_members FOR SELECT TO authenticated
USING (user_id=auth.uid() OR public.is_communication_member(conversation_id)
       OR public.has_platform_role('super_admin'));

DROP POLICY IF EXISTS communication_members_add ON public.communication_conversation_members;
CREATE POLICY communication_members_add
ON public.communication_conversation_members FOR INSERT TO authenticated
WITH CHECK (user_id=auth.uid() OR public.has_platform_role('super_admin'));

DROP POLICY IF EXISTS communication_members_leave ON public.communication_conversation_members;
CREATE POLICY communication_members_leave
ON public.communication_conversation_members FOR DELETE TO authenticated
USING (user_id=auth.uid() OR public.has_platform_role('super_admin'));

DROP POLICY IF EXISTS communication_messages_read_members ON public.communication_messages;
CREATE POLICY communication_messages_read_members
ON public.communication_messages FOR SELECT TO authenticated
USING (public.is_communication_member(conversation_id)
       OR public.has_platform_role('super_admin'));

DROP POLICY IF EXISTS communication_messages_send_members ON public.communication_messages;
CREATE POLICY communication_messages_send_members
ON public.communication_messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id=auth.uid()
  AND message_type='text'
  AND public.is_communication_member(conversation_id)
);

DROP POLICY IF EXISTS communication_messages_edit_own ON public.communication_messages;
CREATE POLICY communication_messages_edit_own
ON public.communication_messages FOR UPDATE TO authenticated
USING (sender_id=auth.uid() AND deleted_at IS NULL)
WITH CHECK (sender_id=auth.uid());

DROP POLICY IF EXISTS communication_blocks_read_own ON public.communication_user_blocks;
CREATE POLICY communication_blocks_read_own
ON public.communication_user_blocks FOR SELECT TO authenticated
USING (blocker_id=auth.uid());

DROP POLICY IF EXISTS communication_blocks_manage_own ON public.communication_user_blocks;
CREATE POLICY communication_blocks_manage_own
ON public.communication_user_blocks FOR ALL TO authenticated
USING (blocker_id=auth.uid()) WITH CHECK (blocker_id=auth.uid());

DROP POLICY IF EXISTS communication_reports_submit ON public.communication_message_reports;
CREATE POLICY communication_reports_submit
ON public.communication_message_reports FOR INSERT TO authenticated
WITH CHECK (
  reporter_id=auth.uid()
  AND public.is_communication_member(conversation_id)
  AND EXISTS (
    SELECT 1 FROM public.communication_messages m
    WHERE m.id=message_id AND m.conversation_id=communication_message_reports.conversation_id
  )
);

DROP POLICY IF EXISTS communication_reports_read_own_or_moderator ON public.communication_message_reports;
CREATE POLICY communication_reports_read_own_or_moderator
ON public.communication_message_reports FOR SELECT TO authenticated
USING (reporter_id=auth.uid() OR public.has_platform_role('moderator')
       OR public.has_platform_role('super_admin'));

GRANT SELECT,INSERT ON public.communication_conversations TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON public.communication_conversation_members TO authenticated;
GRANT SELECT,INSERT,UPDATE ON public.communication_messages TO authenticated;
GRANT SELECT,INSERT,DELETE ON public.communication_user_blocks TO authenticated;
GRANT SELECT,INSERT ON public.communication_message_reports TO authenticated;

-- One shared community conversation for all signed-in members.
CREATE OR REPLACE FUNCTION public.iycon_join_community_chat()
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;

  SELECT id INTO cid
  FROM public.communication_conversations
  WHERE title='IYCON Community Chat' AND conversation_type='group'
  ORDER BY created_at
  LIMIT 1;

  IF cid IS NULL THEN
    INSERT INTO public.communication_conversations(conversation_type,title,created_by)
    VALUES('group','IYCON Community Chat',auth.uid())
    RETURNING id INTO cid;
  END IF;

  INSERT INTO public.communication_conversation_members(conversation_id,user_id,member_role)
  VALUES(cid,auth.uid(),'member')
  ON CONFLICT(conversation_id,user_id) DO NOTHING;

  RETURN cid;
END;
$$;

-- Create or reopen a private one-to-one conversation.
CREATE OR REPLACE FUNCTION public.start_communication_direct_conversation(target_user uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  current_user_id uuid := auth.uid();
  found_conversation uuid;
BEGIN
  IF current_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF target_user IS NULL OR target_user=current_user_id THEN
    RAISE EXCEPTION 'Choose another valid member';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=target_user) THEN
    RAISE EXCEPTION 'Member not found';
  END IF;
  IF public.communication_users_blocked(current_user_id,target_user) THEN
    RAISE EXCEPTION 'This private conversation is unavailable';
  END IF;

  SELECT c.id INTO found_conversation
  FROM public.communication_conversations c
  WHERE c.conversation_type='direct'
    AND EXISTS(SELECT 1 FROM public.communication_conversation_members a
      WHERE a.conversation_id=c.id AND a.user_id=current_user_id)
    AND EXISTS(SELECT 1 FROM public.communication_conversation_members b
      WHERE b.conversation_id=c.id AND b.user_id=target_user)
    AND (SELECT count(*) FROM public.communication_conversation_members n
      WHERE n.conversation_id=c.id)=2
  ORDER BY c.created_at DESC LIMIT 1;

  IF found_conversation IS NOT NULL THEN RETURN found_conversation; END IF;

  INSERT INTO public.communication_conversations(conversation_type,created_by)
  VALUES('direct',current_user_id) RETURNING id INTO found_conversation;

  INSERT INTO public.communication_conversation_members(conversation_id,user_id,member_role)
  VALUES(found_conversation,current_user_id,'owner'),
        (found_conversation,target_user,'member');

  RETURN found_conversation;
END;
$$;

REVOKE ALL ON FUNCTION public.iycon_join_community_chat() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.start_communication_direct_conversation(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_join_community_chat() TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_communication_direct_conversation(uuid) TO authenticated;

DO $$
BEGIN
  IF EXISTS(SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.communication_messages;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END;
$$;

NOTIFY pgrst,'reload schema';
COMMIT;
