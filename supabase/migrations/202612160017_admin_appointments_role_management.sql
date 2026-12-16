-- IYCON Migration 017: Admin-managed appointments and platform role assignment
-- The first Super Administrator is bootstrapped only for the verified account email below.
begin;

create table if not exists public.executive_appointment_records (
  id uuid primary key default gen_random_uuid(),
  office_key text not null,
  office_title text not null,
  appointee_user_id uuid not null references auth.users(id) on delete restrict,
  appointee_email text not null,
  appointee_name text,
  appointment_status text not null default 'pending'
    check (appointment_status in ('pending','confirmed','rejected','suspended','revoked','completed')),
  decision_note text,
  appointed_by uuid references auth.users(id) on delete set null,
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists executive_appointment_records_office_idx
  on public.executive_appointment_records(office_key,appointment_status);
create index if not exists executive_appointment_records_user_idx
  on public.executive_appointment_records(appointee_user_id,created_at desc);
create unique index if not exists executive_appointment_one_active_holder_idx
  on public.executive_appointment_records(office_key)
  where appointment_status = 'confirmed';

create table if not exists public.administration_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_user_id uuid references auth.users(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.executive_appointment_records enable row level security;
alter table public.administration_audit_events enable row level security;

drop policy if exists executive_appointments_admin_read on public.executive_appointment_records;
create policy executive_appointments_admin_read on public.executive_appointment_records
for select to authenticated using (public.has_platform_role('super_admin') or appointee_user_id = auth.uid());

drop policy if exists administration_audit_admin_read on public.administration_audit_events;
create policy administration_audit_admin_read on public.administration_audit_events
for select to authenticated using (public.has_platform_role('super_admin'));

-- Bootstrap: this exact account is the initial Super Administrator.
-- This does not grant admin access to any other email.
create or replace function public.iycon_bootstrap_initial_admin()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare v_user uuid; v_role uuid;
begin
  if lower(coalesce(auth.jwt()->>'email','')) <> 'abdulrahmanshuaib386@gmail.com' then
    raise exception 'This account is not authorised for initial administrator setup';
  end if;
  v_user := auth.uid();
  if v_user is null then raise exception 'Authentication required'; end if;
  insert into public.platform_roles(role_key,role_name,description)
  values ('super_admin','Super Administrator','Institution-wide administration and appointment authority')
  on conflict (role_key) do update set role_name=excluded.role_name
  returning id into v_role;
  if v_role is null then select id into v_role from public.platform_roles where role_key='super_admin'; end if;
  if not exists (
    select 1 from public.user_role_assignments
    where user_id=v_user and role_id=v_role and scope_type='global' and scope_id is null and revoked_at is null
  ) then
    insert into public.user_role_assignments(user_id,role_id,scope_type,scope_id,assigned_by)
    values (v_user,v_role,'global',null,v_user);
  end if;
  insert into public.administration_audit_events(actor_id,action,target_user_id,details)
  values(v_user,'initial_super_admin_bootstrap',v_user,jsonb_build_object('email','abdulrahmanshuaib386@gmail.com'));
  return jsonb_build_object('success',true,'role','super_admin');
end;
$$;
revoke all on function public.iycon_bootstrap_initial_admin() from public;
grant execute on function public.iycon_bootstrap_initial_admin() to authenticated;

-- Super Admin appoints a registered account by email. A pending record does not grant access.
create or replace function public.iycon_create_appointment(
  p_email text, p_office_key text, p_office_title text, p_name text default null, p_note text default null
) returns uuid
language plpgsql security definer set search_path=public,auth
as $$
declare v_user uuid; v_id uuid;
begin
  if not public.has_platform_role('super_admin') then raise exception 'Super Administrator permission required'; end if;
  select id into v_user from auth.users where lower(email)=lower(trim(p_email)) limit 1;
  if v_user is null then raise exception 'No registered account found for that email'; end if;
  if exists(select 1 from public.executive_appointment_records where office_key=p_office_key and appointment_status='confirmed') then
    raise exception 'This office already has a confirmed officeholder. Transfer or revoke the existing appointment first.';
  end if;
  insert into public.executive_appointment_records(office_key,office_title,appointee_user_id,appointee_email,appointee_name,appointment_status,decision_note,appointed_by)
  values(lower(trim(p_office_key)),trim(p_office_title),v_user,lower(trim(p_email)),nullif(trim(p_name),''),'pending',p_note,auth.uid())
  returning id into v_id;
  insert into public.administration_audit_events(actor_id,action,target_user_id,details)
  values(auth.uid(),'appointment_created',v_user,jsonb_build_object('appointment_id',v_id,'office_key',p_office_key,'status','pending'));
  return v_id;
end;
$$;

create or replace function public.iycon_decide_appointment(
  p_appointment_id uuid, p_decision text, p_note text default null
) returns jsonb
language plpgsql security definer set search_path=public,auth
as $$
declare a public.executive_appointment_records%rowtype; v_role uuid; v_role_key text;
begin
  if not public.has_platform_role('super_admin') then raise exception 'Super Administrator permission required'; end if;
  if p_decision not in ('confirmed','rejected','suspended','revoked') then raise exception 'Invalid appointment decision'; end if;
  select * into a from public.executive_appointment_records where id=p_appointment_id for update;
  if not found then raise exception 'Appointment not found'; end if;
  if p_decision='confirmed' and exists(select 1 from public.executive_appointment_records where office_key=a.office_key and appointment_status='confirmed' and id<>a.id) then
    raise exception 'Another person already holds this office';
  end if;
  update public.executive_appointment_records
  set appointment_status=p_decision,decision_note=coalesce(p_note,decision_note),decided_by=auth.uid(),decided_at=now(),updated_at=now()
  where id=a.id;
  -- Confirmed appointments receive the matching global role only where a role key is defined.
  v_role_key := case a.office_key
    when 'software_development_officer' then 'software_development_officer'
    when 'president' then 'president'
    when 'vice_president' then 'vice_president'
    when 'general_secretary' then 'general_secretary'
    when 'assistant_general_secretary' then 'assistant_general_secretary'
    when 'financial_secretary' then 'financial_secretary'
    when 'treasurer' then 'treasurer'
    when 'public_relations_officer' then 'public_relations_officer'
    when 'director_media_publicity' then 'director_media_publicity'
    when 'director_welfare' then 'director_welfare'
    when 'director_organisation' then 'director_organisation'
    when 'director_culture_heritage' then 'director_culture_heritage'
    when 'director_projects_development' then 'director_projects_development'
    when 'director_ict_digital_operations' then 'director_ict_digital_operations'
    when 'auditor' then 'auditor'
    else null end;
  if v_role_key is not null then
    if p_decision='confirmed' then
      insert into public.platform_roles(role_key,role_name,description)
      values(v_role_key,a.office_title,'IYCON executive office appointment')
      on conflict(role_key) do update set role_name=excluded.role_name
      returning id into v_role;
      if v_role is null then select id into v_role from public.platform_roles where role_key=v_role_key; end if;
      if not exists (
        select 1 from public.user_role_assignments
        where user_id=a.appointee_user_id and role_id=v_role and scope_type='global' and scope_id is null and revoked_at is null
      ) then
        insert into public.user_role_assignments(user_id,role_id,scope_type,scope_id,assigned_by)
        values(a.appointee_user_id,v_role,'global',null,auth.uid());
      end if;
    else
      update public.user_role_assignments ura set revoked_at=now()
      from public.platform_roles pr
      where ura.role_id=pr.id and ura.user_id=a.appointee_user_id and pr.role_key=v_role_key and ura.revoked_at is null;
    end if;
  end if;
  insert into public.administration_audit_events(actor_id,action,target_user_id,details)
  values(auth.uid(),'appointment_'||p_decision,a.appointee_user_id,jsonb_build_object('appointment_id',a.id,'office_key',a.office_key,'note',p_note));
  return jsonb_build_object('success',true,'status',p_decision);
end;
$$;

create or replace function public.iycon_assign_platform_role(p_email text,p_role_key text,p_role_name text)
returns jsonb language plpgsql security definer set search_path=public,auth
as $$
declare v_user uuid; v_role uuid;
begin
  if not public.has_platform_role('super_admin') then raise exception 'Super Administrator permission required'; end if;
  select id into v_user from auth.users where lower(email)=lower(trim(p_email)) limit 1;
  if v_user is null then raise exception 'No registered account found for that email'; end if;
  insert into public.platform_roles(role_key,role_name,description)
  values(lower(trim(p_role_key)),trim(p_role_name),'Assigned by IYCON Super Administrator')
  on conflict(role_key) do update set role_name=excluded.role_name
  returning id into v_role;
  if v_role is null then select id into v_role from public.platform_roles where role_key=lower(trim(p_role_key)); end if;
  if not exists (
    select 1 from public.user_role_assignments
    where user_id=v_user and role_id=v_role and scope_type='global' and scope_id is null and revoked_at is null
  ) then
    insert into public.user_role_assignments(user_id,role_id,scope_type,scope_id,assigned_by)
    values(v_user,v_role,'global',null,auth.uid());
  end if;
  insert into public.administration_audit_events(actor_id,action,target_user_id,details)
  values(auth.uid(),'platform_role_assigned',v_user,jsonb_build_object('role_key',p_role_key));
  return jsonb_build_object('success',true,'role_key',p_role_key);
end;
$$;

revoke all on function public.iycon_create_appointment(text,text,text,text,text) from public;
revoke all on function public.iycon_decide_appointment(uuid,text,text) from public;
revoke all on function public.iycon_assign_platform_role(text,text,text) from public;
grant execute on function public.iycon_create_appointment(text,text,text,text,text) to authenticated;
grant execute on function public.iycon_decide_appointment(uuid,text,text) to authenticated;
grant execute on function public.iycon_assign_platform_role(text,text,text) to authenticated;

commit;
