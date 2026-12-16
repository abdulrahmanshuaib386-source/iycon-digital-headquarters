-- IYCON Migration 022: Restrict manual platform-role management.
-- Only the Super Administrator can grant/revoke the explicitly permitted
-- non-constitutional platform roles. Executive and Super Admin roles must
-- never be granted through this generic function.

begin;

create or replace function public.iycon_assign_platform_role(
  p_email text,
  p_role_key text,
  p_role_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user uuid;
  v_role uuid;
  v_role_key text := lower(trim(coalesce(p_role_key, '')));
  v_role_name text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not public.has_platform_role('super_admin') then
    raise exception 'Super Administrator permission required';
  end if;

  -- Deliberately narrow allowlist. Never grant super_admin, the Software
  -- and Development Officer role, or constitutional executive-office roles here.
  v_role_name := case v_role_key
    when 'admin' then 'Platform Administrator'
    when 'moderator' then 'Community Moderator'
    when 'member' then 'Member'
    else null
  end;

  if v_role_name is null then
    raise exception 'This role cannot be assigned through manual platform role management';
  end if;

  if coalesce(trim(p_email), '') = '' then
    raise exception 'A valid account email is required';
  end if;

  select id into v_user
  from auth.users
  where lower(email) = lower(trim(p_email))
  limit 1;

  if v_user is null then
    raise exception 'No registered account found for that email';
  end if;

  insert into public.platform_roles(role_key, role_name, description)
  values (v_role_key, v_role_name, 'Restricted platform role assigned by IYCON Super Administrator')
  on conflict (role_key) do update
    set role_name = excluded.role_name,
        description = excluded.description
  returning id into v_role;

  if v_role is null then
    select id into v_role
    from public.platform_roles
    where role_key = v_role_key;
  end if;

  if not exists (
    select 1
    from public.user_role_assignments
    where user_id = v_user
      and role_id = v_role
      and scope_type = 'global'
      and scope_id is null
      and revoked_at is null
  ) then
    insert into public.user_role_assignments(user_id, role_id, scope_type, scope_id, assigned_by)
    values (v_user, v_role, 'global', null, auth.uid());
  end if;

  insert into public.administration_audit_events(actor_id, action, target_user_id, details)
  values (
    auth.uid(),
    'platform_role_assigned',
    v_user,
    jsonb_build_object('role_key', v_role_key, 'role_name', v_role_name)
  );

  return jsonb_build_object('success', true, 'role_key', v_role_key, 'role_name', v_role_name);
end;
$$;

create or replace function public.iycon_revoke_platform_role(
  p_email text,
  p_role_key text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user uuid;
  v_role uuid;
  v_role_key text := lower(trim(coalesce(p_role_key, '')));
  v_revoked integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not public.has_platform_role('super_admin') then
    raise exception 'Super Administrator permission required';
  end if;

  -- Keep this symmetric with the grant allowlist. Constitutional appointments
  -- and Super Admin authority are handled by their dedicated protected process.
  if v_role_key not in ('admin', 'moderator', 'member') then
    raise exception 'This role cannot be revoked through manual platform role management';
  end if;

  select id into v_user
  from auth.users
  where lower(email) = lower(trim(coalesce(p_email, '')))
  limit 1;

  if v_user is null then
    raise exception 'No registered account found for that email';
  end if;

  select id into v_role
  from public.platform_roles
  where role_key = v_role_key;

  if v_role is null then
    raise exception 'Role not found';
  end if;

  update public.user_role_assignments
  set revoked_at = now()
  where user_id = v_user
    and role_id = v_role
    and scope_type = 'global'
    and scope_id is null
    and revoked_at is null;

  get diagnostics v_revoked = row_count;

  insert into public.administration_audit_events(actor_id, action, target_user_id, details)
  values (
    auth.uid(),
    'platform_role_revoked',
    v_user,
    jsonb_build_object(
      'role_key', v_role_key,
      'revoked_assignments', v_revoked,
      'note', p_note
    )
  );

  return jsonb_build_object(
    'success', true,
    'role_key', v_role_key,
    'revoked_assignments', v_revoked
  );
end;
$$;

revoke all on function public.iycon_assign_platform_role(text, text, text) from public;
revoke all on function public.iycon_revoke_platform_role(text, text, text) from public;

grant execute on function public.iycon_assign_platform_role(text, text, text) to authenticated;
grant execute on function public.iycon_revoke_platform_role(text, text, text) to authenticated;

commit;
