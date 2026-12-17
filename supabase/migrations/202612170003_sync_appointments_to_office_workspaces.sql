-- IYCON Migration: automatically connect approved office appointments to workspace access.
-- Super Admin still makes every appointment decision. Pending appointments grant no access.
begin;

create or replace function public.iycon_sync_office_membership_from_appointment()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_old_office_id uuid;
  v_new_office_id uuid;
begin
  if tg_op = 'UPDATE'
     and old.appointment_status = 'confirmed'
     and (
       new.appointment_status <> 'confirmed'
       or old.office_key <> new.office_key
       or old.appointee_user_id <> new.appointee_user_id
     ) then
    select id into v_old_office_id
    from public.executive_offices
    where office_key = old.office_key;

    if v_old_office_id is not null then
      update public.office_workspace_members
      set is_active = false
      where office_id = v_old_office_id
        and user_id = old.appointee_user_id;
    end if;
  end if;

  if new.appointment_status = 'confirmed' then
    select id into v_new_office_id
    from public.executive_offices
    where office_key = new.office_key
      and is_active = true;

    if v_new_office_id is null then
      raise exception 'No active IYCON office directory entry exists for office key: %', new.office_key;
    end if;

    insert into public.office_workspace_members
      (office_id,user_id,access_level,is_active,granted_by)
    values
      (v_new_office_id,new.appointee_user_id,'office_head',true,new.decided_by)
    on conflict (office_id,user_id)
    do update set
      access_level = 'office_head',
      is_active = true,
      granted_by = excluded.granted_by;
  end if;

  return new;
end;
$$;

revoke all on function public.iycon_sync_office_membership_from_appointment() from public;

drop trigger if exists iycon_appointment_workspace_access_sync
on public.executive_appointment_records;

create trigger iycon_appointment_workspace_access_sync
after insert or update of appointment_status, office_key, appointee_user_id
on public.executive_appointment_records
for each row
execute function public.iycon_sync_office_membership_from_appointment();

commit;
