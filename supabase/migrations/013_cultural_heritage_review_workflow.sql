-- IYCON Cultural Heritage: strict member submissions and editorial review
-- Safe to run after migration 012; also creates the base table/bucket if 012 was missed.

create table if not exists public.cultural_heritage_submissions (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  caption text not null check (char_length(caption) between 1 and 2500),
  location text,
  captured_at text,
  category text not null default 'Historical photograph',
  media_path text not null unique,
  media_type text not null check (media_type in ('image','video')),
  credit text,
  source_url text,
  status text not null default 'pending',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.cultural_heritage_submissions
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_note text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.cultural_heritage_submissions
  drop constraint if exists cultural_heritage_submissions_status_check;
alter table public.cultural_heritage_submissions
  add constraint cultural_heritage_submissions_status_check
  check (status in ('pending','changes_requested','approved','rejected'));

create index if not exists cultural_heritage_status_created_idx
  on public.cultural_heritage_submissions(status, created_at asc);
create index if not exists cultural_heritage_submitted_by_idx
  on public.cultural_heritage_submissions(submitted_by, created_at desc);

alter table public.cultural_heritage_submissions enable row level security;

drop policy if exists "Members can view approved heritage media or their own submissions"
  on public.cultural_heritage_submissions;
create policy "Members can view approved heritage media or their own submissions"
  on public.cultural_heritage_submissions
  for select to authenticated
  using (status = 'approved' or submitted_by = auth.uid());

drop policy if exists "Heritage reviewers can view all submissions"
  on public.cultural_heritage_submissions;
create policy "Heritage reviewers can view all submissions"
  on public.cultural_heritage_submissions
  for select to authenticated
  using (public.has_platform_role('super_admin'));

drop policy if exists "Members can submit their own heritage media"
  on public.cultural_heritage_submissions;
create policy "Members can submit their own heritage media"
  on public.cultural_heritage_submissions
  for insert to authenticated
  with check (
    submitted_by = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
  );

-- Members cannot approve, publish, or change the moderation status themselves.
revoke update, delete on public.cultural_heritage_submissions from authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cultural-heritage',
  'cultural-heritage',
  false,
  52428800,
  array['image/jpeg','image/png','image/webp','image/gif','image/heic','video/mp4','video/webm','video/quicktime']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Authenticated members upload heritage files to own folder" on storage.objects;
create policy "Authenticated members upload heritage files to own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'cultural-heritage'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated members read heritage files" on storage.objects;
create policy "Authenticated members read heritage files"
  on storage.objects for select to authenticated
  using (bucket_id = 'cultural-heritage');

drop policy if exists "Members delete own heritage uploads" on storage.objects;
create policy "Members delete own heritage uploads"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'cultural-heritage'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create or replace function public.iycon_review_heritage_submission(
  submission_id uuid,
  decision text,
  decision_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.has_platform_role('super_admin') then
    raise exception 'Only an authorised IYCON Super Administrator can review heritage submissions.'
      using errcode = '42501';
  end if;

  if decision not in ('approve','reject','request_changes') then
    raise exception 'Invalid review decision.';
  end if;

  if decision in ('reject','request_changes')
     and nullif(trim(coalesce(decision_note,'')), '') is null then
    raise exception 'A clear review note is required for rejection or change requests.';
  end if;

  update public.cultural_heritage_submissions
  set status = case decision
        when 'approve' then 'approved'
        when 'reject' then 'rejected'
        else 'changes_requested'
      end,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = nullif(trim(coalesce(decision_note,'')), ''),
      updated_at = now()
  where id = submission_id
    and status in ('pending','changes_requested');

  if not found then
    raise exception 'Submission not found or it has already been reviewed.';
  end if;
end;
$$;

revoke all on function public.iycon_review_heritage_submission(uuid,text,text) from public;
grant execute on function public.iycon_review_heritage_submission(uuid,text,text) to authenticated;

comment on table public.cultural_heritage_submissions is
  'Member contributions are private and pending until an authorised IYCON reviewer approves them.';
