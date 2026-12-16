-- IYCON Migration 023: operational finance, member avatars and support
begin;

insert into public.platform_roles(role_key,role_name,description) values
 ('treasurer','Treasurer','Receives and verifies official payment submissions'),
 ('financial_secretary','Financial Secretary','Maintains financial records and reports'),
 ('auditor','Auditor','Read-only access to financial reports')
on conflict(role_key) do nothing;

create table if not exists public.iycon_bank_accounts (
 id uuid primary key default gen_random_uuid(),
 account_name text not null,
 bank_name text not null,
 account_number text not null,
 account_label text not null default 'Official IYCON account',
 payment_instructions text,
 is_active boolean not null default false,
 created_by uuid references auth.users(id),
 updated_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create table if not exists public.iycon_payment_submissions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 payment_purpose text not null,
 description text,
 amount numeric(14,2) not null check(amount > 0),
 currency text not null default 'NGN',
 payment_date date not null,
 transaction_reference text not null,
 bank_account_id uuid references public.iycon_bank_accounts(id) on delete set null,
 receipt_path text not null,
 status text not null default 'pending' check(status in ('pending','paid','rejected','clarification_required')),
 treasurer_note text,
 verified_by uuid references auth.users(id),
 verified_at timestamptz,
 submitted_at timestamptz not null default now()
);
create index if not exists iycon_payment_submissions_user_idx on public.iycon_payment_submissions(user_id,submitted_at desc);
create index if not exists iycon_payment_submissions_status_idx on public.iycon_payment_submissions(status,submitted_at desc);
alter table public.iycon_payment_submissions add column if not exists payment_source text not null default 'member_submission' check(payment_source in ('member_submission','manual_entry'));
alter table public.iycon_payment_submissions alter column receipt_path drop not null;

grant select,insert,update on public.iycon_bank_accounts to authenticated;
grant select,insert,update on public.iycon_payment_submissions to authenticated;
alter table public.iycon_bank_accounts enable row level security;
alter table public.iycon_payment_submissions enable row level security;

drop policy if exists iycon_bank_accounts_read on public.iycon_bank_accounts;
create policy iycon_bank_accounts_read on public.iycon_bank_accounts for select to authenticated
using (is_active or public.has_platform_role('super_admin') or public.has_platform_role('treasurer') or public.has_platform_role('financial_secretary') or public.has_platform_role('auditor'));

drop policy if exists iycon_bank_accounts_manage on public.iycon_bank_accounts;
create policy iycon_bank_accounts_manage on public.iycon_bank_accounts for all to authenticated
using (public.has_platform_role('super_admin') or public.has_platform_role('treasurer'))
with check (public.has_platform_role('super_admin') or public.has_platform_role('treasurer'));

drop policy if exists iycon_payments_read on public.iycon_payment_submissions;
create policy iycon_payments_read on public.iycon_payment_submissions for select to authenticated
using (user_id=auth.uid() or public.has_platform_role('super_admin') or public.has_platform_role('treasurer') or public.has_platform_role('financial_secretary') or public.has_platform_role('auditor'));

drop policy if exists iycon_payments_manual_entry on public.iycon_payment_submissions;
create policy iycon_payments_manual_entry on public.iycon_payment_submissions for insert to authenticated
with check ((public.has_platform_role('super_admin') or public.has_platform_role('treasurer')) and payment_source='manual_entry' and status='paid' and verified_by=auth.uid() and verified_at is not null);

drop policy if exists iycon_payments_submit on public.iycon_payment_submissions;
create policy iycon_payments_submit on public.iycon_payment_submissions for insert to authenticated
with check (user_id=auth.uid() and status='pending' and verified_by is null and verified_at is null);

drop policy if exists iycon_payments_review on public.iycon_payment_submissions;
create policy iycon_payments_review on public.iycon_payment_submissions for update to authenticated
using (public.has_platform_role('super_admin') or public.has_platform_role('treasurer'))
with check (public.has_platform_role('super_admin') or public.has_platform_role('treasurer'));

-- Public profile images; users may only write inside their own UUID folder.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('iycon-profile-avatars','iycon-profile-avatars',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists iycon_avatar_public_read on storage.objects;
create policy iycon_avatar_public_read on storage.objects for select to public
using (bucket_id='iycon-profile-avatars');
drop policy if exists iycon_avatar_upload_self on storage.objects;
create policy iycon_avatar_upload_self on storage.objects for insert to authenticated
with check (bucket_id='iycon-profile-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists iycon_avatar_update_self on storage.objects;
create policy iycon_avatar_update_self on storage.objects for update to authenticated
using (bucket_id='iycon-profile-avatars' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='iycon-profile-avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists iycon_avatar_delete_self on storage.objects;
create policy iycon_avatar_delete_self on storage.objects for delete to authenticated
using (bucket_id='iycon-profile-avatars' and (storage.foldername(name))[1]=auth.uid()::text);

-- Private payment evidence. Members upload/read their own receipts; finance reviewers can read all.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('iycon-payment-receipts','iycon-payment-receipts',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['image/jpeg','image/png','image/webp','application/pdf'];

drop policy if exists iycon_receipts_upload_self on storage.objects;
create policy iycon_receipts_upload_self on storage.objects for insert to authenticated
with check (bucket_id='iycon-payment-receipts' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists iycon_receipts_read_authorised on storage.objects;
create policy iycon_receipts_read_authorised on storage.objects for select to authenticated
using (bucket_id='iycon-payment-receipts' and (
 (storage.foldername(name))[1]=auth.uid()::text or public.has_platform_role('super_admin') or public.has_platform_role('treasurer')
));

create table if not exists public.iycon_support_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 subject text not null,
 category text not null default 'General',
 message text not null,
 status text not null default 'open' check(status in ('open','in_progress','resolved','closed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
grant select,insert,update on public.iycon_support_requests to authenticated;
alter table public.iycon_support_requests enable row level security;
drop policy if exists iycon_support_read_own_or_admin on public.iycon_support_requests;
create policy iycon_support_read_own_or_admin on public.iycon_support_requests for select to authenticated
using(user_id=auth.uid() or public.has_platform_role('super_admin'));
drop policy if exists iycon_support_create_own on public.iycon_support_requests;
create policy iycon_support_create_own on public.iycon_support_requests for insert to authenticated
with check(user_id=auth.uid());
drop policy if exists iycon_support_admin_update on public.iycon_support_requests;
create policy iycon_support_admin_update on public.iycon_support_requests for update to authenticated
using(public.has_platform_role('super_admin')) with check(public.has_platform_role('super_admin'));

commit;
