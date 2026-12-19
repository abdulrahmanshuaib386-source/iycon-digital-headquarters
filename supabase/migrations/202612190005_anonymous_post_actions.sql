-- IYCON anonymous post owner controls without exposing member identity
begin;

create or replace view public.iycon_anonymous_feed as
select id,body,created_at,(author_id=auth.uid()) as is_mine
from public.iycon_anonymous_posts
where status='published';

grant select on public.iycon_anonymous_feed to authenticated;

create or replace function public.iycon_edit_own_anonymous_post(post_id uuid,new_body text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if char_length(trim(coalesce(new_body,''))) not between 2 and 4000 then
    raise exception 'Write between 2 and 4000 characters';
  end if;
  update public.iycon_anonymous_posts
  set body=trim(new_body)
  where id=post_id and author_id=auth.uid() and status='published';
  if not found then raise exception 'Post not found or no longer editable'; end if;
end;
$$;

create or replace function public.iycon_delete_own_anonymous_post(post_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  update public.iycon_anonymous_posts
  set status='removed'
  where id=post_id and author_id=auth.uid() and status='published';
  if not found then raise exception 'Post not found or already removed'; end if;
end;
$$;

revoke all on function public.iycon_edit_own_anonymous_post(uuid,text) from public;
revoke all on function public.iycon_delete_own_anonymous_post(uuid) from public;
grant execute on function public.iycon_edit_own_anonymous_post(uuid,text) to authenticated;
grant execute on function public.iycon_delete_own_anonymous_post(uuid) to authenticated;

notify pgrst,'reload schema';
commit;
