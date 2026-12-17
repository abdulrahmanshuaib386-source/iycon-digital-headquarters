-- IYCON Migration 025: Event/project payment registers and Treasurer-Auditor controls
-- Additive migration: preserves the existing Finance Centre and payment submissions.
begin;

create table if not exists public.iycon_finance_campaigns (
 id uuid primary key default gen_random_uuid(),
 campaign_type text not null check (campaign_type in ('event','project','programme','levy','other')),
 title text not null,
 description text,
 amount_due numeric(14,2) not null check (amount_due >= 0),
 currency text not null default 'NGN',
 payment_deadline date,
 status text not null default 'draft' check (status in ('draft','published','closed','cancelled')),
 published_to_members boolean not null default false,
 created_by uuid references auth.users(id) on delete set null,
 updated_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists iycon_finance_campaigns_status_idx
 on public.iycon_finance_campaigns(status,published_to_members,payment_deadline);

create table if not exists public.iycon_finance_obligations (
 id uuid primary key default gen_random_uuid(),
 campaign_id uuid not null references public.iycon_finance_campaigns(id) on delete cascade,
 member_id uuid not null references auth.users(id) on delete cascade,
 amount_due numeric(14,2) not null check(amount_due >= 0),
 due_date date,
 note text,
 status_override text check(status_override in ('waived','cancelled')),
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 unique(campaign_id,member_id)
);
create index if not exists iycon_finance_obligations_member_idx
 on public.iycon_finance_obligations(member_id,campaign_id);

alter table public.iycon_payment_submissions
 add column if not exists campaign_id uuid references public.iycon_finance_campaigns(id) on delete set null,
 add column if not exists obligation_id uuid references public.iycon_finance_obligations(id) on delete set null;
create index if not exists iycon_payment_submissions_campaign_idx
 on public.iycon_payment_submissions(campaign_id,status,submitted_at desc);

-- A permanent review trail records every payment submission and verification decision.
create table if not exists public.iycon_finance_audit_log (
 id uuid primary key default gen_random_uuid(),
 payment_submission_id uuid references public.iycon_payment_submissions(id) on delete set null,
 campaign_id uuid references public.iycon_finance_campaigns(id) on delete set null,
 actor_id uuid references auth.users(id) on delete set null,
 action text not null,
 old_status text,
 new_status text,
 amount numeric(14,2),
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index if not exists iycon_finance_audit_log_created_idx
 on public.iycon_finance_audit_log(created_at desc);
create index if not exists iycon_finance_audit_log_campaign_idx
 on public.iycon_finance_audit_log(campaign_id,created_at desc);

alter table public.iycon_finance_campaigns enable row level security;
alter table public.iycon_finance_obligations enable row level security;
alter table public.iycon_finance_audit_log enable row level security;

drop policy if exists iycon_finance_campaign_member_read on public.iycon_finance_campaigns;
create policy iycon_finance_campaign_member_read
 on public.iycon_finance_campaigns for select to authenticated
 using ((status='published' and published_to_members=true)
   or public.has_platform_role('super_admin')
   or public.has_platform_role('treasurer')
   or public.has_platform_role('financial_secretary')
   or public.has_platform_role('auditor'));

drop policy if exists iycon_finance_campaign_finance_manage on public.iycon_finance_campaigns;
create policy iycon_finance_campaign_finance_manage
 on public.iycon_finance_campaigns for all to authenticated
 using (public.has_platform_role('super_admin') or public.has_platform_role('treasurer'))
 with check (public.has_platform_role('super_admin') or public.has_platform_role('treasurer'));

drop policy if exists iycon_finance_obligation_read on public.iycon_finance_obligations;
create policy iycon_finance_obligation_read
 on public.iycon_finance_obligations for select to authenticated
 using (member_id=auth.uid()
   or public.has_platform_role('super_admin')
   or public.has_platform_role('treasurer')
   or public.has_platform_role('financial_secretary')
   or public.has_platform_role('auditor'));

drop policy if exists iycon_finance_obligation_manage on public.iycon_finance_obligations;
create policy iycon_finance_obligation_manage
 on public.iycon_finance_obligations for all to authenticated
 using (public.has_platform_role('super_admin') or public.has_platform_role('treasurer'))
 with check (public.has_platform_role('super_admin') or public.has_platform_role('treasurer'));

drop policy if exists iycon_finance_audit_read on public.iycon_finance_audit_log;
create policy iycon_finance_audit_read
 on public.iycon_finance_audit_log for select to authenticated
 using (public.has_platform_role('super_admin')
   or public.has_platform_role('treasurer')
   or public.has_platform_role('auditor'));

-- No direct client inserts/updates/deletes to the audit ledger.
revoke insert,update,delete on public.iycon_finance_audit_log from authenticated;
grant select on public.iycon_finance_audit_log to authenticated;
grant select,insert,update on public.iycon_finance_campaigns to authenticated;
grant select,insert,update on public.iycon_finance_obligations to authenticated;
grant select,insert,update on public.iycon_payment_submissions to authenticated;

create or replace function public.iycon_log_finance_payment_change()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
declare
 v_action text;
 v_old_status text;
 v_new_status text;
 v_campaign uuid;
 v_amount numeric(14,2);
begin
 if tg_op='INSERT' then
   v_action:='payment_submitted';
   v_old_status:=null;
   v_new_status:=new.status;
   v_campaign:=new.campaign_id;
   v_amount:=new.amount;
   insert into public.iycon_finance_audit_log(payment_submission_id,campaign_id,actor_id,action,old_status,new_status,amount,details)
   values(new.id,v_campaign,auth.uid(),v_action,v_old_status,v_new_status,v_amount,
     jsonb_build_object('payment_purpose',new.payment_purpose,'payment_source',new.payment_source,'user_id',new.user_id));
   return new;
 end if;
 if old.status is distinct from new.status
    or old.treasurer_note is distinct from new.treasurer_note
    or old.verified_by is distinct from new.verified_by then
   v_action:=case when old.status is distinct from new.status then 'payment_status_changed' else 'payment_review_note_updated' end;
   insert into public.iycon_finance_audit_log(payment_submission_id,campaign_id,actor_id,action,old_status,new_status,amount,details)
   values(new.id,new.campaign_id,auth.uid(),v_action,old.status,new.status,new.amount,
     jsonb_build_object('payment_purpose',new.payment_purpose,'member_id',new.user_id,'verified_by',new.verified_by,'verified_at',new.verified_at,'treasurer_note',new.treasurer_note));
 end if;
 return new;
end;
$$;

drop trigger if exists iycon_finance_payment_audit_trigger on public.iycon_payment_submissions;
create trigger iycon_finance_payment_audit_trigger
 after insert or update on public.iycon_payment_submissions
 for each row execute function public.iycon_log_finance_payment_change();

-- Treasurer can publish a payment item to the member menu and create an obligation
-- for every registered profile. Members only see their own obligation/payment position.
create or replace function public.iycon_publish_finance_campaign(p_campaign_id uuid)
returns integer
language plpgsql
security definer
set search_path=public
as $$
declare
 v_campaign public.iycon_finance_campaigns%rowtype;
 v_count integer;
begin
 if not (public.has_platform_role('super_admin') or public.has_platform_role('treasurer')) then
   raise exception 'Only the Treasurer or Super Administrator can publish a payment campaign';
 end if;
 select * into v_campaign from public.iycon_finance_campaigns where id=p_campaign_id for update;
 if not found then raise exception 'Payment campaign not found'; end if;
 if v_campaign.status not in ('published','closed') then
   raise exception 'Set the campaign status to published before publishing it to members';
 end if;
 insert into public.iycon_finance_obligations(campaign_id,member_id,amount_due,due_date,created_by)
 select v_campaign.id,p.id,v_campaign.amount_due,v_campaign.payment_deadline,auth.uid()
 from public.profiles p
 on conflict(campaign_id,member_id) do update
 set amount_due=excluded.amount_due,due_date=excluded.due_date;
 get diagnostics v_count=row_count;
 update public.iycon_finance_campaigns
 set published_to_members=true,updated_by=auth.uid(),updated_at=now()
 where id=p_campaign_id;
 return v_count;
end;
$$;
revoke all on function public.iycon_publish_finance_campaign(uuid) from public;
grant execute on function public.iycon_publish_finance_campaign(uuid) to authenticated;

-- Member-safe status view: own rows for members; full register for authorised finance roles.
create or replace view public.iycon_member_payment_status
with (security_invoker=true)
as
select
 o.id as obligation_id,
 o.campaign_id,
 o.member_id,
 c.campaign_type,
 c.title as payment_item,
 c.description,
 o.amount_due,
 coalesce(sum(p.amount) filter (where p.status='paid'),0)::numeric(14,2) as amount_paid,
 greatest(o.amount_due-coalesce(sum(p.amount) filter (where p.status='paid'),0),0)::numeric(14,2) as balance_due,
 case
   when o.status_override='waived' then 'waived'
   when o.status_override='cancelled' or c.status='cancelled' then 'cancelled'
   when coalesce(sum(p.amount) filter (where p.status='paid'),0)>=o.amount_due then 'paid'
   when coalesce(sum(p.amount) filter (where p.status in ('pending','clarification_required')),0)>0 then 'awaiting_verification'
   when coalesce(sum(p.amount) filter (where p.status='paid'),0)>0 then 'partially_paid'
   else 'not_paid'
 end as payment_status,
 c.payment_deadline,
 c.status as campaign_status
from public.iycon_finance_obligations o
join public.iycon_finance_campaigns c on c.id=o.campaign_id
left join public.iycon_payment_submissions p
 on p.obligation_id=o.id or (p.campaign_id=o.campaign_id and p.user_id=o.member_id)
group by o.id,c.id;

grant select on public.iycon_member_payment_status to authenticated;

notify pgrst,'reload schema';
commit;
