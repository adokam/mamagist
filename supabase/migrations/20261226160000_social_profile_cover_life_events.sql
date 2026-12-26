-- Mamagist Community profile cover, life events and picture update posts.
-- Run once after 20261225170000, 20261225180000, 20261225190000 and
-- 20261226120000. Do not run old 20261126090000.
-- Public fields are only name, profile picture, cover picture, bio and
-- location when the mother added them. Private pregnancy data is not read.

alter table public.profiles
  add column if not exists cover_url text;

alter table public.social_posts
  add column if not exists kind text not null default 'post',
  add column if not exists life_event text;

alter table public.social_posts
  drop constraint if exists social_posts_kind_check;
alter table public.social_posts
  add constraint social_posts_kind_check
  check (kind in ('post', 'life_event', 'profile_picture', 'cover_photo'));

alter table public.social_posts
  drop constraint if exists social_posts_life_event_check;
alter table public.social_posts
  add constraint social_posts_life_event_check
  check (
    (kind = 'life_event' and life_event is not null and char_length(trim(life_event)) between 1 and 80)
    or (kind <> 'life_event' and life_event is null)
  );

-- Long posts with paragraphs. Existing shorter posts stay valid.
alter table public.social_posts
  drop constraint if exists social_posts_body_check;
alter table public.social_posts
  add constraint social_posts_body_check check (char_length(body) <= 10000);

-- PostgreSQL cannot insert cover_url before the existing bio column with
-- CREATE OR REPLACE VIEW, because that renames the existing fourth column.
-- No view, function or other database object in the prior migrations depends
-- on this view, so drop it without CASCADE and recreate it with the same
-- security barrier, privacy conditions and grants below.
drop view if exists public.social_public_profiles;

create view public.social_public_profiles
with (security_barrier = true) as
select
  p.id,
  p.display_name,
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

-- Return type changes, so replace the old own-profile function.
drop function if exists public.social_my_community_profile();
create function public.social_my_community_profile()
returns table (
  id uuid,
  display_name text,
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
  select p.id, p.display_name, p.avatar_url, p.cover_url, p.bio, p.location,
    p.community_consent_at
  from public.profiles p
  where p.id = auth.uid();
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
begin
  if me is null then
    raise exception 'Sign in first';
  end if;
  insert into public.profiles (id, display_name, avatar_url, cover_url, bio, location)
  values (me, p_display_name, p_avatar_url, p_cover_url, p_bio, p_location)
  on conflict (id) do update set
    display_name = excluded.display_name,
    avatar_url = excluded.avatar_url,
    cover_url = excluded.cover_url,
    bio = excluded.bio,
    location = excluded.location;
end;
$$;

revoke all on function public.social_my_community_profile() from public;
revoke all on function public.social_my_community_profile() from anon;
grant execute on function public.social_my_community_profile() to authenticated;
revoke all on function public.social_save_my_public_profile_v2(text, text, text, text, text) from public;
revoke all on function public.social_save_my_public_profile_v2(text, text, text, text, text) from anon;
grant execute on function public.social_save_my_public_profile_v2(text, text, text, text, text) to authenticated;

-- Accepted friends follow each other by default. This only fires on a new
-- acceptance. A later unfollow deletes only that follow row and keeps the
-- friendship. Existing accepted friendships are not backfilled, so an older
-- deliberate unfollow is not undone.
create or replace function public.social_follow_on_friend_accept()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'pending' and new.status = 'accepted' then
    insert into public.social_follows (follower_id, following_id)
    values
      (new.requester_id, new.addressee_id),
      (new.addressee_id, new.requester_id)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists social_follow_on_friend_accept on public.social_friendships;
create trigger social_follow_on_friend_accept
after update of status on public.social_friendships
for each row execute function public.social_follow_on_friend_accept();

revoke all on function public.social_follow_on_friend_accept() from public;
revoke all on function public.social_follow_on_friend_accept() from anon;
revoke all on function public.social_follow_on_friend_accept() from authenticated;
