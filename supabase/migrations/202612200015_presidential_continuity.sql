-- IYCON Migration 015: Presidential continuity and temporary acting access.
-- VP access is a scoped, temporary grant; it never changes constitutional office or platform roles.
BEGIN;

CREATE TABLE IF NOT EXISTS public.iycon_presidential_continuity (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  president_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  vice_president_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  last_meaningful_activity_at timestamptz,
  acting_access_started_at timestamptz,
  acting_access_ended_at timestamptz,
  acting_access_active boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.iycon_presidential_continuity_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL CHECK (event_type IN ('president_activity','acting_access_granted','acting_access_revoked','president_resumed_control','acting_office_action')),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  president_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  vice_president_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS iycon_pres_cont_audit_created_idx
  ON public.iycon_presidential_continuity_audit(created_at DESC);

ALTER TABLE public.iycon_presidential_continuity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.iycon_presidential_continuity_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS iycon_pres_cont_admin_read ON public.iycon_presidential_continuity;
CREATE POLICY iycon_pres_cont_admin_read ON public.iycon_presidential_continuity
FOR SELECT TO authenticated
USING (public.has_platform_role('super_admin') OR public.has_platform_role('president') OR public.has_platform_role('vice_president'));

DROP POLICY IF EXISTS iycon_pres_cont_audit_read ON public.iycon_presidential_continuity_audit;
CREATE POLICY iycon_pres_cont_audit_read ON public.iycon_presidential_continuity_audit
FOR SELECT TO authenticated
USING (public.has_platform_role('super_admin') OR public.has_platform_role('president') OR public.has_platform_role('vice_president'));

-- Resolve the currently confirmed constitutional officeholders.
CREATE OR REPLACE FUNCTION public.iycon_sync_presidential_continuity_officeholders()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE p uuid; v uuid;
BEGIN
  SELECT appointee_user_id INTO p
  FROM public.executive_appointment_records
  WHERE office_key='president' AND appointment_status='confirmed'
  ORDER BY decided_at DESC NULLS LAST LIMIT 1;

  SELECT appointee_user_id INTO v
  FROM public.executive_appointment_records
  WHERE office_key='vice_president' AND appointment_status='confirmed'
  ORDER BY decided_at DESC NULLS LAST LIMIT 1;

  INSERT INTO public.iycon_presidential_continuity
    (id,president_user_id,vice_president_user_id,last_meaningful_activity_at,updated_at)
  VALUES (true,p,v,now(),now())
  ON CONFLICT (id) DO UPDATE
  SET president_user_id=EXCLUDED.president_user_id,
      vice_president_user_id=EXCLUDED.vice_president_user_id,
      last_meaningful_activity_at=CASE
        WHEN public.iycon_presidential_continuity.president_user_id IS DISTINCT FROM EXCLUDED.president_user_id
        THEN now()
        ELSE public.iycon_presidential_continuity.last_meaningful_activity_at
      END,
      acting_access_active=CASE
        WHEN public.iycon_presidential_continuity.president_user_id IS DISTINCT FROM EXCLUDED.president_user_id
          OR public.iycon_presidential_continuity.vice_president_user_id IS DISTINCT FROM EXCLUDED.vice_president_user_id
        THEN false
        ELSE public.iycon_presidential_continuity.acting_access_active
      END,
      acting_access_ended_at=CASE
        WHEN public.iycon_presidential_continuity.president_user_id IS DISTINCT FROM EXCLUDED.president_user_id
          OR public.iycon_presidential_continuity.vice_president_user_id IS DISTINCT FROM EXCLUDED.vice_president_user_id
        THEN now()
        ELSE public.iycon_presidential_continuity.acting_access_ended_at
      END,
      updated_at=now();
END;
$$;

-- Meaningful activity is recorded only by the authenticated, confirmed President.
CREATE OR REPLACE FUNCTION public.iycon_president_heartbeat()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE c public.iycon_presidential_continuity%ROWTYPE;
BEGIN
  PERFORM public.iycon_sync_presidential_continuity_officeholders();
  SELECT * INTO c FROM public.iycon_presidential_continuity WHERE id=true FOR UPDATE;
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM c.president_user_id THEN
    RAISE EXCEPTION 'Only the confirmed President can record presidential activity.';
  END IF;

  UPDATE public.iycon_presidential_continuity
  SET last_meaningful_activity_at=now(),
      acting_access_active=false,
      acting_access_ended_at=CASE WHEN acting_access_active THEN now() ELSE acting_access_ended_at END,
      updated_at=now()
  WHERE id=true;

  INSERT INTO public.iycon_presidential_continuity_audit
    (event_type,actor_user_id,president_user_id,vice_president_user_id,details)
  VALUES ('president_activity',auth.uid(),c.president_user_id,c.vice_president_user_id,
    jsonb_build_object('source','authenticated_foreground_heartbeat'));

  IF c.acting_access_active AND c.vice_president_user_id IS NOT NULL THEN
    INSERT INTO public.iycon_notifications(user_id,sender_id,notification_type,title,body,data)
    VALUES (c.vice_president_user_id,auth.uid(),'executive',
      'Presidential control resumed',
      'The President is active again. Your temporary access to the President’s Office has ended.',
      jsonb_build_object('route','/executive-offices','event','acting_access_revoked'));
    INSERT INTO public.iycon_presidential_continuity_audit
      (event_type,actor_user_id,president_user_id,vice_president_user_id,details)
    VALUES ('acting_access_revoked',auth.uid(),c.president_user_id,c.vice_president_user_id,
      jsonb_build_object('reason','president_returned'));
  END IF;
  RETURN jsonb_build_object('success',true,'acting_access_active',false);
END;
$$;

-- Scheduled evaluator: run every minute. It grants access only after 12 full hours
-- without a foreground heartbeat from the confirmed President.
CREATE OR REPLACE FUNCTION public.iycon_evaluate_presidential_continuity()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE c public.iycon_presidential_continuity%ROWTYPE;
BEGIN
  PERFORM public.iycon_sync_presidential_continuity_officeholders();
  SELECT * INTO c FROM public.iycon_presidential_continuity WHERE id=true FOR UPDATE;

  IF c.president_user_id IS NULL OR c.vice_president_user_id IS NULL THEN
    RETURN jsonb_build_object('success',true,'status','no_confirmed_officeholders');
  END IF;

  IF c.acting_access_active THEN
    RETURN jsonb_build_object('success',true,'status','already_active');
  END IF;

  IF c.last_meaningful_activity_at IS NULL OR c.last_meaningful_activity_at > now() - interval '12 hours' THEN
    RETURN jsonb_build_object('success',true,'status','president_within_activity_window');
  END IF;

  UPDATE public.iycon_presidential_continuity
  SET acting_access_active=true,acting_access_started_at=now(),acting_access_ended_at=NULL,updated_at=now()
  WHERE id=true;

  INSERT INTO public.iycon_presidential_continuity_audit
    (event_type,actor_user_id,president_user_id,vice_president_user_id,details)
  VALUES ('acting_access_granted',NULL,c.president_user_id,c.vice_president_user_id,
    jsonb_build_object('reason','12_hours_without_meaningful_president_activity'));

  INSERT INTO public.iycon_notifications(user_id,sender_id,notification_type,title,body,data)
  VALUES (c.vice_president_user_id,NULL,'executive',
    'Temporary President’s Office access activated',
    'The President has had no recorded foreground activity for 12 hours. You now have temporary, scoped access to the President’s Office. This does not transfer the office of President.',
    jsonb_build_object('route','/executive-offices','event','acting_access_granted'));

  RETURN jsonb_build_object('success',true,'status','acting_access_granted');
END;
$$;

-- The President may explicitly restore control at any time.
CREATE OR REPLACE FUNCTION public.iycon_resume_presidential_control()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE c public.iycon_presidential_continuity%ROWTYPE;
BEGIN
  PERFORM public.iycon_sync_presidential_continuity_officeholders();
  SELECT * INTO c FROM public.iycon_presidential_continuity WHERE id=true FOR UPDATE;
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM c.president_user_id THEN
    RAISE EXCEPTION 'Only the confirmed President can resume Presidential Control.';
  END IF;

  UPDATE public.iycon_presidential_continuity
  SET last_meaningful_activity_at=now(),
      acting_access_active=false,
      acting_access_ended_at=CASE WHEN acting_access_active THEN now() ELSE acting_access_ended_at END,
      updated_at=now()
  WHERE id=true;

  INSERT INTO public.iycon_presidential_continuity_audit
    (event_type,actor_user_id,president_user_id,vice_president_user_id,details)
  VALUES ('president_resumed_control',auth.uid(),c.president_user_id,c.vice_president_user_id,
    jsonb_build_object('previous_acting_access_active',c.acting_access_active));

  IF c.acting_access_active AND c.vice_president_user_id IS NOT NULL THEN
    INSERT INTO public.iycon_notifications(user_id,sender_id,notification_type,title,body,data)
    VALUES (c.vice_president_user_id,auth.uid(),'executive',
      'Temporary access ended',
      'The President has resumed Presidential Control. Your temporary access to the President’s Office has been revoked.',
      jsonb_build_object('route','/executive-offices','event','acting_access_revoked'));
    INSERT INTO public.iycon_presidential_continuity_audit
      (event_type,actor_user_id,president_user_id,vice_president_user_id,details)
    VALUES ('acting_access_revoked',auth.uid(),c.president_user_id,c.vice_president_user_id,
      jsonb_build_object('reason','president_resumed_control'));
  END IF;
  RETURN jsonb_build_object('success',true,'acting_access_active',false);
END;
$$;

-- Temporary VP access is recognised only for the President's Office workspace.
CREATE OR REPLACE FUNCTION public.is_office_workspace_member(target_office uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.office_workspace_members m
    WHERE m.office_id=target_office AND m.user_id=auth.uid() AND m.is_active=true
  )
  OR EXISTS (
    SELECT 1
    FROM public.executive_offices eo
    JOIN public.iycon_presidential_continuity pc ON pc.id=true
    WHERE eo.id=target_office
      AND eo.office_key='president'
      AND pc.vice_president_user_id=auth.uid()
      AND pc.acting_access_active=true
      AND pc.acting_access_started_at IS NOT NULL
      AND pc.acting_access_started_at > now() - interval '12 hours'
  );
$$;

REVOKE ALL ON FUNCTION public.iycon_sync_presidential_continuity_officeholders() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.iycon_president_heartbeat() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.iycon_evaluate_presidential_continuity() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.iycon_resume_presidential_control() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.iycon_president_heartbeat() TO authenticated;
GRANT EXECUTE ON FUNCTION public.iycon_resume_presidential_control() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_office_workspace_member(uuid) TO authenticated;

-- Supabase projects with pg_cron installed receive an automatic one-minute evaluator.
-- If pg_cron is unavailable, the migration remains valid but the scheduled activation
-- must be configured in Supabase Cron before this feature can be considered automatic.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname='pg_cron') THEN
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname='iycon-presidential-continuity-evaluator') THEN
      PERFORM cron.schedule(
        'iycon-presidential-continuity-evaluator',
        '* * * * *',
        'SELECT public.iycon_evaluate_presidential_continuity();'
      );
    END IF;
  END IF;
EXCEPTION WHEN undefined_table OR undefined_function OR insufficient_privilege THEN
  RAISE NOTICE 'pg_cron is unavailable or not authorised. Configure a Supabase scheduled invocation of iycon_evaluate_presidential_continuity().';
END $$;

-- Permit the temporarily authorised Vice President to discover the President's
-- office directory card while (and only while) the acting grant is active.
DROP POLICY IF EXISTS iycon_vp_acting_president_office_read ON public.executive_offices;
CREATE POLICY iycon_vp_acting_president_office_read ON public.executive_offices
FOR SELECT TO authenticated
USING (
  office_key='president'
  AND EXISTS (
    SELECT 1 FROM public.iycon_presidential_continuity pc
    WHERE pc.id=true AND pc.vice_president_user_id=auth.uid()
      AND pc.acting_access_active=true
      AND pc.acting_access_started_at > now() - interval '12 hours'
  )
);

-- Record every database mutation performed in the President's workspace by
-- the acting Vice President, including the target record and operation.
CREATE OR REPLACE FUNCTION public.iycon_audit_acting_president_office_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $
DECLARE
  v_office_id uuid;
  v_target_id uuid;
  v_president uuid;
  v_vice_president uuid;
  v_operation text := lower(TG_OP);
BEGIN
  v_office_id := CASE WHEN TG_OP='DELETE' THEN OLD.office_id ELSE NEW.office_id END;
  v_target_id := CASE WHEN TG_OP='DELETE' THEN OLD.id ELSE NEW.id END;

  SELECT president_user_id,vice_president_user_id
    INTO v_president,v_vice_president
  FROM public.iycon_presidential_continuity
  WHERE id=true AND acting_access_active=true
    AND vice_president_user_id=auth.uid();

  IF v_vice_president IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.executive_offices
    WHERE id=v_office_id AND office_key='president'
  ) THEN
    INSERT INTO public.iycon_presidential_continuity_audit
      (event_type,actor_user_id,president_user_id,vice_president_user_id,details)
    VALUES ('acting_office_action',auth.uid(),v_president,v_vice_president,
      jsonb_build_object('operation',v_operation,'table',TG_TABLE_NAME,'record_id',v_target_id,'office_id',v_office_id));

    INSERT INTO public.office_activity_logs
      (office_id,actor_id,activity_type,description,target_type,target_id,metadata)
    VALUES (v_office_id,auth.uid(),'acting_access_'||v_operation,
      'Vice President performed '||v_operation||' under temporary Presidential Office access.',
      TG_TABLE_NAME,v_target_id,
      jsonb_build_object('acting_access',true,'president_user_id',v_president));
  END IF;

  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$;

DROP TRIGGER IF EXISTS iycon_audit_acting_president_responsibilities ON public.office_responsibilities;
CREATE TRIGGER iycon_audit_acting_president_responsibilities
AFTER INSERT OR UPDATE OR DELETE ON public.office_responsibilities
FOR EACH ROW EXECUTE FUNCTION public.iycon_audit_acting_president_office_change();

DROP TRIGGER IF EXISTS iycon_audit_acting_president_tasks ON public.office_tasks;
CREATE TRIGGER iycon_audit_acting_president_tasks
AFTER INSERT OR UPDATE OR DELETE ON public.office_tasks
FOR EACH ROW EXECUTE FUNCTION public.iycon_audit_acting_president_office_change();

DROP TRIGGER IF EXISTS iycon_audit_acting_president_correspondence ON public.office_correspondence;
CREATE TRIGGER iycon_audit_acting_president_correspondence
AFTER INSERT OR UPDATE OR DELETE ON public.office_correspondence
FOR EACH ROW EXECUTE FUNCTION public.iycon_audit_acting_president_office_change();

DROP TRIGGER IF EXISTS iycon_audit_acting_president_documents ON public.office_documents;
CREATE TRIGGER iycon_audit_acting_president_documents
AFTER INSERT OR UPDATE OR DELETE ON public.office_documents
FOR EACH ROW EXECUTE FUNCTION public.iycon_audit_acting_president_office_change();

DROP TRIGGER IF EXISTS iycon_audit_acting_president_meetings ON public.office_meetings;
CREATE TRIGGER iycon_audit_acting_president_meetings
AFTER INSERT OR UPDATE OR DELETE ON public.office_meetings
FOR EACH ROW EXECUTE FUNCTION public.iycon_audit_acting_president_office_change();

GRANT EXECUTE ON FUNCTION public.iycon_audit_acting_president_office_change() TO authenticated;


-- Securely allow the temporary VP to work with documents inside the President's
-- office folder only. The first folder segment is the office UUID.
DROP POLICY IF EXISTS iycon_vp_acting_president_documents ON storage.objects;
CREATE POLICY iycon_vp_acting_president_documents ON storage.objects
FOR ALL TO authenticated
USING (
  bucket_id='iycon-office-documents'
  AND split_part(name,'/',1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
COMMIT;

  AND EXISTS (
    SELECT 1
    FROM public.executive_offices eo
    JOIN public.iycon_presidential_continuity pc ON pc.id=true
    WHERE eo.office_key='president'
      AND eo.id::text=split_part(name,'/',1)
      AND pc.vice_president_user_id=auth.uid()
      AND pc.acting_access_active=true
      AND pc.acting_access_started_at > now() - interval '12 hours'
  )
)
WITH CHECK (
  bucket_id='iycon-office-documents'
  AND split_part(name,'/',1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
COMMIT;

  AND EXISTS (
    SELECT 1
    FROM public.executive_offices eo
    JOIN public.iycon_presidential_continuity pc ON pc.id=true
    WHERE eo.office_key='president'
      AND eo.id::text=split_part(name,'/',1)
      AND pc.vice_president_user_id=auth.uid()
      AND pc.acting_access_active=true
      AND pc.acting_access_started_at > now() - interval '12 hours'
  )
);

NOTIFY pgrst,'reload schema';
COMMIT;
