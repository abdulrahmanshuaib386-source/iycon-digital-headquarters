-- IYCON Migration 014: Protect every active constitutional executive account
-- from membership suspension, revocation, or permanent deletion.
BEGIN;

CREATE OR REPLACE FUNCTION public.iycon_is_protected_executive_account(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    EXISTS (
      SELECT 1
      FROM public.user_role_assignments ura
      JOIN public.platform_roles pr ON pr.id = ura.role_id
      WHERE ura.user_id = p_user_id
        AND ura.revoked_at IS NULL
        AND pr.role_key IN (
          'super_admin',
          'president',
          'vice_president',
          'general_secretary',
          'assistant_general_secretary',
          'financial_secretary',
          'treasurer',
          'public_relations_officer',
          'director_media_publicity',
          'director_welfare',
          'director_organisation',
          'director_culture_heritage',
          'director_projects_development',
          'software_development_officer',
          'director_ict_digital_operations',
          'auditor'
        )
    )
    OR EXISTS (
      SELECT 1
      FROM public.executive_appointment_records ear
      WHERE ear.appointee_user_id = p_user_id
        AND ear.appointment_status = 'confirmed'
        AND ear.office_key IN (
          'president',
          'vice_president',
          'general_secretary',
          'assistant_general_secretary',
          'financial_secretary',
          'treasurer',
          'public_relations_officer',
          'director_media_publicity',
          'director_welfare',
          'director_organisation',
          'director_culture_heritage',
          'director_projects_development',
          'software_development_officer',
          'director_ict_digital_operations',
          'auditor'
        )
    );
$$;

REVOKE ALL ON FUNCTION public.iycon_is_protected_executive_account(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.iycon_admin_manage_member(
  p_target_user_id uuid,
  p_action text,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_email text;
  v_name text;
BEGIN
  IF v_actor IS NULL OR NOT (
    COALESCE(public.has_platform_role('super_admin'), false)
    OR COALESCE(public.has_platform_role('president'), false)
  ) THEN
    RAISE EXCEPTION 'Only the IYCON President or Super Administrator can manage members.';
  END IF;

  IF p_target_user_id IS NULL THEN
    RAISE EXCEPTION 'A member account is required.';
  END IF;

  IF p_target_user_id = v_actor THEN
    RAISE EXCEPTION 'You cannot manage your own account through this action.';
  END IF;

  IF p_action NOT IN ('suspend', 'revoke') THEN
    RAISE EXCEPTION 'Action must be suspend or revoke.';
  END IF;

  SELECT u.email,
         COALESCE(NULLIF(p.full_name, ''), NULLIF(p.display_name, ''), u.email)
    INTO v_email, v_name
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE u.id = p_target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member account was not found.';
  END IF;

  IF COALESCE(public.iycon_is_protected_executive_account(p_target_user_id), false) THEN
    RAISE EXCEPTION 'Active executive and Super Administrator accounts are protected. Use the formal appointment or role-management process.';
  END IF;

  UPDATE public.profiles
  SET membership_status = CASE WHEN p_action = 'suspend' THEN 'suspended' ELSE 'rejected' END,
      updated_at = now()
  WHERE id = p_target_user_id;

  INSERT INTO public.iycon_membership_admin_audit(
    actor_user_id, target_user_id, target_email, target_name, action, reason, details
  )
  VALUES (
    v_actor,
    p_target_user_id,
    v_email,
    v_name,
    CASE WHEN p_action = 'suspend' THEN 'suspended' ELSE 'revoked' END,
    NULLIF(trim(COALESCE(p_reason, '')), ''),
    jsonb_build_object('method', 'membership_status_update')
  );

  RETURN jsonb_build_object(
    'success', true,
    'action', p_action,
    'member_id', p_target_user_id,
    'member_name', v_name
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.iycon_admin_permanently_delete_member(
  p_target_user_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_email text;
  v_name text;
BEGIN
  IF v_actor IS NULL OR NOT (
    COALESCE(public.has_platform_role('super_admin'), false)
    OR COALESCE(public.has_platform_role('president'), false)
  ) THEN
    RAISE EXCEPTION 'Only the IYCON President or Super Administrator can permanently delete member accounts.';
  END IF;

  IF p_target_user_id IS NULL THEN
    RAISE EXCEPTION 'A member account is required.';
  END IF;

  IF p_target_user_id = v_actor THEN
    RAISE EXCEPTION 'You cannot permanently delete your own account.';
  END IF;

  SELECT u.email,
         COALESCE(NULLIF(p.full_name, ''), NULLIF(p.display_name, ''), u.email)
    INTO v_email, v_name
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE u.id = p_target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member account was not found.';
  END IF;

  IF COALESCE(public.iycon_is_protected_executive_account(p_target_user_id), false) THEN
    RAISE EXCEPTION 'Active executive and Super Administrator accounts cannot be permanently deleted through membership administration.';
  END IF;

  INSERT INTO public.iycon_membership_admin_audit(
    actor_user_id, target_user_id, target_email, target_name, action, reason, details
  )
  VALUES (
    v_actor,
    p_target_user_id,
    v_email,
    v_name,
    'permanently_deleted',
    NULLIF(trim(COALESCE(p_reason, '')), ''),
    jsonb_build_object(
      'method', 'auth.users_delete',
      'warning', 'Account and dependent records are permanently removed by database foreign-key rules.'
    )
  );

  DELETE FROM auth.users WHERE id = p_target_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'action', 'permanently_deleted',
    'member_id', p_target_user_id,
    'member_name', v_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.iycon_admin_manage_member(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.iycon_admin_permanently_delete_member(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_admin_manage_member(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.iycon_admin_permanently_delete_member(uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
