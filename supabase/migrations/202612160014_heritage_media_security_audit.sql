-- IYCON Migration 014: lock down heritage media access and audit editorial decisions.
-- Apply after migrations 012 and 013.

begin;

-- The old policy allowed every authenticated member to read every object in the
-- private bucket, including unapproved submissions. Replace it with record-aware access.
drop policy if exists "Authenticated members read heritage files" on storage.objects;
drop policy if exists "Heritage media access by submission visibility" on storage.objects;
create policy "Heritage media access by submission visibility"
on storage.objects
for select to authenticated
using (
  bucket_id = 'cultural-heritage'
  and exists (
    select 1
    from public.cultural_heritage_submissions s
    where s.media_path = storage.objects.name
      and (
        s.submitted_by = auth.uid()
        or s.status = 'approved'
        or public.has_platform_role('super_admin')
      )
  )
);

-- Append-only editorial audit trail. Ordinary members cannot read or modify it.
create table if not exists public.cultural_heritage_review_events (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.cultural_heritage_submissions(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id) on delete restrict,
  previous_status text not null,
  new_status text not null check (new_status in ('approved','rejected','changes_requested')),
  decision text not null check (decision in ('approve','reject','request_changes')),
  decision_note text,
  created_at timestamptz not null default now()
);
create index if not exists cultural_heritage_review_events_submission_idx
  on public.cultural_heritage_review_events(submission_id, created_at desc);
alter table public.cultural_heritage_review_events enable row level security;

drop policy if exists "Super admins read heritage review audit" on public.cultural_heritage_review_events;
create policy "Super admins read heritage review audit"
on public.cultural_heritage_review_events
for select to authenticated
using (public.has_platform_role('super_admin'));

create or replace function public.iycon_review_heritage_submission(
  submission_id uuid,
  decision text,
  decision_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.cultural_heritage_submissions%rowtype;
  next_status text;
  clean_note text;
begin
  if auth.uid() is null or not public.has_platform_role('super_admin') then
    raise exception 'Not authorised to review heritage submissions' using errcode = '42501';
  end if;

  if decision not in ('approve','reject','request_changes') then
    raise exception 'Invalid review decision';
  end if;

  clean_note := nullif(trim(coalesce(decision_note,'')), '');
  if decision in ('reject','request_changes') and clean_note is null then
    raise exception 'A written reason is required for rejection or change requests';
  end if;

  next_status := case decision
    when 'approve' then 'approved'
    when 'reject' then 'rejected'
    else 'changes_requested'
  end;

  select * into target
  from public.cultural_heritage_submissions
  where id = submission_id
  for update;

  if not found then raise exception 'Submission not found'; end if;
  if target.status not in ('pending','changes_requested') then
    raise exception 'Only pending submissions can be reviewed';
  end if;

  update public.cultural_heritage_submissions
  set status = next_status,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = clean_note,
      updated_at = now()
  where id = submission_id;

  insert into public.cultural_heritage_review_events(
    submission_id, reviewer_id, previous_status, new_status, decision, decision_note
  ) values (
    submission_id, auth.uid(), target.status, next_status, decision, clean_note
  );

  insert into public.notifications(user_id, category, title, body, action_url)
  values (
    target.submitted_by,
    'system',
    case decision
      when 'approve' then 'Heritage submission approved'
      when 'reject' then 'Heritage submission not approved'
      else 'Changes requested for your heritage submission'
    end,
    coalesce(clean_note, 'Your contribution is now part of the IYCON Cultural Heritage gallery.'),
    '/cultural-heritage?heritage=gallery'
  );

  return jsonb_build_object('success', true, 'status', next_status);
end;
$$;

revoke all on function public.iycon_review_heritage_submission(uuid,text,text) from public, anon;
grant execute on function public.iycon_review_heritage_submission(uuid,text,text) to authenticated;

commit;
