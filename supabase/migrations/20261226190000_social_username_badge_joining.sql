-- Mamagist Community username, reserved official names and verified badge.
--
-- Run once after 20261225170000, 20261225180000, 20261225190000,
-- 20261226120000, 20261226160000 and 20261226170000.
-- Do not run old 20261126090000.
--
-- Safety notes:
--   * No profile, post, chat, friendship or other user row is deleted.
--   * Existing invalid, reserved or duplicate usernames are cleared only on
--     the affected profile, so that mother is asked to choose a username.
--     Verified official profiles keep their reserved identity if this file
--     is ever checked again.
--   * Display names may repeat. Username is unique in the database, so two
--     mothers racing for the same username cannot both get it.
--   * Normal mothers cannot set a reserved username, a reserved display
--     name or the verified badge. Direct profiles writes stay closed.
--   * Old join and save RPCs stay available for an old frontend during the
--     deploy gap. They validate reserved display names and cannot set a
--     username or badge. A mother who joins through the old RPC is asked
--     to finish her username by the new frontend.
--   * Private pregnancy data is not read or exposed here.

alter table public.profiles
  add column if not exists username_changed_at timestamptz,
  add column if not exists is_verified boolean not null default false;

-- Normalize only the username text. A leading @ and capital letters do not
-- create a different username.
update public.profiles
set username = nullif(lower(regexp_replace(trim(username), '^@+', '')), '')
where username is not null;

-- Clear usernames a normal mother may not keep. Verified official accounts
-- are preserved. This does not delete or suspend the account.
update public.profiles
set username = null,
    username_changed_at = null
where username is not null
  and coalesce(is_verified, false) = false
  and (
    username !~ '^[a-z][a-z0-9._]{1,18}[a-z0-9]$'
    or username ~ '[._]{2}'
    or username in (
      'mamagist', 'debby', 'admin', 'support',
      'mamagist_official', 'mamagist_support', 'official_mamagist',
      'askdebby', 'debby_official', 'mamagist_admin', 'debby_admin',
      'mamagist_team', 'debby_team', 'official_debby',
      'mamagist_help', 'debby_help'
    )
  );

-- If duplicates already exist, the verified profile wins first, then the
-- oldest profile. Later duplicates keep their account and every other field,
-- but must choose a new username.
with ranked as (
  select
    id,
    row_number() over (
      partition by lower(username)
      order by coalesce(is_verified, false) desc, created_at asc, id asc
    ) as place
  from public.profiles
  where username is not null
)
update public.profiles p
set username = null,
    username_changed_at = null
from ranked r
where p.id = r.id
  and r.place > 1;

alter table public.profiles
  drop constraint if exists profiles_username_format_check;
alter table public.profiles
  add constraint profiles_username_format_check
  check (
    username is null
    or (
      username = lower(username)
      and username ~ '^[a-z][a-z0-9._]{1,18}[a-z0-9]$'
      and username !~ '[._]{2}'
    )
  );

create unique index if not exists profiles_username_lower_unique_idx
  on public.profiles (lower(username))
  where username is not null;

create or replace function public.social_normalize_username(p_username text)
returns text
language sql
immutable
set search_path = public
as $$
  select nullif(lower(regexp_replace(trim(coalesce(p_username, '')), '^@+', '')), '');
$$;

create or replace function public.social_is_reserved_username(p_username text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select public.social_normalize_username(p_username) in (
    'mamagist', 'debby', 'admin', 'support',
    'mamagist_official', 'mamagist_support', 'official_mamagist',
    'askdebby', 'debby_official', 'mamagist_admin', 'debby_admin',
    'mamagist_team', 'debby_team', 'official_debby',
    'mamagist_help', 'debby_help'
  );
$$;

create or replace function public.social_is_reserved_display_name(p_display_name text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select
    regexp_replace(lower(coalesce(p_display_name, '')), '[^a-z0-9]+', '', 'g') in (
      'mamagist', 'debby', 'admin', 'support',
      'mamagistofficial', 'debbyofficial', 'officialmamagist',
      'officialdebby', 'mamagistsupport', 'debbysupport',
      'mamagistadmin', 'debbyadmin', 'mamagistteam', 'debbyteam',
      'askdebby'
    )
    or regexp_replace(lower(coalesce(p_display_name, '')), '[^a-z0-9]+', '', 'g')
      ~ '^(mamagist|debby)(official|support|admin|team|help)$'
    or regexp_replace(lower(coalesce(p_display_name, '')), '[^a-z0-9]+', '', 'g')
      ~ '^official(mamagist|debby)$';
$$;

-- Shared validation for every normal-user write path. allow_reserved is true
-- only when the existing profile is already a verified official account and
-- is keeping its assigned identity.
create or replace function public.social_validate_public_identity(
  p_display_name text,
  p_username text,
  p_allow_reserved boolean default false
)
returns void
language plpgsql
immutable
set search_path = public
as $$
declare
  clean_name text := trim(coalesce(p_display_name, ''));
  clean_username text := public.social_normalize_username(p_username);
begin
  if clean_name = '' then
    raise exception 'Enter the name other mothers will see.';
  end if;
  if char_length(clean_name) > 80 then
    raise exception 'Name is too long. Use 80 characters or less.';
  end if;
  if not p_allow_reserved and public.social_is_reserved_display_name(clean_name) then
    raise exception 'That name is reserved for Mamagist. Please use your own name.';
  end if;

  if clean_username is not null then
    if char_length(clean_username) < 3 then
      raise exception 'Username is too short. Use at least 3 characters.';
    end if;
    if char_length(clean_username) > 20 then
      raise exception 'Username is too long. Use 20 characters or less.';
    end if;
    if clean_username !~ '^[a-z]' then
      raise exception 'Username must start with a letter.';
    end if;
    if clean_username !~ '^[a-z0-9._]+$' then
      raise exception 'Use only letters, numbers, dot and underscore. No spaces.';
    end if;
    if clean_username ~ '[._]$' or clean_username ~ '[._]{2}' then
      raise exception 'Dot and underscore cannot be together or at the end.';
    end if;
    if not p_allow_reserved and public.social_is_reserved_username(clean_username) then
      raise exception 'That username is reserved for Mamagist.';
    end if;
  end if;
end;
$$;

revoke all on function public.social_normalize_username(text) from public;
revoke all on function public.social_normalize_username(text) from anon;
revoke all on function public.social_normalize_username(text) from authenticated;
revoke all on function public.social_is_reserved_username(text) from public;
revoke all on function public.social_is_reserved_username(text) from anon;
revoke all on function public.social_is_reserved_username(text) from authenticated;
revoke all on function public.social_is_reserved_display_name(text) from public;
revoke all on function public.social_is_reserved_display_name(text) from anon;
revoke all on function public.social_is_reserved_display_name(text) from authenticated;
revoke all on function public.social_validate_public_identity(text, text, boolean) from public;
revoke all on function public.social_validate_public_identity(text, text, boolean) from anon;
revoke all on function public.social_validate_public_identity(text, text, boolean) from authenticated;

-- Availability is only a typing helper. The unique index is the final guard
-- when two mothers submit at the same time.
create or replace function public.social_username_available(p_username text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  clean_username text := public.social_normalize_username(p_username);
begin
  if me is null then
    raise exception 'Sign in first';
  end if;
  if clean_username is null
    or char_length(clean_username) < 3
    or char_length(clean_username) > 20
    or clean_username !~ '^[a-z][a-z0-9._]{1,18}[a-z0-9]$'
    or clean_username ~ '[._]{2}'
  then
    return 'invalid';
  end if;
  if public.social_is_reserved_username(clean_username)
    and not exists (
      select 1 from public.profiles
      where id = me and is_verified and lower(username) = clean_username
    )
  then
    return 'reserved';
  end if;
  if exists (
    select 1 from public.profiles
    where lower(username) = clean_username and id <> me
  ) then
    return 'taken';
  end if;
  return 'available';
end;
$$;

revoke all on function public.social_username_available(text) from public;
revoke all on function public.social_username_available(text) from anon;
grant execute on function public.social_username_available(text) to authenticated;

-- Public view now adds only username and verified badge to the safe fields.
-- Column order changes, so drop and recreate without CASCADE, then restore
-- the same security barrier, privacy conditions and grants.
drop view if exists public.social_public_profiles;

create view public.social_public_profiles
with (security_barrier = true) as
select
  p.id,
  p.display_name,
  p.username,
  p.is_verified,
  p.avatar_url,
  p.cover_url,
  p.bio,
  p.location
from public.profiles p
where p.community_consent_at is not null
  and auth.uid() is not null
  and not exists (
    select 1 from public.social_user_suspensions s where s.user_id = p.id
  )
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

-- Her own profile adds username, badge and her own username change time.
-- No other mother receives username_changed_at.
drop function if exists public.social_my_community_profile();
create function public.social_my_community_profile()
returns table (
  id uuid,
  display_name text,
  username text,
  is_verified boolean,
  username_changed_at timestamptz,
  avatar_url text,
  cover_url text,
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
    p.username,
    coalesce(p.is_verified, false),
    p.username_changed_at,
    p.avatar_url,
    p.cover_url,
    p.bio,
    p.location,
    p.community_consent_at
  from public.profiles p
  where p.id = auth.uid();
$$;

revoke all on function public.social_my_community_profile() from public;
revoke all on function public.social_my_community_profile() from anon;
grant execute on function public.social_my_community_profile() to authenticated;

-- New joining and username completion path. Existing joined mothers keep
-- consent time, posts, friends, chats and every field not sent by the form.
-- The form sends existing picture, bio and location back when she keeps them.
create or replace function public.social_join_community_v2(
  p_display_name text,
  p_username text,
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
  clean_name text := trim(coalesce(p_display_name, ''));
  clean_username text := public.social_normalize_username(p_username);
  current_row public.profiles%rowtype;
begin
  if me is null then
    raise exception 'Sign in first';
  end if;
  if clean_username is null then
    raise exception 'Choose a username.';
  end if;

  insert into public.profiles (id)
  values (me)
  on conflict (id) do nothing;

  select * into current_row
  from public.profiles
  where id = me
  for update;

  perform public.social_validate_public_identity(
    clean_name,
    clean_username,
    coalesce(current_row.is_verified, false)
  );

  if current_row.username is not null
    and lower(current_row.username) <> clean_username
    and current_row.username_changed_at is not null
    and current_row.username_changed_at > now() - interval '30 days'
  then
    raise exception 'Username can be changed once every 30 days. Next change is %.',
      to_char(current_row.username_changed_at + interval '30 days', 'DD Mon YYYY');
  end if;

  begin
    update public.profiles
    set display_name = clean_name,
        username = clean_username,
        username_changed_at = case
          when current_row.username is null
            or lower(current_row.username) <> clean_username
          then now()
          else current_row.username_changed_at
        end,
        avatar_url = p_avatar_url,
        bio = nullif(trim(coalesce(p_bio, '')), ''),
        location = nullif(trim(coalesce(p_location, '')), ''),
        community_consent_at = coalesce(community_consent_at, now())
    where id = me;
  exception
    when unique_violation then
      raise exception 'That username is already taken. Please choose another one.';
  end;
end;
$$;

revoke all on function public.social_join_community_v2(text, text, text, text, text) from public;
revoke all on function public.social_join_community_v2(text, text, text, text, text) from anon;
grant execute on function public.social_join_community_v2(text, text, text, text, text) to authenticated;

-- New Edit profile path. Badge is never a parameter. A joined mother must
-- keep a username. Before joining, username may stay empty until joining.
create or replace function public.social_save_my_public_profile_v3(
  p_display_name text,
  p_username text,
  p_avatar_url text,
  p_cover_url text,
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
  clean_name text := trim(coalesce(p_display_name, ''));
  clean_username text := public.social_normalize_username(p_username);
  current_row public.profiles%rowtype;
begin
  if me is null then
    raise exception 'Sign in first';
  end if;

  insert into public.profiles (id)
  values (me)
  on conflict (id) do nothing;

  select * into current_row
  from public.profiles
  where id = me
  for update;

  if current_row.community_consent_at is not null and clean_username is null then
    raise exception 'Choose a username.';
  end if;

  perform public.social_validate_public_identity(
    clean_name,
    clean_username,
    coalesce(current_row.is_verified, false)
  );

  if current_row.username is not null
    and clean_username is not null
    and lower(current_row.username) <> clean_username
    and current_row.username_changed_at is not null
    and current_row.username_changed_at > now() - interval '30 days'
  then
    raise exception 'Username can be changed once every 30 days. Next change is %.',
      to_char(current_row.username_changed_at + interval '30 days', 'DD Mon YYYY');
  end if;

  begin
    update public.profiles
    set display_name = clean_name,
        username = clean_username,
        username_changed_at = case
          when clean_username is not null
            and (
              current_row.username is null
              or lower(current_row.username) <> clean_username
            )
          then now()
          else current_row.username_changed_at
        end,
        avatar_url = p_avatar_url,
        cover_url = p_cover_url,
        bio = nullif(trim(coalesce(p_bio, '')), ''),
        location = nullif(trim(coalesce(p_location, '')), '')
    where id = me;
  exception
    when unique_violation then
      raise exception 'That username is already taken. Please choose another one.';
  end;
end;
$$;

revoke all on function public.social_save_my_public_profile_v3(text, text, text, text, text, text) from public;
revoke all on function public.social_save_my_public_profile_v3(text, text, text, text, text, text) from anon;
grant execute on function public.social_save_my_public_profile_v3(text, text, text, text, text, text) to authenticated;

-- Old frontend paths stay alive during deploy. They cannot set username or
-- badge, and reserved display names are now blocked there too. A verified
-- official account keeping its assigned display name is not blocked.
create or replace function public.social_join_community(p_display_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  clean_name text := trim(coalesce(p_display_name, ''));
  current_verified boolean := false;
begin
  if me is null then
    raise exception 'Sign in first';
  end if;
  select coalesce(is_verified, false) into current_verified
  from public.profiles where id = me;
  perform public.social_validate_public_identity(
    clean_name,
    null,
    coalesce(current_verified, false)
  );
  insert into public.profiles (id, display_name, community_consent_at)
  values (me, clean_name, now())
  on conflict (id) do update set
    display_name = excluded.display_name,
    community_consent_at = coalesce(
      public.profiles.community_consent_at,
      excluded.community_consent_at
    );
end;
$$;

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
  clean_name text := trim(coalesce(p_display_name, ''));
  current_verified boolean := false;
begin
  if me is null then
    raise exception 'Sign in first';
  end if;
  select coalesce(is_verified, false) into current_verified
  from public.profiles where id = me;
  perform public.social_validate_public_identity(
    clean_name,
    null,
    coalesce(current_verified, false)
  );
  insert into public.profiles (id, display_name, avatar_url, bio, location)
  values (me, clean_name, p_avatar_url, p_bio, p_location)
  on conflict (id) do update set
    display_name = excluded.display_name,
    avatar_url = excluded.avatar_url,
    bio = excluded.bio,
    location = excluded.location;
end;
$$;

create or replace function public.social_save_my_public_profile_v2(
  p_display_name text,
  p_avatar_url text,
  p_cover_url text,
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
  clean_name text := trim(coalesce(p_display_name, ''));
  current_verified boolean := false;
begin
  if me is null then
    raise exception 'Sign in first';
  end if;
  select coalesce(is_verified, false) into current_verified
  from public.profiles where id = me;
  perform public.social_validate_public_identity(
    clean_name,
    null,
    coalesce(current_verified, false)
  );
  insert into public.profiles (id, display_name, avatar_url, cover_url, bio, location)
  values (me, clean_name, p_avatar_url, p_cover_url, p_bio, p_location)
  on conflict (id) do update set
    display_name = excluded.display_name,
    avatar_url = excluded.avatar_url,
    cover_url = excluded.cover_url,
    bio = excluded.bio,
    location = excluded.location;
end;
$$;

revoke all on function public.social_join_community(text) from public;
revoke all on function public.social_join_community(text) from anon;
grant execute on function public.social_join_community(text) to authenticated;
revoke all on function public.social_save_my_public_profile(text, text, text, text) from public;
revoke all on function public.social_save_my_public_profile(text, text, text, text) from anon;
grant execute on function public.social_save_my_public_profile(text, text, text, text) to authenticated;
revoke all on function public.social_save_my_public_profile_v2(text, text, text, text, text) from public;
revoke all on function public.social_save_my_public_profile_v2(text, text, text, text, text) from anon;
grant execute on function public.social_save_my_public_profile_v2(text, text, text, text, text) to authenticated;

-- Admin-only official identity assignment. Later, Daniel signs in as admin
-- or uses service role in Supabase and calls this for the real Mamagist and
-- Debby account ids. Example shape only, with real ids supplied then:
--   select public.social_admin_assign_official_identity(
--     '<official-account-id>'::uuid, 'Mamagist', 'mamagist', true);
--   select public.social_admin_assign_official_identity(
--     '<debby-account-id>'::uuid, 'Debby', 'debby', true);
-- A normal mother calling this gets Admin only and changes nothing.
create or replace function public.social_admin_assign_official_identity(
  p_user_id uuid,
  p_display_name text,
  p_username text,
  p_is_verified boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_name text := trim(coalesce(p_display_name, ''));
  clean_username text := public.social_normalize_username(p_username);
begin
  if not public.social_is_community_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  if clean_username is null then
    raise exception 'Choose a username.';
  end if;
  perform public.social_validate_public_identity(clean_name, clean_username, true);

  begin
    update public.profiles
    set display_name = clean_name,
        username = clean_username,
        username_changed_at = now(),
        is_verified = coalesce(p_is_verified, false)
    where id = p_user_id;
  exception
    when unique_violation then
      raise exception 'That username is already taken. Please choose another one.';
  end;

  if not found then
    raise exception 'Profile not found';
  end if;
end;
$$;

revoke all on function public.social_admin_assign_official_identity(uuid, text, text, boolean) from public;
revoke all on function public.social_admin_assign_official_identity(uuid, text, text, boolean) from anon;
grant execute on function public.social_admin_assign_official_identity(uuid, text, text, boolean) to authenticated;

-- Admin report list adds username and badge for reporter and reported user.
-- Return type changes, so drop and recreate, then restore grants.
drop function if exists public.social_admin_reports();
create function public.social_admin_reports()
returns table (
  id uuid,
  reason text,
  status text,
  created_at timestamptz,
  reporter_id uuid,
  reporter_name text,
  reporter_username text,
  reporter_is_verified boolean,
  reporter_avatar_url text,
  reported_user_id uuid,
  reported_user_name text,
  reported_user_username text,
  reported_user_is_verified boolean,
  reported_user_avatar_url text,
  post_id uuid,
  post_body text,
  post_image_url text,
  comment_id uuid,
  comment_body text,
  content_hidden boolean,
  reported_user_blocked boolean,
  resolution_note text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.social_is_community_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  return query
  select
    r.id,
    r.reason,
    r.status,
    r.created_at,
    r.reporter_id,
    reporter.display_name,
    reporter.username,
    coalesce(reporter.is_verified, false),
    reporter.avatar_url,
    r.reported_user_id,
    reported.display_name,
    reported.username,
    coalesce(reported.is_verified, false),
    reported.avatar_url,
    r.post_id,
    p.body,
    p.image_url,
    r.comment_id,
    c.body,
    coalesce(p.admin_hidden_at is not null or c.admin_hidden_at is not null, false),
    exists (
      select 1 from public.social_user_suspensions s
      where s.user_id = r.reported_user_id
    ),
    r.resolution_note
  from public.social_reports r
  left join public.profiles reporter on reporter.id = r.reporter_id
  left join public.profiles reported on reported.id = r.reported_user_id
  left join public.social_posts p on p.id = r.post_id
  left join public.social_comments c on c.id = r.comment_id
  order by
    case when r.status = 'open' then 0 else 1 end,
    r.created_at desc
  limit 200;
end;
$$;

revoke all on function public.social_admin_reports() from public;
revoke all on function public.social_admin_reports() from anon;
grant execute on function public.social_admin_reports() to authenticated;

-- Restate the closed direct-table rule. RPCs above are the only normal-user
-- write path, and none accepts a badge value.
alter table public.profiles enable row level security;
revoke all on public.profiles from public;
revoke all on public.profiles from anon;
revoke all on public.profiles from authenticated;
grant all on public.profiles to service_role;
