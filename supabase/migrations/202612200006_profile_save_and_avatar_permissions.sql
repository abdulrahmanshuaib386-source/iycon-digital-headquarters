-- IYCON profile save + profile photo permission repair
begin;

alter table public.profiles enable row level security;

-- Restore the minimum table privileges needed by the signed-in profile editor.
grant select on public.profiles to authenticated;
revoke insert, update on public.profiles from anon, public;

grant insert (
  id, display_name, avatar_url, full_name, phone_number,
  state_of_residence, area_of_residence, lga, locality,
  clan_name, family_name, date_of_birth, occupation, bio
) on public.profiles to authenticated;

grant update (
  display_name, avatar_url, full_name, phone_number,
  state_of_residence, area_of_residence, lga, locality,
  clan_name, family_name, date_of_birth, occupation, bio, updated_at
) on public.profiles to authenticated;

drop policy if exists profiles_insert_self on public.profiles;
create policy profiles_insert_self
on public.profiles for insert to authenticated
with check (id = auth.uid());

drop policy if exists profiles_update_self on public.profiles;
drop policy if exists "profiles_update_self" on public.profiles;
create policy profiles_update_self
on public.profiles for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists profiles_select_self_or_admin on public.profiles;
drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy profiles_select_self_or_admin
on public.profiles for select to authenticated
using (
  id = auth.uid()
  or coalesce(public.has_platform_role('super_admin'), false)
  or coalesce(public.has_platform_role('president'), false)
);

-- Ensure the profile photo bucket exists with the app's supported limits.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'iycon-profile-avatars',
  'iycon-profile-avatars',
  true,
  5242880,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists iycon_avatar_public_read on storage.objects;
create policy iycon_avatar_public_read
on storage.objects for select to public
using (bucket_id = 'iycon-profile-avatars');

drop policy if exists iycon_avatar_upload_self on storage.objects;
create policy iycon_avatar_upload_self
on storage.objects for insert to authenticated
with check (
  bucket_id = 'iycon-profile-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists iycon_avatar_update_self on storage.objects;
create policy iycon_avatar_update_self
on storage.objects for update to authenticated
using (
  bucket_id = 'iycon-profile-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'iycon-profile-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists iycon_avatar_delete_self on storage.objects;
create policy iycon_avatar_delete_self
on storage.objects for delete to authenticated
using (
  bucket_id = 'iycon-profile-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

commit;
