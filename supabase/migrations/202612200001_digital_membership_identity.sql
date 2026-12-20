-- IYCON Digital Membership Identity
-- Unique membership IDs are issued automatically when a profile becomes an approved/active member.
begin;

create sequence if not exists public.iycon_membership_number_seq start 1;

create table if not exists public.iycon_membership_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  membership_number text not null unique,
  status text not null default 'active' check (status in ('active','suspended','expired','revoked')),
  issued_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists iycon_membership_cards_number_idx
  on public.iycon_membership_cards(membership_number);

alter table public.iycon_membership_cards enable row level security;

drop policy if exists iycon_membership_card_read_self on public.iycon_membership_cards;
create policy iycon_membership_card_read_self
on public.iycon_membership_cards for select to authenticated
using (user_id = auth.uid() or public.has_platform_role('super_admin'));

revoke all on public.iycon_membership_cards from anon, authenticated;
grant select on public.iycon_membership_cards to authenticated;

create or replace function public.iycon_sync_membership_card()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_number text;
begin
  v_status := lower(trim(coalesce(new.membership_status, '')));
  if v_status in ('active','approved','verified','member') then
    if not exists (select 1 from public.iycon_membership_cards where user_id = new.id) then
      v_number := 'IYCON-' || to_char(now(), 'YYYY') || '-' ||
        lpad(nextval('public.iycon_membership_number_seq')::text, 6, '0');
      insert into public.iycon_membership_cards(user_id, membership_number, status)
      values(new.id, v_number, 'active')
      on conflict (user_id) do nothing;
    else
      update public.iycon_membership_cards
      set status = 'active', updated_at = now()
      where user_id = new.id;
    end if;
  elsif v_status in ('suspended','rejected','revoked','expired') then
    update public.iycon_membership_cards
    set status = case when v_status = 'rejected' then 'revoked' else v_status end,
        updated_at = now()
    where user_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists iycon_profiles_sync_membership_card on public.profiles;
create trigger iycon_profiles_sync_membership_card
after insert or update of membership_status on public.profiles
for each row execute function public.iycon_sync_membership_card();

-- Backfill members whose membership was already approved before this migration.
do $$
declare r record; v_number text;
begin
  for r in
    select id, lower(trim(coalesce(membership_status,''))) as member_status
    from public.profiles
    where lower(trim(coalesce(membership_status,''))) in ('active','approved','verified','member')
    order by created_at nulls first, id
  loop
    if not exists (select 1 from public.iycon_membership_cards where user_id = r.id) then
      v_number := 'IYCON-' || to_char(now(), 'YYYY') || '-' ||
        lpad(nextval('public.iycon_membership_number_seq')::text, 6, '0');
      insert into public.iycon_membership_cards(user_id, membership_number, status)
      values(r.id, v_number, 'active')
      on conflict (user_id) do nothing;
    end if;
  end loop;
end $$;

-- Public verification returns only the minimum details needed to authenticate a card.
create or replace function public.iycon_verify_membership(p_membership_number text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_result jsonb;
begin
  select jsonb_build_object(
    'valid', (c.status = 'active' and lower(coalesce(p.membership_status,'')) in ('active','approved','verified','member')),
    'membership_number', c.membership_number,
    'status', case
      when c.status <> 'active' then c.status
      when lower(coalesce(p.membership_status,'')) in ('active','approved','verified','member') then 'active'
      else 'inactive'
    end,
    'full_name', coalesce(nullif(trim(p.full_name),''), p.display_name, 'IYCON Member'),
    'avatar_url', p.avatar_url,
    'issued_at', c.issued_at,
    'organisation', 'Iwo Youth Community of Nigeria'
  ) into v_result
  from public.iycon_membership_cards c
  join public.profiles p on p.id = c.user_id
  where upper(trim(c.membership_number)) = upper(trim(p_membership_number));

  return coalesce(v_result, jsonb_build_object(
    'valid', false,
    'status', 'not_found',
    'message', 'No membership record matches this number.'
  ));
end;
$$;

revoke all on function public.iycon_verify_membership(text) from public;
grant execute on function public.iycon_verify_membership(text) to anon, authenticated;

commit;
