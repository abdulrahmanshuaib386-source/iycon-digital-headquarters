-- IYCON PHASE 5: OFFICIAL MEETING REGISTER
begin;

create table if not exists public.meeting_register_records (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null unique references public.meetings(id) on delete restrict,
  venue text,
  presiding_officer text,
  secretary_name text,
  agenda text,
  minutes text,
  proposals text,
  decisions text,
  resolutions text,
  supporting_document_url text,
  status text not null default 'draft'
    check (status in ('draft','submitted','returned','approved')),
  prepared_by uuid references auth.users(id) on delete set null,
  submitted_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.meeting_register_attendance (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.meeting_register_records(id) on delete cascade,
  meeting_id uuid not null references public.meetings(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  member_name text not null,
  attendance_status text not null default 'present'
    check (attendance_status in ('present','absent','late','excused')),
  note text,
  updated_at timestamptz not null default now(),
  unique(record_id,user_id)
);

create table if not exists public.meeting_register_audit (
  id uuid primary key default gen_random_uuid(),
  record_id uuid references public.meeting_register_records(id) on delete set null,
  meeting_id uuid references public.meetings(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists meeting_register_records_status_idx
  on public.meeting_register_records(status,updated_at desc);
create index if not exists meeting_register_attendance_meeting_idx
  on public.meeting_register_attendance(meeting_id,attendance_status);

alter table public.meeting_register_records enable row level security;
alter table public.meeting_register_attendance enable row level security;
alter table public.meeting_register_audit enable row level security;

drop policy if exists meeting_register_record_read on public.meeting_register_records;
create policy meeting_register_record_read on public.meeting_register_records
for select to authenticated using (
  status='approved'
  or prepared_by=auth.uid()
  or public.has_platform_role('super_admin')
  or public.has_platform_role('president')
  or public.has_platform_role('vice_president')
  or public.has_platform_role('general_secretary')
  or public.has_platform_role('assistant_general_secretary')
  or public.has_platform_role('auditor')
);

drop policy if exists meeting_register_record_insert on public.meeting_register_records;
create policy meeting_register_record_insert on public.meeting_register_records
for insert to authenticated with check (
  status in ('draft','returned')
  and (prepared_by=auth.uid())
  and (
    public.has_platform_role('super_admin')
    or public.has_platform_role('general_secretary')
    or public.has_platform_role('assistant_general_secretary')
  )
);

drop policy if exists meeting_register_record_update on public.meeting_register_records;
create policy meeting_register_record_update on public.meeting_register_records
for update to authenticated using (
  status in ('draft','returned')
  and prepared_by=auth.uid()
  and (
    public.has_platform_role('super_admin')
    or public.has_platform_role('general_secretary')
    or public.has_platform_role('assistant_general_secretary')
  )
) with check (
  status in ('draft','returned')
  and prepared_by=auth.uid()
);

drop policy if exists meeting_register_attendance_read on public.meeting_register_attendance;
create policy meeting_register_attendance_read on public.meeting_register_attendance
for select to authenticated using (
  exists (
    select 1 from public.meeting_register_records r
    where r.id=record_id and (
      r.status='approved' or r.prepared_by=auth.uid()
      or public.has_platform_role('super_admin')
      or public.has_platform_role('president')
      or public.has_platform_role('vice_president')
      or public.has_platform_role('general_secretary')
      or public.has_platform_role('assistant_general_secretary')
      or public.has_platform_role('auditor')
    )
  )
);

drop policy if exists meeting_register_attendance_manage on public.meeting_register_attendance;
create policy meeting_register_attendance_manage on public.meeting_register_attendance
for all to authenticated using (
  exists (
    select 1 from public.meeting_register_records r
    where r.id=record_id and r.status in ('draft','returned')
      and r.prepared_by=auth.uid()
      and (public.has_platform_role('super_admin')
        or public.has_platform_role('general_secretary')
        or public.has_platform_role('assistant_general_secretary'))
  )
) with check (
  exists (
    select 1 from public.meeting_register_records r
    where r.id=record_id and r.meeting_id=meeting_register_attendance.meeting_id
      and r.status in ('draft','returned')
      and r.prepared_by=auth.uid()
      and (public.has_platform_role('super_admin')
        or public.has_platform_role('general_secretary')
        or public.has_platform_role('assistant_general_secretary'))
  )
);

drop policy if exists meeting_register_audit_read on public.meeting_register_audit;
create policy meeting_register_audit_read on public.meeting_register_audit
for select to authenticated using (
  public.has_platform_role('super_admin')
  or public.has_platform_role('president')
  or public.has_platform_role('vice_president')
  or public.has_platform_role('auditor')
  or public.has_platform_role('general_secretary')
);

create or replace function public.iycon_meeting_register_audit_trigger()
returns trigger language plpgsql security definer set search_path=public
as $register_audit$
declare
  rid uuid;
  mid uuid;
  act text;
begin
  if tg_op='DELETE' then rid:=old.id; mid:=old.meeting_id; act:='record_deleted';
  else rid:=new.id; mid:=new.meeting_id; act:=case when tg_op='INSERT' then 'record_created' else 'record_updated' end;
  end if;
  insert into public.meeting_register_audit(record_id,meeting_id,actor_id,action,details)
  values(rid,mid,auth.uid(),act,jsonb_build_object('table',tg_table_name,'operation',tg_op));
  return coalesce(new,old);
end;
$register_audit$;

drop trigger if exists meeting_register_records_audit on public.meeting_register_records;
create trigger meeting_register_records_audit
after insert or update or delete on public.meeting_register_records
for each row execute function public.iycon_meeting_register_audit_trigger();

drop trigger if exists meeting_register_attendance_audit on public.meeting_register_attendance;
create trigger meeting_register_attendance_audit
after insert or update or delete on public.meeting_register_attendance
for each row execute function public.iycon_meeting_register_audit_trigger();

create or replace function public.iycon_submit_meeting_register(p_record_id uuid)
returns void language plpgsql security definer set search_path=public
as $submit_register$
declare r public.meeting_register_records%rowtype;
begin
  select * into r from public.meeting_register_records where id=p_record_id for update;
  if not found then raise exception 'Meeting register record not found'; end if;
  if r.prepared_by<>auth.uid() and not public.has_platform_role('super_admin') then
    raise exception 'Only the preparing secretary can submit this record';
  end if;
  if not (public.has_platform_role('super_admin') or public.has_platform_role('general_secretary') or public.has_platform_role('assistant_general_secretary')) then
    raise exception 'Secretariat permission required';
  end if;
  if r.status not in ('draft','returned') then raise exception 'Only draft or returned records can be submitted'; end if;
  if nullif(trim(r.minutes),'') is null then raise exception 'Meeting minutes are required before submission'; end if;
  update public.meeting_register_records set status='submitted',submitted_at=now(),review_note=null,updated_at=now() where id=p_record_id;
  insert into public.meeting_register_audit(record_id,meeting_id,actor_id,action)
  values(r.id,r.meeting_id,auth.uid(),'submitted_for_approval');
end;
$submit_register$;

create or replace function public.iycon_review_meeting_register(p_record_id uuid,p_decision text,p_note text default null)
returns void language plpgsql security definer set search_path=public
as $review_register$
declare r public.meeting_register_records%rowtype;
begin
  if p_decision not in ('approved','returned') then raise exception 'Decision must be approved or returned'; end if;
  if not (public.has_platform_role('super_admin') or public.has_platform_role('president') or public.has_platform_role('vice_president')) then
    raise exception 'Presidential review permission required';
  end if;
  select * into r from public.meeting_register_records where id=p_record_id for update;
  if not found then raise exception 'Meeting register record not found'; end if;
  if r.status<>'submitted' then raise exception 'Only submitted records can be reviewed'; end if;
  if p_decision='returned' and nullif(trim(p_note),'') is null then raise exception 'A reason is required when returning a record'; end if;
  update public.meeting_register_records
  set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),review_note=nullif(trim(p_note),''),updated_at=now()
  where id=p_record_id;
  insert into public.meeting_register_audit(record_id,meeting_id,actor_id,action,details)
  values(r.id,r.meeting_id,auth.uid(),case when p_decision='approved' then 'approved' else 'returned_for_correction' end,jsonb_build_object('note',p_note));
end;
$review_register$;

grant execute on function public.iycon_submit_meeting_register(uuid) to authenticated;
grant execute on function public.iycon_review_meeting_register(uuid,text,text) to authenticated;

commit;
