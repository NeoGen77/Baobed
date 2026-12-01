-- Le téléphone des profils était lisible par tout le monde via l'API.
-- On ne le rend lisible que par son propriétaire et par l'admin,
-- via la fonction profile_phone().

revoke select on public.profiles from anon, authenticated;
grant select (id, full_name, avatar_url, phone_verified, id_verified, role, created_at)
  on public.profiles to anon, authenticated;

create function public.profile_phone(profile_id uuid)
returns text
language sql
stable
security definer set search_path = ''
as $$
  select phone from public.profiles
  where id = profile_id
    and (profile_id = auth.uid() or public.is_admin());
$$;

revoke execute on function public.profile_phone(uuid) from public, anon;
grant execute on function public.profile_phone(uuid) to authenticated;
