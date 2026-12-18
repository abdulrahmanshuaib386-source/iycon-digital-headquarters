-- IYCON: Require tenure dates when confirming an appointment.
-- Existing decision RPC remains the authority for role assignment and audit logging.
BEGIN;

CREATE OR REPLACE FUNCTION public.iycon_decide_appointment_with_tenure(
  p_appointment_id uuid,
  p_decision text,
  p_note text DEFAULT NULL,
  p_tenure_label text DEFAULT NULL,
  p_starts_at date DEFAULT NULL,
  p_ends_at date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_row public.executive_appointment_records%ROWTYPE;
  v_label text;
  v_result jsonb;
BEGIN
  IF p_decision <> 'confirmed' THEN
    RAISE EXCEPTION 'This action is only for confirming appointments';
  END IF;

  IF p_starts_at IS NULL OR p_ends_at IS NULL THEN
    RAISE EXCEPTION 'Choose both the tenure begin date and end date before confirming';
  END IF;

  IF p_ends_at < p_starts_at THEN
    RAISE EXCEPTION 'Tenure end date cannot be earlier than the begin date';
  END IF;

  SELECT * INTO v_row
  FROM public.executive_appointment_records
  WHERE id = p_appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Appointment not found';
  END IF;

  IF v_row.appointment_status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending appointments can be confirmed';
  END IF;

  v_label := NULLIF(BTRIM(p_tenure_label), '');
  IF v_label IS NULL THEN
    v_label := EXTRACT(YEAR FROM p_starts_at)::int::text || '–' ||
               EXTRACT(YEAR FROM p_ends_at)::int::text;
  END IF;

  UPDATE public.executive_appointment_records
  SET tenure_label = v_label,
      starts_at = p_starts_at::timestamptz,
      ends_at = (p_ends_at + TIME '23:59:59')::timestamptz,
      updated_at = now()
  WHERE id = p_appointment_id;

  -- Existing RPC checks Super Admin/President authority, assigns the office role,
  -- and records the decision. Any error rolls back the tenure update too.
  v_result := public.iycon_decide_appointment(
    p_appointment_id,
    'confirmed',
    p_note
  );

  RETURN v_result || jsonb_build_object(
    'tenure_label', v_label,
    'starts_at', p_starts_at,
    'ends_at', p_ends_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.iycon_decide_appointment_with_tenure(uuid,text,text,text,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_decide_appointment_with_tenure(uuid,text,text,text,date,date) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
