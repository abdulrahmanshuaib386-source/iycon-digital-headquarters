-- IYCON: allow members to publish Community Moments directly to the feed.
-- Existing pending posts remain pending; this change affects new submissions.
begin;

drop policy if exists community_gallery_submit_own on public.community_gallery_posts;
create policy community_gallery_submit_own
on public.community_gallery_posts
for insert to authenticated
with check (
  submitted_by = auth.uid()
  and status = 'approved'
  and reviewed_by is null
  and reviewed_at is null
);

commit;
