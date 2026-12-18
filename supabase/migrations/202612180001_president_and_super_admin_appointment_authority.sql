-- IYCON: allow only the President and Super Administrator to create and decide appointments.
-- The President must already hold the global 'president' platform role.
BEGIN;

CREATE OR REPLACE FUNCTION public.iycon_can_manage_appointments()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT auth.uid() IS NOT NULL
     AND (
       public.has_platform_role('super_admin')
       OR public.has_platform_role('president')
     );
$$;

REVOKE ALL ON FUNCTION public.iycon_can_manage_appointments() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_can_manage_appointments() TO authenticated;

-- Preserve the existing appointment logic, tenure handling, role assignment,
-- workspace synchronisation and audit logging; change only the authority check.
DO $$
DECLARE
  v_signature regprocedure;
  v_definition text;
  v_updated text;
  v_functions regprocedure[] := ARRAY[
    'public.iycon_create_appointment(text,text,text,text,text)'::regprocedure,
    'public.iycon_create_appointment_with_tenure(text,text,text,text,text,text,date,date,text)'::regprocedure,
    'public.iycon_decide_appointment(uuid,text,text)'::regprocedure
  ];
BEGIN
  FOREACH v_signature IN ARRAY v_functions LOOP
    SELECT pg_get_functiondef(v_signature) INTO v_definition;

    v_updated := regexp_replace(
      v_definition,
      'public[.]has_platform_role\(''super_admin''\)',
      'public.iycon_can_manage_appointments()',
      'gi'
    );

    IF v_updated = v_definition THEN
      RAISE EXCEPTION
        'Could not update appointment permission check in function %',
        v_signature;
    END IF;

    EXECUTE v_updated;
  END LOOP;
END;
$$;

-- Both authorised officers must be able to load the appointment register.
DROP POLICY IF EXISTS executive_appointments_admin_read
ON public.executive_appointment_records;

CREATE POLICY executive_appointments_admin_read
ON public.executive_appointment_records
FOR SELECT
TO authenticated
USING (
  public.iycon_can_manage_appointments()
  OR appointee_user_id = auth.uid()
);

-- Allow the President and Super Administrator to inspect the appointment audit trail.
DROP POLICY IF EXISTS administration_audit_admin_read
ON public.administration_audit_events;

CREATE POLICY administration_audit_admin_read
ON public.administration_audit_events
FOR SELECT
TO authenticated
USING (public.iycon_can_manage_appointments());

NOTIFY pgrst, 'reload schema';
COMMIT;
