-- IYCON: allow the President and Super Administrator to review membership records.
-- Existing self-access remains unchanged; this grants read-only access only.

begin;

drop policy if exists iycon_profiles_read_membership_admins on public.profiles;
create policy iycon_profiles_read_membership_admins
on public.profiles
for select
to authenticated
using (
  id = auth.uid()
  or coalesce(public.has_platform_role('super_admin'), false)
  or coalesce(public.has_platform_role('president'), false)
);

drop policy if exists iycon_membership_cards_read_membership_admins on public.iycon_membership_cards;
create policy iycon_membership_cards_read_membership_admins
on public.iycon_membership_cards
for select
to authenticated
using (
  user_id = auth.uid()
  or coalesce(public.has_platform_role('super_admin'), false)
  or coalesce(public.has_platform_role('president'), false)
);

commit;
