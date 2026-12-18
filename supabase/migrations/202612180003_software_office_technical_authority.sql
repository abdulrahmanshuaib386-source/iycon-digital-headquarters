-- IYCON: Scoped technical support authority for the Software & Development Office.
begin;

alter table public.iycon_support_requests
  add column if not exists priority text not null default 'normal'
    check(priority in ('low','normal','high','critical','urgent'));
alter table public.iycon_support_requests
  add column if not exists assigned_to uuid references auth.users(id) on delete set null;
drop policy if exists iycon_support_read_own_or_admin on public.iycon_support_requests;
drop policy if exists iycon_support_member_read_own on public.iycon_support_requests;
create policy iycon_support_read_own_or_admin on public.iycon_support_requests
for select to authenticated using (
 user_id=auth.uid()
 or public.has_platform_role('super_admin')
 or (public.has_platform_role('software_development_officer') and lower(category)='technical issue')
);
drop policy if exists iycon_support_admin_update on public.iycon_support_requests;
create policy iycon_support_technical_officer_update on public.iycon_support_requests
for update to authenticated using (
 public.has_platform_role('super_admin')
 or (public.has_platform_role('software_development_officer') and lower(category)='technical issue')
) with check (
 public.has_platform_role('super_admin')
 or (public.has_platform_role('software_development_officer') and lower(category)='technical issue')
);
drop policy if exists iycon_support_replies_read on public.iycon_support_replies;
create policy iycon_support_replies_read on public.iycon_support_replies
for select to authenticated using (
 exists(select 1 from public.iycon_support_requests r where r.id=request_id and (
  r.user_id=auth.uid() or public.has_platform_role('super_admin')
  or (public.has_platform_role('software_development_officer') and lower(r.category)='technical issue')
 ))
);
drop policy if exists iycon_support_replies_insert on public.iycon_support_replies;
create policy iycon_support_replies_insert on public.iycon_support_replies
for insert to authenticated with check (
 sender_id=auth.uid() and (
  (is_staff_reply=true and (
   public.has_platform_role('super_admin')
   or (public.has_platform_role('software_development_officer') and exists(
    select 1 from public.iycon_support_requests r where r.id=request_id and lower(r.category)='technical issue'
   ))
  ))
  or (is_staff_reply=false and exists(
   select 1 from public.iycon_support_requests r where r.id=request_id and r.user_id=auth.uid()
  ))
 )
);
create index if not exists iycon_support_technical_queue_idx
on public.iycon_support_requests(status,created_at desc)
where lower(category)='technical issue';
notify pgrst,'reload schema';
commit;