-- IYCON MIGRATION 007: APPOINTMENT MANAGEMENT & TENURE HISTORY
ALTER TABLE public.executive_appointment_records
  ADD COLUMN IF NOT EXISTS tenure_label TEXT,
  ADD COLUMN IF NOT EXISTS appointment_reference TEXT,
  ADD COLUMN IF NOT EXISTS termination_reason TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS executive_appointment_reference_unique
ON public.executive_appointment_records(appointment_reference)
WHERE appointment_reference IS NOT NULL;

CREATE INDEX IF NOT EXISTS executive_appointments_status_date_idx
ON public.executive_appointment_records(appointment_status, starts_at DESC);

CREATE TABLE IF NOT EXISTS public.executive_appointment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID NOT NULL,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  previous_appointee_user_id UUID,
  new_appointee_user_id UUID,
  event_details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS executive_appointment_history_appointment_idx
ON public.executive_appointment_history(appointment_id, created_at DESC);
CREATE INDEX IF NOT EXISTS executive_appointment_history_created_idx
ON public.executive_appointment_history(created_at DESC);

ALTER TABLE public.executive_appointment_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Super admins read appointment history"
ON public.executive_appointment_history;
CREATE POLICY "Super admins read appointment history"
ON public.executive_appointment_history FOR SELECT TO authenticated
USING (public.has_platform_role('super_admin'));

CREATE OR REPLACE FUNCTION public.capture_executive_appointment_history()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_actor UUID; v_event TEXT;
BEGIN
  v_actor := auth.uid();
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.executive_appointment_history
      (appointment_id,actor_id,event_type,new_status,new_appointee_user_id,event_details)
    VALUES
      (NEW.id,COALESCE(v_actor,NEW.appointed_by),'appointment_recorded',
       NEW.appointment_status,NEW.appointee_user_id,
       jsonb_build_object('office_key',NEW.office_key,'office_title',NEW.office_title,
       'appointee_name',NEW.appointee_name,'appointee_email',NEW.appointee_email,
       'starts_at',NEW.starts_at,'ends_at',NEW.ends_at,
       'appointment_reference',NEW.appointment_reference));
    RETURN NEW;
  END IF;

  IF OLD.appointment_status IS DISTINCT FROM NEW.appointment_status THEN
    v_event := CASE
      WHEN NEW.appointment_status='confirmed' THEN 'appointment_confirmed'
      WHEN NEW.appointment_status IN ('rejected','declined') THEN 'appointment_declined'
      WHEN NEW.appointment_status IN ('completed','ended') THEN 'tenure_completed'
      WHEN NEW.appointment_status IN ('withdrawn','cancelled') THEN 'appointment_withdrawn'
      ELSE 'appointment_status_changed' END;
    INSERT INTO public.executive_appointment_history
      (appointment_id,actor_id,event_type,previous_status,new_status,
       previous_appointee_user_id,new_appointee_user_id,event_details)
    VALUES
      (NEW.id,v_actor,v_event,OLD.appointment_status,NEW.appointment_status,
       OLD.appointee_user_id,NEW.appointee_user_id,
       jsonb_build_object('office_key',NEW.office_key,'office_title',NEW.office_title,
       'appointee_name',NEW.appointee_name,'appointee_email',NEW.appointee_email,
       'decision_note',NEW.decision_note,'starts_at',NEW.starts_at,'ends_at',NEW.ends_at));
  END IF;

  IF OLD.appointee_user_id IS DISTINCT FROM NEW.appointee_user_id
     OR OLD.appointee_name IS DISTINCT FROM NEW.appointee_name
     OR OLD.appointee_email IS DISTINCT FROM NEW.appointee_email
     OR OLD.starts_at IS DISTINCT FROM NEW.starts_at
     OR OLD.ends_at IS DISTINCT FROM NEW.ends_at THEN
    INSERT INTO public.executive_appointment_history
      (appointment_id,actor_id,event_type,previous_status,new_status,
       previous_appointee_user_id,new_appointee_user_id,event_details)
    VALUES
      (NEW.id,v_actor,'appointment_details_changed',OLD.appointment_status,
       NEW.appointment_status,OLD.appointee_user_id,NEW.appointee_user_id,
       jsonb_build_object('previous_name',OLD.appointee_name,'new_name',NEW.appointee_name,
       'previous_email',OLD.appointee_email,'new_email',NEW.appointee_email,
       'previous_starts_at',OLD.starts_at,'new_starts_at',NEW.starts_at,
       'previous_ends_at',OLD.ends_at,'new_ends_at',NEW.ends_at));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS executive_appointment_history_capture
ON public.executive_appointment_records;
CREATE TRIGGER executive_appointment_history_capture
AFTER INSERT OR UPDATE ON public.executive_appointment_records
FOR EACH ROW EXECUTE FUNCTION public.capture_executive_appointment_history();

-- Existing appointments are preserved. History begins after migration activation.
