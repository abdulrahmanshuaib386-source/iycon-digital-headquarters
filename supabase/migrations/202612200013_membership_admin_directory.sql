BEGIN;

CREATE OR REPLACE FUNCTION public.iycon_admin_list_members()
RETURNS TABLE (
 user_id uuid,
 email text,
 full_name text,
 membership_status text,
 avatar_url text,
 created_at timestamptz,
 membership_number text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public,auth
AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT (
  COALESCE(public.has_platform_role('super_admin'),false)
  OR COALESCE(public.has_platform_role('president'),false)
 ) THEN
  RAISE EXCEPTION 'Only the IYCON President or Super Administrator can view the member register.';
 END IF;

 RETURN QUERY
 SELECT u.id,
        u.email::text,
        COALESCE(NULLIF(trim(p.full_name),''),NULLIF(trim(p.display_name),''),u.email)::text,
        COALESCE(p.membership_status,'pending')::text,
        p.avatar_url::text,
        u.created_at,
        c.membership_number::text
 FROM auth.users u
 LEFT JOIN public.profiles p ON p.id=u.id
 LEFT JOIN public.iycon_membership_cards c ON c.user_id=u.id
 ORDER BY u.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.iycon_admin_list_members() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_admin_list_members() TO authenticated;

NOTIFY pgrst,'reload schema';
COMMIT;
