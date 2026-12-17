-- IYCON MIGRATION 031: RESTRICTED OFFICE RECORD UPDATE HARDENING
-- Fixes an access-control gap: office members may collaborate on ordinary
-- correspondence/documents, but only the office head or Super Admin may
-- modify records marked restricted.
begin;

-- Correspondence: ordinary office members can update only non-restricted items.
drop policy if exists office_correspondence_update on public.office_correspondence;
create policy office_correspondence_update
on public.office_correspondence
for update to authenticated
using (
  public.has_platform_role('super_admin')
  or public.is_office_workspace_head(office_id)
  or (
    public.is_office_workspace_member(office_id)
    and confidentiality = 'office'
  )
)
with check (
  public.has_platform_role('super_admin')
  or public.is_office_workspace_head(office_id)
  or (
    public.is_office_workspace_member(office_id)
    and confidentiality = 'office'
  )
);

-- Documents: ordinary office members can update only office-visible files.
drop policy if exists office_documents_update on public.office_documents;
create policy office_documents_update
on public.office_documents
for update to authenticated
using (
  public.has_platform_role('super_admin')
  or public.is_office_workspace_head(office_id)
  or (
    public.is_office_workspace_member(office_id)
    and visibility = 'office'
  )
)
with check (
  public.has_platform_role('super_admin')
  or public.is_office_workspace_head(office_id)
  or (
    public.is_office_workspace_member(office_id)
    and visibility = 'office'
  )
);

notify pgrst, 'reload schema';
commit;
