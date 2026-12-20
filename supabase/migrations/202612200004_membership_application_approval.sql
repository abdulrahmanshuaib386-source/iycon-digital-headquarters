-- IYCON Membership Card Application and Approval Workflow
begin;

create table if not exists public.iycon_membership_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  application_status text not null default 'pending'
    check (application_status in ('pending','approved','rejected')),
  applicant_note text,
  admin_note text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create unique index if not exists iycon_one_pending_membership_application
on public.iycon_membership_applications(user_id)
where application_status = 'pending';

alter table public.iycon_membership_applications enable row level security;

drop policy if exists iycon_membership_application_read on public.iycon_membership_applications;
create policy iycon_membership_application_read
on public.iycon_membership_applications for select to authenticated
using (
  user_id = auth.uid()
  or public.has_platform_role('super_admin')
  or public.has_platform_role('president')
);

revoke all on public.iycon_membership_applications from anon, public;
grant select on public.iycon_membership_applications to authenticated;

create or replace function public.iycon_submit_membership_application(p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_application public.iycon_membership_applications%rowtype;
begin
  if v_user is null then raise exception 'Please sign in to apply.'; end if;
  select * into v_profile from public.profiles where id = v_user;
  if not found then raise exception 'Complete your member profile before applying.'; end if;
  if nullif(trim(coalesce(v_profile.full_name, v_profile.display_name, '')), '') is null then
    raise exception 'Add your full name to your profile before applying.';
  end if;
  if nullif(trim(coalesce(v_profile.avatar_url, '')), '') is null then
    raise exception 'Upload your profile photograph before applying. It will appear on your membership card.';
  end if;
  if lower(trim(coalesce(v_profile.membership_status,''))) in ('active','approved','verified','member') then
    raise exception 'Your membership is already approved.';
  end if;

  select * into v_application from public.iycon_membership_applications
  where user_id = v_user and application_status = 'pending'
  order by submitted_at desc limit 1;
  if found then
    update public.iycon_membership_applications
      set applicant_note = nullif(trim(coalesce(p_note,'')),''), updated_at = now()
      where id = v_application.id returning * into v_application;
  else
    insert into public.iycon_membership_applications(user_id, applicant_note)
    values(v_user, nullif(trim(coalesce(p_note,'')),'')) returning * into v_application;
  end if;
  update public.profiles set membership_status = 'pending' where id = v_user;
  return jsonb_build_object('success',true,'application_id',v_application.id,'status',v_application.application_status);
end;
$$;

create or replace function public.iycon_decide_membership_application(
  p_application_id uuid,
  p_decision text,
  p_admin_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_app public.iycon_membership_applications%rowtype;
  v_number text;
begin
  if v_user is null or not (
    coalesce(public.has_platform_role('super_admin'),false)
    or coalesce(public.has_platform_role('president'),false)
  ) then
    raise exception 'Only the IYCON President or Super Administrator can decide membership applications.';
  end if;
  if p_decision not in ('approved','rejected') then raise exception 'Decision must be approved or rejected.'; end if;
  select * into v_app from public.iycon_membership_applications where id = p_application_id for update;
  if not found then raise exception 'Membership application not found.'; end if;
  if v_app.application_status <> 'pending' then raise exception 'This application has already been reviewed.'; end if;

  update public.iycon_membership_applications
  set application_status = p_decision,
      admin_note = nullif(trim(coalesce(p_admin_note,'')),''),
      reviewed_at = now(), reviewed_by = v_user, updated_at = now()
  where id = p_application_id;

  if p_decision = 'approved' then
    update public.profiles set membership_status = 'active' where id = v_app.user_id;
    select membership_number into v_number from public.iycon_membership_cards where user_id = v_app.user_id;
  else
    update public.profiles set membership_status = 'rejected' where id = v_app.user_id;
  end if;

  return jsonb_build_object('success',true,'decision',p_decision,'membership_number',v_number);
end;
$$;

revoke all on function public.iycon_submit_membership_application(text) from public;
revoke all on function public.iycon_decide_membership_application(uuid,text,text) from public;
grant execute on function public.iycon_submit_membership_application(text) to authenticated;
grant execute on function public.iycon_decide_membership_application(uuid,text,text) to authenticated;

commit;
