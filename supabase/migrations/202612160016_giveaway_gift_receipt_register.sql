-- IYCON Migration 016: Giveaway and Gift Receipt Register
-- Requires the identity foundation (profiles, platform_roles, user_role_assignments,
-- and public.has_platform_role(text)). Run after the meeting foundation and Migration 015.
begin;

-- Explicit operational roles. Assignments must be made by an authorised administrator.
insert into public.platform_roles(role_key, role_name, description) values
  ('treasurer', 'Treasurer', 'Authorised custodian for approved financial and gift-distribution records'),
  ('financial_secretary', 'Financial Secretary', 'Maintains contribution and financial submission records')
on conflict (role_key) do nothing;

create or replace function public.can_manage_giveaway_register()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.has_platform_role('super_admin')
    or public.has_platform_role('treasurer')
    or public.has_platform_role('financial_secretary');
$$;

revoke all on function public.can_manage_giveaway_register() from public;
grant execute on function public.can_manage_giveaway_register() to authenticated;

create table if not exists public.giveaway_distributions (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid references auth.users(id) on delete set null,
  recipient_name text not null check (length(trim(recipient_name)) between 2 and 160),
  recipient_phone text,
  recipient_category text not null default 'member'
    check (recipient_category in ('member','guest')),
  gift_type text not null check (gift_type in ('cash','airtime')),
  cash_amount numeric(14,2),
  airtime_value numeric(14,2),
  airtime_network text,
  distribution_date date not null default current_date,
  reference_number text,
  purpose text,
  receipt_status text not null default 'pending'
    check (receipt_status in ('pending','received','disputed')),
  recipient_acknowledgement text,
  recorded_by uuid not null references auth.users(id) on delete restrict,
  recorded_at timestamptz not null default now(),
  last_updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  check (
    (gift_type = 'cash' and cash_amount is not null and cash_amount > 0
      and airtime_value is null and airtime_network is null)
    or
    (gift_type = 'airtime' and airtime_value is not null and airtime_value > 0
      and cash_amount is null and airtime_network is not null
      and length(trim(airtime_network)) between 2 and 40)
  ),
  check (recipient_category <> 'member' or recipient_user_id is not null)
);

create index if not exists giveaway_distributions_date_idx
  on public.giveaway_distributions(distribution_date desc);
create index if not exists giveaway_distributions_recipient_idx
  on public.giveaway_distributions(recipient_user_id, distribution_date desc);
create index if not exists giveaway_distributions_status_idx
  on public.giveaway_distributions(receipt_status, distribution_date desc);

create table if not exists public.giveaway_distribution_audit (
  id uuid primary key default gen_random_uuid(),
  distribution_id uuid not null references public.giveaway_distributions(id) on delete restrict,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('created','updated','receipt_confirmed','receipt_disputed')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists giveaway_distribution_audit_record_idx
  on public.giveaway_distribution_audit(distribution_id, created_at desc);

alter table public.giveaway_distributions enable row level security;
alter table public.giveaway_distribution_audit enable row level security;

drop policy if exists giveaway_register_authorised_read on public.giveaway_distributions;
create policy giveaway_register_authorised_read
on public.giveaway_distributions for select to authenticated
using (
  public.can_manage_giveaway_register()
  or recipient_user_id = auth.uid()
);

drop policy if exists giveaway_register_authorised_insert on public.giveaway_distributions;
create policy giveaway_register_authorised_insert
on public.giveaway_distributions for insert to authenticated
with check (
  public.can_manage_giveaway_register()
  and recorded_by = auth.uid()
  and receipt_status = 'pending'
  and recipient_acknowledgement is null
  and last_updated_by is null
);

drop policy if exists giveaway_register_authorised_update on public.giveaway_distributions;
create policy giveaway_register_authorised_update
on public.giveaway_distributions for update to authenticated
using (public.can_manage_giveaway_register())
with check (
  public.can_manage_giveaway_register()
  and last_updated_by = auth.uid()
);

drop policy if exists giveaway_register_audit_read on public.giveaway_distribution_audit;
create policy giveaway_register_audit_read
on public.giveaway_distribution_audit for select to authenticated
using (public.can_manage_giveaway_register());

-- Audit rows can only be written by the database trigger below.
revoke insert, update, delete on public.giveaway_distribution_audit from anon, authenticated;

create or replace function public.audit_giveaway_distribution_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_action text;
  v_details jsonb;
begin
  if tg_op = 'INSERT' then
    v_action := 'created';
    v_details := jsonb_build_object(
      'gift_type', new.gift_type,
      'recipient_category', new.recipient_category,
      'receipt_status', new.receipt_status
    );
    insert into public.giveaway_distribution_audit(distribution_id, actor_id, action, details)
    values (new.id, auth.uid(), v_action, v_details);
    return new;
  end if;

  if old.receipt_status is distinct from new.receipt_status then
    v_action := case new.receipt_status
      when 'received' then 'receipt_confirmed'
      when 'disputed' then 'receipt_disputed'
      else 'updated'
    end;
  else
    v_action := 'updated';
  end if;

  v_details := jsonb_build_object(
    'changed_fields', (
      select coalesce(jsonb_agg(key), '[]'::jsonb)
      from jsonb_each(to_jsonb(new)) n
      where to_jsonb(old)->key is distinct from n.value
        and key not in ('updated_at','last_updated_by')
    ),
    'receipt_status', new.receipt_status
  );

  insert into public.giveaway_distribution_audit(distribution_id, actor_id, action, details)
  values (new.id, auth.uid(), v_action, v_details);
  return new;
end;
$$;

drop trigger if exists giveaway_distribution_audit_trigger on public.giveaway_distributions;
create trigger giveaway_distribution_audit_trigger
after insert or update on public.giveaway_distributions
for each row execute function public.audit_giveaway_distribution_change();

-- A linked member can acknowledge or dispute receipt only for their own record.
create or replace function public.acknowledge_giveaway_receipt(
  target_distribution uuid,
  received boolean,
  acknowledgement text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.giveaway_distributions
  set receipt_status = case when received then 'received' else 'disputed' end,
      recipient_acknowledgement = nullif(trim(coalesce(acknowledgement,'')), ''),
      updated_at = now(),
      last_updated_by = auth.uid()
  where id = target_distribution
    and recipient_user_id = auth.uid()
    and receipt_status = 'pending';

  if not found then
    raise exception 'No pending gift receipt record was found for this account';
  end if;
end;
$$;

revoke all on function public.acknowledge_giveaway_receipt(uuid, boolean, text) from public;
grant execute on function public.acknowledge_giveaway_receipt(uuid, boolean, text) to authenticated;

commit;
