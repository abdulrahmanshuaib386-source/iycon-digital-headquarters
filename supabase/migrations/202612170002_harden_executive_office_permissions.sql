-- IYCON Migration: tighten executive office data access.
-- Apply after 202612160007_executive_office_operations.sql.
begin;

create or replace function public.is_office_workspace_head(target_office uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.office_workspace_members m
    where m.office_id = target_office
      and m.user_id = auth.uid()
      and m.is_active = true
      and m.access_level = 'office_head'
  );
$$;

revoke all on function public.is_office_workspace_head(uuid) from public;
grant execute on function public.is_office_workspace_head(uuid) to authenticated;

-- Office responsibilities are governed by the office head or Super Admin.
drop policy if exists office_responsibilities_update on public.office_responsibilities;
create policy office_responsibilities_update
on public.office_responsibilities
for update to authenticated
using (
  public.is_office_workspace_head(office_id)
  or public.has_platform_role('super_admin')
)
with check (
  public.is_office_workspace_head(office_id)
  or public.has_platform_role('super_admin')
);

-- Restricted correspondence can only be changed by the office head or Super Admin.
drop policy if exists office_correspondence_insert on public.office_correspondence;
create policy office_correspondence_insert
on public.office_correspondence
for insert to authenticated
with check (
  created_by = auth.uid()
  and (
    public.has_platform_role('super_admin')
    or (
      public.is_office_workspace_member(office_id)
      and (
        confidentiality = 'office'
        or public.is_office_workspace_head(office_id)
      )
    )
  )
);

drop policy if exists office_correspondence_update on public.office_correspondence;
create policy office_correspondence_update
on public.office_correspondence
for update to authenticated
using (
  public.has_platform_role('super_admin')
  or (
    public.is_office_workspace_member(office_id)
    and confidentiality = 'office'
  )
  or public.is_office_workspace_head(office_id)
)
with check (
  public.has_platform_role('super_admin')
  or (
    public.is_office_workspace_member(office_id)
    and confidentiality = 'office'
  )
  or public.is_office_workspace_head(office_id)
);

-- Restricted documents can only be uploaded or changed by the office head or Super Admin.
drop policy if exists office_documents_insert on public.office_documents;
create policy office_documents_insert
on public.office_documents
for insert to authenticated
with check (
  uploaded_by = auth.uid()
  and (
    public.has_platform_role('super_admin')
    or (
      public.is_office_workspace_member(office_id)
      and (
        visibility = 'office'
        or public.is_office_workspace_head(office_id)
      )
    )
  )
);

drop policy if exists office_documents_update on public.office_documents;
create policy office_documents_update
on public.office_documents
for update to authenticated
using (
  public.has_platform_role('super_admin')
  or (
    public.is_office_workspace_member(office_id)
    and visibility = 'office'
  )
  or public.is_office_workspace_head(office_id)
)
with check (
  public.has_platform_role('super_admin')
  or (
    public.is_office_workspace_member(office_id)
    and visibility = 'office'
  )
  or public.is_office_workspace_head(office_id)
);

-- A task can only be assigned to an active member of the same office.
drop policy if exists office_tasks_insert on public.office_tasks;
create policy office_tasks_insert
on public.office_tasks
for insert to authenticated
with check (
  created_by = auth.uid()
  and (
    public.is_office_workspace_member(office_id)
    or public.has_platform_role('super_admin')
  )
  and (
    assigned_to is null
    or exists (
      select 1 from public.office_workspace_members m
      where m.office_id = office_tasks.office_id
        and m.user_id = office_tasks.assigned_to
        and m.is_active = true
    )
  )
);

drop policy if exists office_tasks_update on public.office_tasks;
create policy office_tasks_update
on public.office_tasks
for update to authenticated
using (
  public.is_office_workspace_member(office_id)
  or public.has_platform_role('super_admin')
)
with check (
  (
    public.is_office_workspace_member(office_id)
    or public.has_platform_role('super_admin')
  )
  and (
    assigned_to is null
    or exists (
      select 1 from public.office_workspace_members m
      where m.office_id = office_tasks.office_id
        and m.user_id = office_tasks.assigned_to
        and m.is_active = true
    )
  )
);

commit;
