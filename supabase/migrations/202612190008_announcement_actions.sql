-- IYCON official announcement management actions
BEGIN;
DROP POLICY IF EXISTS iycon_announcements_delete_admin ON public.iycon_announcements;
CREATE POLICY iycon_announcements_delete_admin
ON public.iycon_announcements FOR DELETE TO authenticated
USING (public.has_platform_role('super_admin'));
GRANT DELETE ON public.iycon_announcements TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
