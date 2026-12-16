-- IYCON Executive Connect Centre
-- Private member-to-office conversations. Apply after identity and executive-office foundations.
begin;

create table if not exists public.executive_contact_offices (
  id uuid primary key default gen_random_uuid(),
  office_key text not null unique,
  office_title text not null,
  executive_name text,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.executive_contact_offices (office_key,office_title,description) values
('president','President''s Office','Institutional leadership and representation'),
('vice_president','Vice President''s Office','Support to the President and delegated coordination'),
('general_secretary','General Secretary''s Office','Official records, correspondence and resolutions'),
('assistant_general_secretary','Assistant General Secretary''s Office','Secretariat support and records'),
('financial_secretary','Financial Secretary''s Office','Contribution records and financial correspondence'),
('treasurer','Treasurer''s Office','Treasury records and approved disbursement administration'),
('public_relations','Public Relations Office','Official communication and community relations'),
('media_publicity','Media & Publicity Office','Media, publications and publicity'),
('welfare','Welfare Office','Member welfare and support initiatives'),
('organisation','Organisation Office','Mobilisation and operational coordination'),
('culture_heritage','Culture & Heritage Office','Cultural programmes and heritage'),
('projects_development','Projects & Development Office','Project proposals and delivery'),
('software_development','Software & Development Office','Digital headquarters and technical operations'),
('auditor','Auditor''s Office','Independent review and audit correspondence')
on conflict (office_key) do update set office_title=excluded.office_title, description=excluded.description;

create table if not exists public.executive_contact_access (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.executive_contact_offices(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  access_level text not null default 'executive' check (access_level in ('executive','delegate')),
  is_active boolean not null default true,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (office_id,user_id)
);

create table if not exists public.executive_contact_threads (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.executive_contact_offices(id) on delete restrict,
  member_id uuid not null references auth.users(id) on delete cascade,
  subject text not null default 'General enquiry',
  status text not null default 'open' check (status in ('open','in_progress','resolved')),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (office_id,member_id,subject)
);

create table if not exists public.executive_contact_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.executive_contact_threads(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete restrict,
  body text not null check (char_length(trim(body)) between 1 and 10000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists executive_contact_access_user_idx on public.executive_contact_access(user_id,office_id) where is_active;
create index if not exists executive_contact_threads_member_idx on public.executive_contact_threads(member_id,last_message_at desc);
create index if not exists executive_contact_threads_office_idx on public.executive_contact_threads(office_id,last_message_at desc);
create index if not exists executive_contact_messages_thread_idx on public.executive_contact_messages(thread_id,created_at);

create or replace function public.is_executive_contact_office_member(target_office uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.executive_contact_access a
    where a.office_id=target_office and a.user_id=auth.uid() and a.is_active=true);
$$;

create or replace function public.can_access_executive_contact_thread(target_thread uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(
    select 1 from public.executive_contact_threads t
    where t.id=target_thread and (
      t.member_id=auth.uid() or public.is_executive_contact_office_member(t.office_id)
    )
  );
$$;

alter table public.executive_contact_offices enable row level security;
alter table public.executive_contact_access enable row level security;
alter table public.executive_contact_threads enable row level security;
alter table public.executive_contact_messages enable row level security;

drop policy if exists executive_contact_offices_read on public.executive_contact_offices;
create policy executive_contact_offices_read on public.executive_contact_offices
for select to authenticated using (is_active or public.has_platform_role('super_admin'));

drop policy if exists executive_contact_access_read on public.executive_contact_access;
create policy executive_contact_access_read on public.executive_contact_access
for select to authenticated using (user_id=auth.uid() or public.has_platform_role('super_admin'));
drop policy if exists executive_contact_access_admin on public.executive_contact_access;
create policy executive_contact_access_admin on public.executive_contact_access
for all to authenticated using (public.has_platform_role('super_admin'))
with check (public.has_platform_role('super_admin'));

drop policy if exists executive_contact_threads_read on public.executive_contact_threads;
create policy executive_contact_threads_read on public.executive_contact_threads
for select to authenticated using (
  member_id=auth.uid() or public.is_executive_contact_office_member(office_id)
);
drop policy if exists executive_contact_threads_create on public.executive_contact_threads;
create policy executive_contact_threads_create on public.executive_contact_threads
for insert to authenticated with check (member_id=auth.uid());
drop policy if exists executive_contact_threads_update on public.executive_contact_threads;
create policy executive_contact_threads_update on public.executive_contact_threads
for update to authenticated using (
  member_id=auth.uid() or public.is_executive_contact_office_member(office_id)
) with check (
  member_id=auth.uid() or public.is_executive_contact_office_member(office_id)
);

drop policy if exists executive_contact_messages_read on public.executive_contact_messages;
create policy executive_contact_messages_read on public.executive_contact_messages
for select to authenticated using (public.can_access_executive_contact_thread(thread_id));
drop policy if exists executive_contact_messages_send on public.executive_contact_messages;
create policy executive_contact_messages_send on public.executive_contact_messages
for insert to authenticated with check (
  sender_id=auth.uid() and public.can_access_executive_contact_thread(thread_id)
);
drop policy if exists executive_contact_messages_read_receipt on public.executive_contact_messages;
create policy executive_contact_messages_read_receipt on public.executive_contact_messages
for update to authenticated using (
  public.can_access_executive_contact_thread(thread_id)
) with check (
  public.can_access_executive_contact_thread(thread_id)
);

create or replace function public.touch_executive_contact_thread()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  update public.executive_contact_threads
  set last_message_at=new.created_at,
      status=case when status='resolved' then 'open' else status end
  where id=new.thread_id;
  return new;
end;
$$;
drop trigger if exists executive_contact_message_touch_thread on public.executive_contact_messages;
create trigger executive_contact_message_touch_thread
after insert on public.executive_contact_messages
for each row execute function public.touch_executive_contact_thread();

grant select on public.executive_contact_offices to authenticated;
grant select,insert,update on public.executive_contact_threads to authenticated;
grant select,insert,update on public.executive_contact_messages to authenticated;
grant select,insert,update,delete on public.executive_contact_access to authenticated;

commit;
