-- IYCON: organisation-wide executive office access for President and Super Administrator.
-- Apply after the executive office operations and hardening migrations.
begin;

create or replace function public.iycon_can_manage_executive_offices()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.has_platform_role('super_admin'), false)
      or coalesce(public.has_platform_role('president'), false);
$$;

revoke all on function public.iycon_can_manage_executive_offices() from public;
grant execute on function public.iycon_can_manage_executive_offices() to authenticated;

-- The directory includes vacant offices; this policy does not grant appointments.
drop policy if exists iycon_executive_oversight_read_directory on public.executive_offices;
create policy iycon_executive_oversight_read_directory
on public.executive_offices
for select to authenticated
using (is_active = true and public.iycon_can_manage_executive_offices());

-- Additive elevated access. Existing office-member policies remain in place.
do $policies$
declare
  t text;
begin
  foreach t in array array[
    'office_workspace_members',
    'office_responsibilities',
    'office_tasks',
    'office_correspondence',
    'office_documents',
    'office_activity_logs',
    'office_notifications',
    'office_meetings',
    'office_reports',
    'office_report_history',
    'executive_appointment_records',
    'executive_appointment_history'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists iycon_executive_oversight_all on public.%I', t);
      execute format(
        'create policy iycon_executive_oversight_all on public.%I for all to authenticated using (public.iycon_can_manage_executive_offices()) with check (public.iycon_can_manage_executive_offices())',
        t
      );
    end if;
  end loop;
end
$policies$;

-- Allow President and Super Administrator to open files stored in the
-- executive-office document bucket, including restricted office folders.
drop policy if exists iycon_executive_oversight_storage_all on storage.objects;
create policy iycon_executive_oversight_storage_all
on storage.objects
for all to authenticated
using (
  bucket_id = 'iycon-office-documents'
  and public.iycon_can_manage_executive_offices()
)
with check (
  bucket_id = 'iycon-office-documents'
  and public.iycon_can_manage_executive_offices()
);

commit;

notify pgrst, 'reload schema';
