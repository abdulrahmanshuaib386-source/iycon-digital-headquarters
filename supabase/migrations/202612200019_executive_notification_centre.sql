-- IYCON PHASE 7: EXECUTIVE NOTIFICATION CENTRE
-- Targeted announcements, recipient delivery and read receipts.
BEGIN;

CREATE TABLE IF NOT EXISTS public.iycon_executive_announcements (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 title TEXT NOT NULL CHECK (char_length(title) BETWEEN 4 AND 160),
 body TEXT NOT NULL CHECK (char_length(body) BETWEEN 2 AND 5000),
 audience_label TEXT NOT NULL DEFAULT 'Selected recipients',
 recipient_count INTEGER NOT NULL DEFAULT 0,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.iycon_executive_announcement_recipients (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 announcement_id UUID NOT NULL REFERENCES public.iycon_executive_announcements(id) ON DELETE CASCADE,
 user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 notification_id UUID,
 read_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(announcement_id,user_id)
);

CREATE INDEX IF NOT EXISTS iycon_exec_announcement_sender_idx
 ON public.iycon_executive_announcements(sender_id,created_at DESC);
CREATE INDEX IF NOT EXISTS iycon_exec_announcement_recipient_idx
 ON public.iycon_executive_announcement_recipients(user_id,created_at DESC);

ALTER TABLE public.iycon_executive_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.iycon_executive_announcement_recipients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS iycon_exec_announcement_read ON public.iycon_executive_announcements;
CREATE POLICY iycon_exec_announcement_read ON public.iycon_executive_announcements
 FOR SELECT TO authenticated USING (
  sender_id=auth.uid()
  OR EXISTS(SELECT 1 FROM public.iycon_executive_announcement_recipients r
            WHERE r.announcement_id=id AND r.user_id=auth.uid())
  OR public.has_platform_role('super_admin')
  OR public.has_platform_role('president')
 );

DROP POLICY IF EXISTS iycon_exec_announcement_recipient_read ON public.iycon_executive_announcement_recipients;
CREATE POLICY iycon_exec_announcement_recipient_read ON public.iycon_executive_announcement_recipients
 FOR SELECT TO authenticated USING (
  user_id=auth.uid()
  OR EXISTS(SELECT 1 FROM public.iycon_executive_announcements a
            WHERE a.id=announcement_id AND a.sender_id=auth.uid())
  OR public.has_platform_role('super_admin')
  OR public.has_platform_role('president')
 );

CREATE OR REPLACE FUNCTION public.iycon_send_executive_announcement(
 p_title TEXT,
 p_body TEXT,
 p_recipient_ids UUID[],
 p_audience_label TEXT DEFAULT 'Selected recipients'
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path=public,auth
AS $$
DECLARE v_id UUID; v_recipient UUID; v_count INTEGER:=0;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
 IF NOT (public.has_platform_role('super_admin') OR public.has_platform_role('president')) THEN
  RAISE EXCEPTION 'Only the President or Super Admin can issue executive announcements.';
 END IF;
 IF p_title IS NULL OR char_length(trim(p_title)) NOT BETWEEN 4 AND 160 THEN
  RAISE EXCEPTION 'Title must contain between 4 and 160 characters.';
 END IF;
 IF p_body IS NULL OR char_length(trim(p_body)) NOT BETWEEN 2 AND 5000 THEN
  RAISE EXCEPTION 'Message must contain between 2 and 5000 characters.';
 END IF;
 IF p_recipient_ids IS NULL OR cardinality(p_recipient_ids)=0 THEN
  RAISE EXCEPTION 'Select at least one recipient.';
 END IF;
 IF cardinality(p_recipient_ids)>500 THEN RAISE EXCEPTION 'Maximum 500 recipients per announcement.'; END IF;

 INSERT INTO public.iycon_executive_announcements(sender_id,title,body,audience_label,recipient_count)
 VALUES(auth.uid(),trim(p_title),trim(p_body),coalesce(nullif(trim(p_audience_label),''),'Selected recipients'),cardinality(ARRAY(SELECT DISTINCT unnest(p_recipient_ids))))
 RETURNING id INTO v_id;

 FOR v_recipient IN SELECT DISTINCT unnest(p_recipient_ids) LOOP
  IF v_recipient IS NULL THEN CONTINUE; END IF;
  INSERT INTO public.iycon_notifications(user_id,sender_id,notification_type,title,body,data)
  VALUES(v_recipient,auth.uid(),'executive_announcement',trim(p_title),trim(p_body),
         jsonb_build_object('announcement_id',v_id,'audience',coalesce(p_audience_label,'Selected recipients')))
  RETURNING id INTO v_id;
  INSERT INTO public.iycon_executive_announcement_recipients(announcement_id,user_id,notification_id)
  VALUES((SELECT id FROM public.iycon_executive_announcements
          WHERE sender_id=auth.uid() AND title=trim(p_title)
          ORDER BY created_at DESC LIMIT 1),v_recipient,v_id)
  ON CONFLICT(announcement_id,user_id) DO NOTHING;
  v_count:=v_count+1;
 END LOOP;

 RETURN (SELECT id FROM public.iycon_executive_announcements
         WHERE sender_id=auth.uid() AND title=trim(p_title)
         ORDER BY created_at DESC LIMIT 1);
END;
$$;

REVOKE ALL ON FUNCTION public.iycon_send_executive_announcement(TEXT,TEXT,UUID[],TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_send_executive_announcement(TEXT,TEXT,UUID[],TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.iycon_sync_executive_announcement_read_receipt()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public
AS $$
DECLARE v_announcement UUID;
BEGIN
 IF NEW.read_at IS NOT NULL AND (OLD.read_at IS NULL OR OLD.read_at IS DISTINCT FROM NEW.read_at) THEN
  v_announcement := NULLIF(NEW.data->>'announcement_id','')::UUID;
  IF v_announcement IS NOT NULL THEN
   UPDATE public.iycon_executive_announcement_recipients
   SET read_at=NEW.read_at
   WHERE announcement_id=v_announcement AND user_id=NEW.user_id;
  END IF;
 END IF;
 RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS iycon_exec_announcement_read_receipt ON public.iycon_notifications;
CREATE TRIGGER iycon_exec_announcement_read_receipt
AFTER UPDATE OF read_at ON public.iycon_notifications
FOR EACH ROW EXECUTE FUNCTION public.iycon_sync_executive_announcement_read_receipt();

NOTIFY pgrst,'reload schema';
COMMIT;