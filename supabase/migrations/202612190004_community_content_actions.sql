-- IYCON Community Moments and comment owner actions
begin;

alter table public.community_gallery_posts
  add column if not exists deleted_at timestamptz;

drop policy if exists community_gallery_owner_update_approved on public.community_gallery_posts;
create policy community_gallery_owner_update_approved
on public.community_gallery_posts for update to authenticated
using (submitted_by=auth.uid() and status='approved' and deleted_at is null)
with check (submitted_by=auth.uid() and status='approved');

grant update(title,caption,updated_at,deleted_at) on public.community_gallery_posts to authenticated;

drop policy if exists community_gallery_comments_update_own on public.community_gallery_comments;
create policy community_gallery_comments_update_own
on public.community_gallery_comments for update to authenticated
using (user_id=auth.uid())
with check (user_id=auth.uid());

drop policy if exists community_gallery_comments_delete_own on public.community_gallery_comments;
create policy community_gallery_comments_delete_own
on public.community_gallery_comments for delete to authenticated
using (user_id=auth.uid());

grant update(body) on public.community_gallery_comments to authenticated;
grant delete on public.community_gallery_comments to authenticated;

notify pgrst,'reload schema';
commit;
