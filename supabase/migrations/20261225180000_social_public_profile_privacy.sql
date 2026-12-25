-- Mamagist Community public profile privacy.
--
-- Run once in the Supabase SQL editor for project rgmsaopxjmirvxslrtxk,
-- after 20261225170000_social_community.sql. Do not run the old
-- 20261126090000 community migration.
--
-- Before this file, a joined mother could read another joined mother's whole
-- public.profiles row through the API if she asked for extra columns, even
-- though the app only showed name, picture, bio and location. That row also
-- holds username, created_at, updated_at and community_consent_at.
--
-- After this file:
--   * Other mothers can read only id, display_name, avatar_url, bio and
--     location, and only through social_public_profiles.
--   * Direct reads and writes on public.profiles are closed to signed-in
--     users. Her own profile, joining and saving go through RPCs that only
--     ever touch auth.uid().
--   * private_profiles stays owner-only. Week, due date, stage, state,
--     first baby, settings and every other private detail are never copied
--     into Community and are not returned by the view or the RPCs.

alter table public.profiles enable row level security;
alter table public.private_profiles enable row level security;

-- Safe public profile view. The view runs with its owner's rights on the
-- base table, so the conditions here are the privacy rule: the mother has
-- joined Community, the reader has joined Community, and neither has blocked
-- the other. security_barrier stops reader-supplied functions from seeing
-- rows before those conditions are applied.
create or replace view public.social_public_profiles
with (security_barrier = true) as
select
  p.id,
  p.display_name,
  p.avatar_url,
  p.bio,
  p.location
from public.profiles p
where p.community_consent_at is not null
  and auth.uid() is not null
  and (
    p.id = auth.uid()
    or (
      public.social_has_community_consent(auth.uid())
      and not public.social_is_blocked(auth.uid(), p.id)
    )
  );

revoke all on public.social_public_profiles from public;
revoke all on public.social_public_profiles from anon;
grant select on public.social_public_profiles to authenticated;
grant all on public.social_public_profiles to service_role;

-- Her own community profile, including her own consent time. Nobody else's
-- consent time is returned anywhere.
create or replace function public.social_my_community_profile()
returns table (
  id uuid,
  display_name text,
  avatar_url text,
  bio text,
  location text,
  community_consent_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.display_name,
    p.avatar_url,
    p.bio,
    p.location,
    p.community_consent_at
  from public.profiles p
  where p.id = auth.uid();
$$;

-- Save only her own public fields. Consent, username and timestamps cannot
-- be set through this function.
create or replace function public.social_save_my_public_profile(
  p_display_name text,
  p_avatar_url text,
  p_bio text,
  p_location text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in first';
  end if;
  insert into public.profiles (id, display_name, avatar_url, bio, location)
  values (me, p_display_name, p_avatar_url, p_bio, p_location)
  on conflict (id) do update set
    display_name = excluded.display_name,
    avatar_url = excluded.avatar_url,
    bio = excluded.bio,
    location = excluded.location;
end;
$$;

-- Join Community as herself. The consent time is set by the server and an
-- earlier consent time is kept.
create or replace function public.social_join_community(p_display_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in first';
  end if;
  insert into public.profiles (id, display_name, community_consent_at)
  values (me, p_display_name, now())
  on conflict (id) do update set
    display_name = excluded.display_name,
    community_consent_at = coalesce(
      public.profiles.community_consent_at,
      excluded.community_consent_at
    );
end;
$$;

revoke all on function public.social_my_community_profile() from public;
revoke all on function public.social_my_community_profile() from anon;
grant execute on function public.social_my_community_profile() to authenticated;

revoke all on function public.social_save_my_public_profile(text, text, text, text) from public;
revoke all on function public.social_save_my_public_profile(text, text, text, text) from anon;
grant execute on function public.social_save_my_public_profile(text, text, text, text) to authenticated;

revoke all on function public.social_join_community(text) from public;
revoke all on function public.social_join_community(text) from anon;
grant execute on function public.social_join_community(text) to authenticated;

-- Close direct table access. The old select policy is removed because the
-- view is now the only read path for other mothers, and the RPCs above are
-- the only write path. Service role keeps full access for backend work.
drop policy if exists "Signed-in users can read profiles" on public.profiles;
drop policy if exists "Own or joined mother profile" on public.profiles;
drop policy if exists "Owner can insert her profile" on public.profiles;
drop policy if exists "Owner can update her profile" on public.profiles;

revoke all on public.profiles from public;
revoke all on public.profiles from anon;
revoke all on public.profiles from authenticated;
grant all on public.profiles to service_role;

-- Private profile: owner only, restated plainly. No Community view, RPC or
-- policy reads this table for another mother.
revoke all on public.private_profiles from public;
revoke all on public.private_profiles from anon;
revoke all on public.private_profiles from authenticated;
grant select, insert, update on public.private_profiles to authenticated;
grant all on public.private_profiles to service_role;

drop policy if exists "Owner can read her private profile" on public.private_profiles;
create policy "Owner can read her private profile"
  on public.private_profiles for select to authenticated
  using (auth.uid() = id);

drop policy if exists "Owner can insert her private profile" on public.private_profiles;
create policy "Owner can insert her private profile"
  on public.private_profiles for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists "Owner can update her private profile" on public.private_profiles;
create policy "Owner can update her private profile"
  on public.private_profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);
