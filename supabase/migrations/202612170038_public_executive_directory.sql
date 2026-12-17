-- IYCON MIGRATION 038
-- Safe member-facing executive directory: current and former confirmed officeholders.
-- Does not expose appointee email addresses, decision notes, or administrator IDs.

BEGIN;

-- The original appointment table (Migration 017) did not include these
-- optional display/reference fields. Add them safely before using them below.
ALTER TABLE public.executive_appointment_records
  ADD COLUMN IF NOT EXISTS tenure_label text,
  ADD COLUMN IF NOT EXISTS appointment_reference text;

CREATE OR REPLACE FUNCTION public.iycon_public_executive_roster()
RETURNS TABLE (
  appointment_id uuid,
  office_key text,
  office_title text,
  appointee_name text,
  avatar_url text,
  tenure_label text,
  starts_at timestamptz,
  ends_at timestamptz,
  appointment_status text,
  service_period text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT
    a.id,
    a.office_key,
    a.office_title,
    COALESCE(
      NULLIF(BTRIM(a.appointee_name), ''),
      NULLIF(BTRIM(p.display_name), ''),
      NULLIF(BTRIM(p.full_name), ''),
      'IYCON Executive'
    ) AS appointee_name,
    NULLIF(BTRIM(p.avatar_url), '') AS avatar_url,
    a.tenure_label,
    a.starts_at,
    a.ends_at,
    a.appointment_status,
    CASE
      WHEN a.appointment_status = 'confirmed'
        AND (a.starts_at IS NULL OR a.starts_at <= now())
        AND (a.ends_at IS NULL OR a.ends_at::date >= CURRENT_DATE)
        THEN 'current'
      ELSE 'past'
    END AS service_period
  FROM public.executive_appointment_records a
  LEFT JOIN public.profiles p ON p.id = a.appointee_user_id
  WHERE auth.uid() IS NOT NULL
    AND a.appointment_status IN ('confirmed', 'completed', 'revoked', 'suspended')
  ORDER BY
    CASE
      WHEN a.appointment_status = 'confirmed'
        AND (a.starts_at IS NULL OR a.starts_at <= now())
        AND (a.ends_at IS NULL OR a.ends_at::date >= CURRENT_DATE)
        THEN 0 ELSE 1
    END,
    COALESCE(a.starts_at, a.created_at) DESC,
    a.office_title ASC;
$$;

REVOKE ALL ON FUNCTION public.iycon_public_executive_roster() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_public_executive_roster() TO authenticated;


-- Appointment proposals must resolve a registered account to its auth user ID.
-- The Super Administrator remains the only person who can create proposals.
CREATE OR REPLACE FUNCTION public.iycon_create_appointment_with_tenure(
  p_email text,
  p_office_key text,
  p_office_title text,
  p_name text DEFAULT NULL,
  p_note text DEFAULT NULL,
  p_tenure_label text DEFAULT NULL,
  p_starts_at date DEFAULT NULL,
  p_ends_at date DEFAULT NULL,
  p_reference text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user uuid;
  v_id uuid;
BEGIN
  IF NOT public.has_platform_role('super_admin') THEN
    RAISE EXCEPTION 'Super Administrator permission required';
  END IF;

  SELECT id INTO v_user
  FROM auth.users
  WHERE lower(email) = lower(trim(p_email))
  LIMIT 1;

  IF v_user IS NULL THEN
    RAISE EXCEPTION 'No registered IYCON account found for that email';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.executive_appointment_records
    WHERE office_key = lower(trim(p_office_key))
      AND appointment_status = 'confirmed'
  ) THEN
    RAISE EXCEPTION 'This office already has a confirmed officeholder. End or transfer that appointment first.';
  END IF;

  INSERT INTO public.executive_appointment_records (
    office_key, office_title, appointee_user_id, appointee_email,
    appointee_name, appointment_status, decision_note, appointed_by,
    tenure_label, starts_at, ends_at, appointment_reference
  )
  VALUES (
    lower(trim(p_office_key)), trim(p_office_title), v_user,
    lower(trim(p_email)), NULLIF(trim(p_name), ''), 'pending',
    p_note, auth.uid(), NULLIF(trim(p_tenure_label), ''),
    p_starts_at, p_ends_at, NULLIF(trim(p_reference), '')
  )
  RETURNING id INTO v_id;

  INSERT INTO public.administration_audit_events(actor_id, action, target_user_id, details)
  VALUES (
    auth.uid(), 'appointment_created', v_user,
    jsonb_build_object('appointment_id', v_id, 'office_key', p_office_key, 'status', 'pending')
  );

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.iycon_create_appointment_with_tenure(text,text,text,text,text,text,date,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_create_appointment_with_tenure(text,text,text,text,text,text,date,date,text) TO authenticated;


NOTIFY pgrst, 'reload schema';
COMMIT;
