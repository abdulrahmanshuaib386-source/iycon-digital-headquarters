-- IYCON MIGRATION 038
-- Safe member-facing executive directory: current and former confirmed officeholders.
-- Does not expose appointee email addresses, decision notes, or administrator IDs.

BEGIN;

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
        AND (a.ends_at IS NULL OR a.ends_at::date >= CURRENT_DATE)
        THEN 0 ELSE 1
    END,
    COALESCE(a.starts_at, a.created_at) DESC,
    a.office_title ASC;
$$;

REVOKE ALL ON FUNCTION public.iycon_public_executive_roster() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_public_executive_roster() TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
