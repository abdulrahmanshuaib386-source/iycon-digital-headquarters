-- IYCON Migration 019: Operational records for the Software & Development Office
begin;

create table if not exists public.software_office_records (
  id uuid primary key default gen_random_uuid(),
  record_type text not null check (record_type in (
    'engineering','infrastructure','security','support','change'
  )),
  title text not null,
  description text not null default '',
  status text not null default 'open'
    check (status in ('open','in_progress','resolved','closed')),
  priority text not null default 'normal'
    check (priority in ('low','normal','high','critical')),
  reference_url text,
  due_date date,
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists software_office_records_type_status_idx
  on public.software_office_records(record_type,status,updated_at desc);
create index if not exists software_office_records_created_idx
  on public.software_office_records(created_at desc);

alter table public.software_office_records enable row level security;
grant select,insert,update,delete on public.software_office_records to authenticated;

drop policy if exists software_office_records_read on public.software_office_records;
create policy software_office_records_read on public.software_office_records
for select to authenticated
using (
  public.has_platform_role('software_development_officer')
  or public.has_platform_role('super_admin')
);

drop policy if exists software_office_records_insert on public.software_office_records;
create policy software_office_records_insert on public.software_office_records
for insert to authenticated
with check (
  created_by = auth.uid()
  and (
    public.has_platform_role('software_development_officer')
    or public.has_platform_role('super_admin')
  )
);

drop policy if exists software_office_records_update on public.software_office_records;
create policy software_office_records_update on public.software_office_records
for update to authenticated
using (
  public.has_platform_role('software_development_officer')
  or public.has_platform_role('super_admin')
)
with check (
  updated_by = auth.uid()
  and (
    public.has_platform_role('software_development_officer')
    or public.has_platform_role('super_admin')
  )
);

drop policy if exists software_office_records_delete on public.software_office_records;
create policy software_office_records_delete on public.software_office_records
for delete to authenticated
using (
  public.has_platform_role('software_development_officer')
  or public.has_platform_role('super_admin')
);

create or replace function public.set_software_office_record_updated_at()
returns trigger language plpgsql set search_path=public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists software_office_records_updated_at on public.software_office_records;
create trigger software_office_records_updated_at
before update on public.software_office_records
for each row execute function public.set_software_office_record_updated_at();

commit;
