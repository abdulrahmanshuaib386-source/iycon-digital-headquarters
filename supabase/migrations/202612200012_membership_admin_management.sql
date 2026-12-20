BEGIN;
CREATE TABLE IF NOT EXISTS public.iycon_membership_admin_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 target_user_id uuid,
 target_email text,
 target_name text,
 action text NOT NULL CHECK (action IN ('suspended','revoked','permanently_deleted')),
 reason text,
 details jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS iycon_membership_admin_audit_created_idx ON public.iycon_membership_admin_audit(created_at DESC);
CREATE INDEX IF NOT EXISTS iycon_membership_admin_audit_target_idx ON public.iycon_membership_admin_audit(target_user_id,created_at DESC);
ALTER TABLE public.iycon_membership_admin_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.iycon_membership_admin_audit FROM anon,public,authenticated;
GRANT SELECT ON public.iycon_membership_admin_audit TO authenticated;
DROP POLICY IF EXISTS iycon_membership_admin_audit_read_admins ON public.iycon_membership_admin_audit;
CREATE POLICY iycon_membership_admin_audit_read_admins ON public.iycon_membership_admin_audit
 FOR SELECT TO authenticated USING (
 COALESCE(public.has_platform_role('super_admin'),false)
 OR COALESCE(public.has_platform_role('president'),false)
);

CREATE OR REPLACE FUNCTION public.iycon_admin_manage_member(p_target_user_id uuid,p_action text,p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,auth AS $$
DECLARE
 v_actor uuid := auth.uid();
 v_email text;
 v_name text;
 v_protected boolean;
BEGIN
 IF v_actor IS NULL OR NOT (COALESCE(public.has_platform_role('super_admin'),false) OR COALESCE(public.has_platform_role('president'),false)) THEN
  RAISE EXCEPTION 'Only the IYCON President or Super Administrator can manage members.';
 END IF;
 IF p_target_user_id IS NULL THEN RAISE EXCEPTION 'A member account is required.'; END IF;
 IF p_target_user_id=v_actor THEN RAISE EXCEPTION 'You cannot manage your own account through this action.'; END IF;
 IF p_action NOT IN ('suspend','revoke') THEN RAISE EXCEPTION 'Action must be suspend or revoke.'; END IF;
 SELECT u.email,COALESCE(NULLIF(p.full_name,''),NULLIF(p.display_name,''),u.email)
 INTO v_email,v_name FROM auth.users u LEFT JOIN public.profiles p ON p.id=u.id WHERE u.id=p_target_user_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Member account was not found.'; END IF;
 SELECT EXISTS(
  SELECT 1 FROM public.user_role_assignments ura
  JOIN public.platform_roles pr ON pr.id=ura.role_id
  WHERE ura.user_id=p_target_user_id AND ura.scope_type='global'
  AND ura.revoked_at IS NULL AND pr.role_key IN ('super_admin','president')
 ) INTO v_protected;
 IF v_protected THEN RAISE EXCEPTION 'Protected executive accounts cannot be suspended or revoked here.'; END IF;
 UPDATE public.profiles SET membership_status=CASE WHEN p_action='suspend' THEN 'suspended' ELSE 'rejected' END,updated_at=now()
 WHERE id=p_target_user_id;
 INSERT INTO public.iycon_membership_admin_audit(actor_user_id,target_user_id,target_email,target_name,action,reason,details)
 VALUES(v_actor,p_target_user_id,v_email,v_name,CASE WHEN p_action='suspend' THEN 'suspended' ELSE 'revoked' END,
 NULLIF(trim(COALESCE(p_reason,'')),''),jsonb_build_object('method','membership_status_update'));
 RETURN jsonb_build_object('success',true,'action',p_action,'member_id',p_target_user_id,'member_name',v_name);
END;
$$;

CREATE OR REPLACE FUNCTION public.iycon_admin_permanently_delete_member(p_target_user_id uuid,p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,auth AS $$
DECLARE
 v_actor uuid := auth.uid();
 v_email text;
 v_name text;
 v_protected boolean;
BEGIN
 IF v_actor IS NULL OR NOT (COALESCE(public.has_platform_role('super_admin'),false) OR COALESCE(public.has_platform_role('president'),false)) THEN
  RAISE EXCEPTION 'Only the IYCON President or Super Administrator can permanently delete member accounts.';
 END IF;
 IF p_target_user_id IS NULL THEN RAISE EXCEPTION 'A member account is required.'; END IF;
 IF p_target_user_id=v_actor THEN RAISE EXCEPTION 'You cannot permanently delete your own account.'; END IF;
 SELECT u.email,COALESCE(NULLIF(p.full_name,''),NULLIF(p.display_name,''),u.email)
 INTO v_email,v_name FROM auth.users u LEFT JOIN public.profiles p ON p.id=u.id WHERE u.id=p_target_user_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Member account was not found.'; END IF;
 SELECT EXISTS(
  SELECT 1 FROM public.user_role_assignments ura
  JOIN public.platform_roles pr ON pr.id=ura.role_id
  WHERE ura.user_id=p_target_user_id AND ura.scope_type='global'
  AND ura.revoked_at IS NULL AND pr.role_key IN ('super_admin','president')
 ) INTO v_protected;
 IF v_protected THEN RAISE EXCEPTION 'Protected President and Super Administrator accounts cannot be permanently deleted through this function.'; END IF;
 INSERT INTO public.iycon_membership_admin_audit(actor_user_id,target_user_id,target_email,target_name,action,reason,details)
 VALUES(v_actor,p_target_user_id,v_email,v_name,'permanently_deleted',NULLIF(trim(COALESCE(p_reason,'')),''),
 jsonb_build_object('method','auth.users_delete','warning','Account and dependent records are permanently removed by database foreign-key rules.'));
 DELETE FROM auth.users WHERE id=p_target_user_id;
 RETURN jsonb_build_object('success',true,'action','permanently_deleted','member_id',p_target_user_id,'member_name',v_name);
END;
$$;
REVOKE ALL ON FUNCTION public.iycon_admin_manage_member(uuid,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.iycon_admin_permanently_delete_member(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_admin_manage_member(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.iycon_admin_permanently_delete_member(uuid,text) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;