-- IYCON Migration 013: secure Cultural Heritage editorial review
-- Apply after 012_cultural_heritage_archive.sql. Only global super administrators
-- may view the full queue or make moderation decisions.

begin;

alter table public.cultural_heritage_submissions
  drop constraint if exists cultural_heritage_submissions_status_check;
alter table public.cultural_heritage_submissions
  add constraint cultural_heritage_submissions_status_check
  check (status in ('pending','changes_requested','approved','rejected'));

drop policy if exists "Heritage reviewers can view all submissions" on public.cultural_heritage_submissions;
create policy "Heritage reviewers can view all submissions"
on public.cultural_heritage_submissions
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
begin
  if auth.uid() is null or not public.has_platform_role('super_admin') then
    raise exception 'Not authorised to review heritage submissions' using errcode = '42501';
  end if;

  if decision not in ('approve','reject','request_changes') then
    raise exception 'Invalid review decision';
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
      review_note = nullif(trim(coalesce(decision_note,'')), ''),
      updated_at = now()
  where id = submission_id;

  insert into public.notifications(user_id, category, title, body, action_url)
  values (
    target.submitted_by,
    'system',
    case decision
      when 'approve' then 'Heritage submission approved'
      when 'reject' then 'Heritage submission not approved'
      else 'Changes requested for your heritage submission'
    end,
    coalesce(nullif(trim(decision_note),''), case decision
      when 'approve' then 'Your contribution is now part of the IYCON Cultural Heritage gallery.'
      when 'reject' then 'Your contribution was reviewed and was not approved for publication.'
      else 'Please review the editorial note and submit a corrected contribution.'
    end),
    '/cultural-heritage?heritage=gallery'
  );

  return jsonb_build_object('success', true, 'status', next_status);
end;
$$;

revoke all on function public.iycon_review_heritage_submission(uuid,text,text) from public, anon;
grant execute on function public.iycon_review_heritage_submission(uuid,text,text) to authenticated;

commit;
