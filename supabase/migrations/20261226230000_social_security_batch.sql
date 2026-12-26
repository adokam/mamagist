-- Mamagist gathered security batch.
-- Run once after 20261226220000_social_growth_invites_suggestions.sql.
-- Adds post audience, Close Friends, Mamagist helper role, audit history,
-- spam limits, safer circle discovery and image URL checks.
-- No existing post, friend, circle, chat, report or profile row is deleted.
-- Private pregnancy data and Debby chats are not read or exposed here.

alter table public.profiles
  add column if not exists default_post_audience text not null default 'public',
  add column if not exists default_audience_include_ids uuid[] not null default '{}',
  add column if not exists default_audience_exclude_ids uuid[] not null default '{}';

alter table public.profiles
  drop constraint if exists profiles_default_post_audience_check;
alter table public.profiles
  add constraint profiles_default_post_audience_check check (
    default_post_audience in ('public','friends','close_friends','only_me','include','exclude')
  );

alter table public.social_posts
  add column if not exists audience text not null default 'public',
  add column if not exists audience_include_ids uuid[] not null default '{}',
  add column if not exists audience_exclude_ids uuid[] not null default '{}';

alter table public.social_posts
  drop constraint if exists social_posts_audience_check;
alter table public.social_posts
  add constraint social_posts_audience_check check (
    audience in ('public','friends','close_friends','only_me','include','exclude')
  );

create index if not exists social_posts_audience_idx
  on public.social_posts (audience, created_at desc);

create table if not exists public.social_close_friends (
  owner_id uuid not null references auth.users(id) on delete cascade,
  friend_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, friend_id),
  check (owner_id <> friend_id)
);
create index if not exists social_close_friends_owner_idx
  on public.social_close_friends (owner_id, created_at desc);
alter table public.social_close_friends enable row level security;
revoke all on public.social_close_friends from public;
revoke all on public.social_close_friends from anon;
revoke all on public.social_close_friends from authenticated;
grant select, insert, delete on public.social_close_friends to authenticated;
grant all on public.social_close_friends to service_role;

create table if not exists public.social_admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_role text not null check (actor_role in ('admin','moderator')),
  action text not null check (char_length(action) between 1 and 80),
  target_type text not null check (char_length(target_type) between 1 and 40),
  target_id uuid,
  report_id uuid references public.social_reports(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists social_admin_audit_created_idx
  on public.social_admin_audit_log (created_at desc);
create index if not exists social_admin_audit_actor_idx
  on public.social_admin_audit_log (actor_id, created_at desc);
alter table public.social_admin_audit_log enable row level security;
revoke all on public.social_admin_audit_log from public;
revoke all on public.social_admin_audit_log from anon;
revoke all on public.social_admin_audit_log from authenticated;
grant all on public.social_admin_audit_log to service_role;

create table if not exists public.social_admin_settings (
  key text primary key check (char_length(key) between 1 and 80),
  value text check (value is null or char_length(value) <= 200),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.social_admin_settings enable row level security;
revoke all on public.social_admin_settings from public;
revoke all on public.social_admin_settings from anon;
revoke all on public.social_admin_settings from authenticated;
grant all on public.social_admin_settings to service_role;

alter table public.social_stories
  add column if not exists admin_hidden_at timestamptz,
  add column if not exists admin_hidden_by uuid references auth.users(id) on delete set null;

alter table public.social_reports
  add column if not exists story_id uuid references public.social_stories(id) on delete cascade;
alter table public.social_reports
  drop constraint if exists social_reports_target_check;
alter table public.social_reports
  add constraint social_reports_target_check check (
    reported_user_id is not null
    or post_id is not null
    or comment_id is not null
    or circle_id is not null
    or story_id is not null
  );
create index if not exists social_reports_story_idx
  on public.social_reports (story_id, created_at desc)
  where story_id is not null;

-- Role checks. Helper is moderator. Main admin keeps every power.
create or replace function public.social_is_community_helper()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'moderator'
  );
$$;

create or replace function public.social_is_community_moderator()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.social_is_community_admin() or public.social_is_community_helper();
$$;

create or replace function public.social_has_role(p_user uuid, p_role text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = p_user and role::text = p_role
  );
$$;

revoke all on function public.social_is_community_helper() from public;
revoke all on function public.social_is_community_helper() from anon;
grant execute on function public.social_is_community_helper() to authenticated;
revoke all on function public.social_is_community_moderator() from public;
revoke all on function public.social_is_community_moderator() from anon;
grant execute on function public.social_is_community_moderator() to authenticated;
revoke all on function public.social_has_role(uuid, text) from public;
revoke all on function public.social_has_role(uuid, text) from anon;
revoke all on function public.social_has_role(uuid, text) from authenticated;

-- Only Mamagist community-media pictures in the owner's own folder are valid
-- for new or changed image fields. Old rows are not rewritten by this file.
create or replace function public.social_valid_community_image_url(
  p_url text,
  p_owner uuid
)
returns boolean
language sql immutable set search_path = public
as $$
  select p_url is null or p_url ~ (
    '^https://rgmsaopxjmirvxslrtxk\.supabase\.co/storage/v1/object/public/community-media/'
    || p_owner::text
    || '/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp|gif|heic|heif)(\?.*)?$'
  );
$$;
revoke all on function public.social_valid_community_image_url(text, uuid) from public;
revoke all on function public.social_valid_community_image_url(text, uuid) from anon;
revoke all on function public.social_valid_community_image_url(text, uuid) from authenticated;

create or replace function public.social_validate_audience_people(
  p_owner uuid,
  p_audience text,
  p_include uuid[],
  p_exclude uuid[]
)
returns void
language plpgsql stable security definer set search_path = public
as $$
declare
  person uuid;
  people uuid[];
begin
  if p_audience not in ('public','friends','close_friends','only_me','include','exclude') then
    raise exception 'Choose who can see this post.';
  end if;
  if coalesce(array_length(p_include, 1), 0) > 200
     or coalesce(array_length(p_exclude, 1), 0) > 200 then
    raise exception 'Choose fewer people for this post.';
  end if;
  if p_audience = 'include' and coalesce(array_length(p_include, 1), 0) = 0 then
    raise exception 'Choose at least one friend, or choose another audience.';
  end if;
  if p_audience = 'exclude' and coalesce(array_length(p_exclude, 1), 0) = 0 then
    raise exception 'Choose who should not see this post, or choose another audience.';
  end if;
  if p_audience <> 'include' and coalesce(array_length(p_include, 1), 0) > 0 then
    raise exception 'Only show to list does not match this audience.';
  end if;
  if p_audience <> 'exclude' and coalesce(array_length(p_exclude, 1), 0) > 0 then
    raise exception 'Do not show to list does not match this audience.';
  end if;

  people := case when p_audience = 'include' then p_include
                 when p_audience = 'exclude' then p_exclude
                 else '{}'::uuid[] end;
  if (select count(*) from unnest(people)) <>
     (select count(distinct value) from unnest(people) as value) then
    raise exception 'Choose each friend once.';
  end if;
  foreach person in array people loop
    if person = p_owner
       or not public.social_are_friends(p_owner, person)
       or not public.social_has_community_consent(person)
       or public.social_is_blocked(p_owner, person) then
      raise exception 'Choose from your Mamagist friends.';
    end if;
  end loop;
end;
$$;
revoke all on function public.social_validate_audience_people(uuid, text, uuid[], uuid[]) from public;
revoke all on function public.social_validate_audience_people(uuid, text, uuid[], uuid[]) from anon;
revoke all on function public.social_validate_audience_people(uuid, text, uuid[], uuid[]) from authenticated;

-- Central audience check. Admin and helper do not pass here merely because
-- of role. Reported private content is returned only by report RPCs.
create or replace function public.social_post_visible_to(
  p_post_id uuid,
  p_viewer uuid,
  p_ignore_hidden boolean default false
)
returns boolean
language plpgsql stable security definer set search_path = public
as $$
declare
  post_row public.social_posts%rowtype;
begin
  if p_viewer is null or not public.social_has_community_consent(p_viewer) then
    return false;
  end if;
  select * into post_row from public.social_posts where id = p_post_id;
  if not found then return false; end if;
  if public.social_is_blocked(p_viewer, post_row.user_id) then return false; end if;
  if not p_ignore_hidden and post_row.admin_hidden_at is not null
     and post_row.user_id <> p_viewer then return false; end if;

  if post_row.circle_id is not null then
    if not public.social_is_circle_member(post_row.circle_id, p_viewer) then
      return false;
    end if;
  elsif post_row.user_id <> p_viewer and not exists (
    select 1 from public.social_posts original
    where original.id = post_row.shared_from_post_id and original.user_id = p_viewer
  ) then
    if post_row.audience = 'friends' then
      if not public.social_are_friends(post_row.user_id, p_viewer) then return false; end if;
    elsif post_row.audience = 'close_friends' then
      if not exists (
        select 1 from public.social_close_friends
        where owner_id = post_row.user_id and friend_id = p_viewer
      ) then return false; end if;
    elsif post_row.audience = 'only_me' then
      return false;
    elsif post_row.audience = 'include' then
      if not (p_viewer = any(post_row.audience_include_ids)) then return false; end if;
    elsif post_row.audience = 'exclude' then
      if p_viewer = any(post_row.audience_exclude_ids) then return false; end if;
    elsif post_row.audience <> 'public' then
      return false;
    end if;
  end if;

  if post_row.shared_from_post_id is not null then
    return public.social_post_visible_to(post_row.shared_from_post_id, p_viewer, p_ignore_hidden);
  end if;
  return true;
end;
$$;
revoke all on function public.social_post_visible_to(uuid, uuid, boolean) from public;
revoke all on function public.social_post_visible_to(uuid, uuid, boolean) from anon;
grant execute on function public.social_post_visible_to(uuid, uuid, boolean) to authenticated;

-- Validate direct post writes. Circle posts are fixed to circle members.
-- Shared posts cannot widen the original audience.
create or replace function public.social_validate_post_write()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  original public.social_posts%rowtype;
begin
  if tg_op = 'INSERT' then
    if new.image_url is not null
       and not public.social_valid_community_image_url(new.image_url, new.user_id) then
      raise exception 'Use a picture uploaded inside Mamagist.';
    end if;
  elsif new.image_url is distinct from old.image_url
        and new.image_url is not null
        and not public.social_valid_community_image_url(new.image_url, new.user_id) then
    raise exception 'Use a picture uploaded inside Mamagist.';
  end if;

  if new.circle_id is not null then
    new.audience := 'public';
    new.audience_include_ids := '{}';
    new.audience_exclude_ids := '{}';
  else
    new.audience_include_ids := coalesce(new.audience_include_ids, '{}');
    new.audience_exclude_ids := coalesce(new.audience_exclude_ids, '{}');
    perform public.social_validate_audience_people(
      new.user_id, new.audience, new.audience_include_ids, new.audience_exclude_ids
    );
  end if;

  if new.shared_from_post_id is not null then
    select * into original from public.social_posts where id = new.shared_from_post_id;
    if not found or not public.social_post_visible_to(original.id, new.user_id, false) then
      raise exception 'This post is no longer available to share.';
    end if;
    if original.circle_id is not null and new.circle_id is distinct from original.circle_id then
      raise exception 'A circle post can only be shared inside its circle.';
    end if;
    if new.circle_id is null and original.circle_id is null
       and original.audience <> 'public' then
      -- Copy the exact original audience. The outer audience cannot widen it.
      new.audience := original.audience;
      new.audience_include_ids := original.audience_include_ids;
      new.audience_exclude_ids := original.audience_exclude_ids;
      if original.user_id <> new.user_id and new.audience in ('include','exclude') then
        -- The list belongs to the original author. Validate it for that
        -- author, because those people may not be friends of the sharer.
        perform public.social_validate_audience_people(
          original.user_id, new.audience, new.audience_include_ids, new.audience_exclude_ids
        );
      end if;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists social_validate_post_write_trigger on public.social_posts;
create trigger social_validate_post_write_trigger
before insert or update of audience, audience_include_ids, audience_exclude_ids,
  image_url, circle_id, shared_from_post_id, user_id
on public.social_posts
for each row execute function public.social_validate_post_write();

create or replace function public.social_validate_story_write()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.image_url is not null
     and not public.social_valid_community_image_url(new.image_url, new.user_id) then
    raise exception 'Use a picture uploaded inside Mamagist.';
  end if;
  return new;
end;
$$;
drop trigger if exists social_validate_story_write_trigger on public.social_stories;
create trigger social_validate_story_write_trigger
before insert or update of image_url, user_id on public.social_stories
for each row execute function public.social_validate_story_write();

create or replace function public.social_validate_circle_write()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.image_url is not null and (
       (new.created_by is not null
        and not public.social_valid_community_image_url(new.image_url, new.created_by))
       or (new.created_by is null and new.image_url !~
         '^https://rgmsaopxjmirvxslrtxk\.supabase\.co/storage/v1/object/public/community-media/[0-9a-f-]{36}/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp|gif|heic|heif)(\?.*)?$')
     ) then
    raise exception 'Use a picture uploaded inside Mamagist.';
  end if;
  return new;
end;
$$;
drop trigger if exists social_validate_circle_write_trigger on public.social_circles;
create trigger social_validate_circle_write_trigger
before insert or update of image_url, created_by on public.social_circles
for each row execute function public.social_validate_circle_write();

-- Profile picture and cover validation when those fields change. This
-- protects old and new save RPC paths without rewriting old valid values.
create or replace function public.social_validate_profile_images()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.avatar_url is distinct from old.avatar_url
     and new.avatar_url is not null
     and not public.social_valid_community_image_url(new.avatar_url, new.id) then
    raise exception 'Use a profile picture uploaded inside Mamagist.';
  end if;
  if new.cover_url is distinct from old.cover_url
     and new.cover_url is not null
     and not public.social_valid_community_image_url(new.cover_url, new.id) then
    raise exception 'Use a cover picture uploaded inside Mamagist.';
  end if;
  return new;
end;
$$;
drop trigger if exists social_validate_profile_images_trigger on public.profiles;
create trigger social_validate_profile_images_trigger
before update of avatar_url, cover_url on public.profiles
for each row execute function public.social_validate_profile_images();

-- Close Friends: own list only, accepted friends only.
drop policy if exists "own close friends read" on public.social_close_friends;
create policy "own close friends read" on public.social_close_friends
for select to authenticated using (
  owner_id = auth.uid() and public.social_has_community_consent(auth.uid())
);
drop policy if exists "own close friends add" on public.social_close_friends;
create policy "own close friends add" on public.social_close_friends
for insert to authenticated with check (
  owner_id = auth.uid()
  and public.social_has_community_consent(auth.uid())
  and public.social_are_friends(auth.uid(), friend_id)
  and not public.social_is_blocked(auth.uid(), friend_id)
);
drop policy if exists "own close friends remove" on public.social_close_friends;
create policy "own close friends remove" on public.social_close_friends
for delete to authenticated using (owner_id = auth.uid());

create or replace function public.social_set_close_friend(
  p_friend_id uuid,
  p_is_close boolean
)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null or not public.social_has_community_consent(auth.uid()) then
    raise exception 'Join Community first.';
  end if;
  if p_is_close then
    if not public.social_are_friends(auth.uid(), p_friend_id)
       or public.social_is_blocked(auth.uid(), p_friend_id) then
      raise exception 'Choose from your Mamagist friends.';
    end if;
    if (select count(*) from public.social_close_friends where owner_id = auth.uid()) >= 200 then
      raise exception 'Your Close Friends list is full.';
    end if;
    insert into public.social_close_friends(owner_id, friend_id)
    values (auth.uid(), p_friend_id) on conflict do nothing;
  else
    delete from public.social_close_friends
    where owner_id = auth.uid() and friend_id = p_friend_id;
  end if;
end;
$$;
revoke all on function public.social_set_close_friend(uuid, boolean) from public;
revoke all on function public.social_set_close_friend(uuid, boolean) from anon;
grant execute on function public.social_set_close_friend(uuid, boolean) to authenticated;

create or replace function public.social_set_default_audience(
  p_audience text,
  p_include_ids uuid[] default '{}',
  p_exclude_ids uuid[] default '{}'
)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null or not public.social_has_community_consent(auth.uid()) then
    raise exception 'Join Community first.';
  end if;
  perform public.social_validate_audience_people(
    auth.uid(), p_audience, coalesce(p_include_ids,'{}'), coalesce(p_exclude_ids,'{}')
  );
  update public.profiles
  set default_post_audience = p_audience,
      default_audience_include_ids = coalesce(p_include_ids,'{}'),
      default_audience_exclude_ids = coalesce(p_exclude_ids,'{}')
  where id = auth.uid();
end;
$$;
revoke all on function public.social_set_default_audience(text, uuid[], uuid[]) from public;
revoke all on function public.social_set_default_audience(text, uuid[], uuid[]) from anon;
grant execute on function public.social_set_default_audience(text, uuid[], uuid[]) to authenticated;

-- Audience policies. A mother outside the audience cannot read or act on
-- the post through comments, likes, reactions, saved posts or hiding.
drop policy if exists "Joined mothers can read feed and member circle posts" on public.social_posts;
create policy "Joined mothers can read feed and member circle posts"
  on public.social_posts for select to authenticated using (
    public.social_post_visible_to(id, auth.uid(), false)
  );
drop policy if exists "Joined mother can post as herself" on public.social_posts;
create policy "Joined mother can post as herself"
  on public.social_posts for insert to authenticated with check (
    auth.uid() = user_id
    and public.social_has_community_consent(auth.uid())
    and (circle_id is null or public.social_is_circle_member(circle_id, auth.uid()))
    and (shared_from_post_id is null
      or public.social_post_visible_to(shared_from_post_id, auth.uid(), false))
    and admin_hidden_at is null and admin_hidden_by is null
  );
drop policy if exists "Owner can update post" on public.social_posts;
create policy "Owner can update post"
  on public.social_posts for update to authenticated using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (circle_id is null or public.social_is_circle_member(circle_id, auth.uid()))
  );

create or replace function public.social_guard_post_update()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then return new; end if;
  if new.user_id is distinct from old.user_id
     or new.circle_id is distinct from old.circle_id
     or new.shared_from_post_id is distinct from old.shared_from_post_id
     or new.created_at is distinct from old.created_at then
    raise exception 'This part of a post cannot change.';
  end if;
  if (new.admin_hidden_at is distinct from old.admin_hidden_at
      or new.admin_hidden_by is distinct from old.admin_hidden_by)
     and not public.social_is_community_moderator()
     and not (old.circle_id is not null and public.social_can_moderate_circle(old.circle_id)) then
    raise exception 'Only Mamagist admin or helper can hide this post.';
  end if;
  return new;
end;
$$;
revoke all on function public.social_guard_post_update() from public;
revoke all on function public.social_guard_post_update() from anon;
revoke all on function public.social_guard_post_update() from authenticated;
drop trigger if exists social_guard_post_update_trigger on public.social_posts;
create trigger social_guard_post_update_trigger
before update on public.social_posts
for each row execute function public.social_guard_post_update();

drop policy if exists "Joined mothers can read comments" on public.social_comments;
create policy "Joined mothers can read comments"
  on public.social_comments for select to authenticated using (
    public.social_post_visible_to(post_id, auth.uid(), false)
    and not public.social_is_blocked(auth.uid(), user_id)
    and (admin_hidden_at is null or user_id = auth.uid())
  );
drop policy if exists "Joined mother can comment as herself" on public.social_comments;
create policy "Joined mother can comment as herself"
  on public.social_comments for insert to authenticated with check (
    auth.uid() = user_id
    and public.social_post_visible_to(post_id, auth.uid(), false)
    and admin_hidden_at is null and admin_hidden_by is null
    and (parent_comment_id is null or exists (
      select 1 from public.social_comments parent
      where parent.id = parent_comment_id
        and parent.post_id = post_id
        and parent.parent_comment_id is null
        and parent.admin_hidden_at is null
        and not public.social_is_blocked(auth.uid(), parent.user_id)
    ))
  );

drop policy if exists "Joined mothers can read likes" on public.social_likes;
create policy "Joined mothers can read likes"
  on public.social_likes for select to authenticated using (
    public.social_post_visible_to(post_id, auth.uid(), false)
    and not public.social_is_blocked(auth.uid(), user_id)
  );
drop policy if exists "Joined mother can like as herself" on public.social_likes;
create policy "Joined mother can like as herself"
  on public.social_likes for insert to authenticated with check (
    auth.uid() = user_id
    and public.social_post_visible_to(post_id, auth.uid(), false)
  );

drop policy if exists "Joined mothers can read comment reactions" on public.social_comment_reactions;
create policy "Joined mothers can read comment reactions"
  on public.social_comment_reactions for select to authenticated using (
    not public.social_is_blocked(auth.uid(), user_id)
    and exists (
      select 1 from public.social_comments c
      where c.id = comment_id
        and public.social_post_visible_to(c.post_id, auth.uid(), false)
        and not public.social_is_blocked(auth.uid(), c.user_id)
        and (c.admin_hidden_at is null or c.user_id = auth.uid())
    )
  );
drop policy if exists "Joined mother can react as herself" on public.social_comment_reactions;
create policy "Joined mother can react as herself"
  on public.social_comment_reactions for insert to authenticated with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.social_comments c
      where c.id = comment_id
        and c.admin_hidden_at is null
        and public.social_post_visible_to(c.post_id, auth.uid(), false)
        and not public.social_is_blocked(auth.uid(), c.user_id)
    )
  );
drop policy if exists "Mother can change own comment reaction" on public.social_comment_reactions;
create policy "Mother can change own comment reaction"
  on public.social_comment_reactions for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.social_comments c
      where c.id = comment_id
        and c.admin_hidden_at is null
        and public.social_post_visible_to(c.post_id, auth.uid(), false)
    )
  );

drop policy if exists "Mother can read own saved posts" on public.social_saved_posts;
create policy "Mother can read own saved posts"
  on public.social_saved_posts for select to authenticated using (
    auth.uid() = user_id
    and public.social_post_visible_to(post_id, auth.uid(), false)
  );
drop policy if exists "Mother can save post herself" on public.social_saved_posts;
create policy "Mother can save post herself"
  on public.social_saved_posts for insert to authenticated with check (
    auth.uid() = user_id
    and public.social_post_visible_to(post_id, auth.uid(), false)
  );
drop policy if exists "Mother can hide post herself" on public.social_hidden_posts;
create policy "Mother can hide post herself"
  on public.social_hidden_posts for insert to authenticated with check (
    auth.uid() = user_id
    and public.social_post_visible_to(post_id, auth.uid(), false)
  );

drop policy if exists "Joined mothers can read active stories" on public.social_stories;
create policy "Joined mothers can read active stories"
  on public.social_stories for select to authenticated using (
    expires_at > now()
    and public.social_has_community_consent(auth.uid())
    and not public.social_is_blocked(auth.uid(), user_id)
    and (admin_hidden_at is null or user_id = auth.uid())
  );
drop policy if exists "Joined mother can add own story" on public.social_stories;
create policy "Joined mother can add own story"
  on public.social_stories for insert to authenticated with check (
    auth.uid() = user_id
    and public.social_has_community_consent(auth.uid())
    and admin_hidden_at is null and admin_hidden_by is null
  );

-- Circle discovery is for joined, non-suspended mothers only.
drop policy if exists "Signed in mothers can read circles" on public.social_circles;
create policy "Signed in mothers can read circles"
  on public.social_circles for select to authenticated using (
    public.social_has_community_consent(auth.uid())
  );
drop policy if exists "Signed in mothers can read circle members" on public.social_circle_members;
create policy "Signed in mothers can read circle members"
  on public.social_circle_members for select to authenticated using (
    public.social_has_community_consent(auth.uid())
    and (user_id = auth.uid() or not public.social_is_blocked(auth.uid(), user_id))
  );

-- A notification about a post disappears if she is no longer in audience.
drop policy if exists "Mother can read own notifications" on public.social_notifications;
create policy "Mother can read own notifications"
  on public.social_notifications for select to authenticated using (
    auth.uid() = user_id
    and (post_id is null or kind = 'report_answer'
      or public.social_post_visible_to(post_id, auth.uid(), false))
  );

-- Reports must point at content she can see, or a joined mother or circle.
drop policy if exists "Mother can report as herself" on public.social_reports;
create policy "Mother can report as herself"
  on public.social_reports for insert to authenticated with check (
    auth.uid() = reporter_id
    and public.social_has_community_consent(auth.uid())
    and status = 'open'
    and (reported_user_id is null or reported_user_id <> auth.uid())
    and (post_id is null or public.social_post_visible_to(post_id, auth.uid(), false))
    and (comment_id is null or exists (
      select 1 from public.social_comments c
      where c.id = comment_id
        and public.social_post_visible_to(c.post_id, auth.uid(), false)
    ))
    and (story_id is null or exists (
      select 1 from public.social_stories s
      where s.id = story_id and s.expires_at > now()
        and s.admin_hidden_at is null
        and not public.social_is_blocked(auth.uid(), s.user_id)
    ))
    and (circle_id is null or exists (
      select 1 from public.social_circles c where c.id = circle_id
    ))
  );
-- Direct report read/update stays admin only. Helper uses report RPCs only.
drop policy if exists "Admin can read community reports" on public.social_reports;
create policy "Admin can read community reports"
  on public.social_reports for select to authenticated
  using (public.social_is_community_admin());
drop policy if exists "Admin can update community reports" on public.social_reports;
create policy "Admin can update community reports"
  on public.social_reports for update to authenticated
  using (public.social_is_community_admin())
  with check (public.social_is_community_admin());

-- Declined friend request cooldown history. No mother can read this table.
create table if not exists public.social_friend_request_history (
  requester_id uuid not null references auth.users(id) on delete cascade,
  addressee_id uuid not null references auth.users(id) on delete cascade,
  declined_at timestamptz not null default now(),
  primary key (requester_id, addressee_id)
);
alter table public.social_friend_request_history enable row level security;
revoke all on public.social_friend_request_history from public;
revoke all on public.social_friend_request_history from anon;
revoke all on public.social_friend_request_history from authenticated;
grant all on public.social_friend_request_history to service_role;

create or replace function public.social_record_declined_request()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if old.status = 'pending' and new.status = 'declined' then
    insert into public.social_friend_request_history(requester_id, addressee_id, declined_at)
    values (old.requester_id, old.addressee_id, now())
    on conflict (requester_id, addressee_id)
    do update set declined_at = excluded.declined_at;
  end if;
  return new;
end;
$$;
revoke all on function public.social_record_declined_request() from public;
revoke all on function public.social_record_declined_request() from anon;
revoke all on function public.social_record_declined_request() from authenticated;
drop trigger if exists social_record_declined_request_trigger on public.social_friendships;
create trigger social_record_declined_request_trigger
after update of status on public.social_friendships
for each row execute function public.social_record_declined_request();

-- Spam limits. Friendly plain errors only. Main admin is exempt so official
-- posting cannot lock itself out. Service role and migration inserts with
-- no signed-in user are exempt. Limits count rows still present, which is
-- enough to slow abuse without storing extra private content copies.
create or replace function public.social_spam_limit()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  actor uuid := auth.uid();
  recent_count bigint;
begin
  if actor is null or public.social_is_community_admin() then
    return new;
  end if;

  if tg_table_name = 'social_posts' then
    select count(*) into recent_count from public.social_posts
    where user_id = actor and created_at > now() - interval '1 hour';
    if recent_count >= 10 then
      raise exception 'You are posting very fast. Please wait a little and try again.';
    end if;
    select count(*) into recent_count from public.social_posts
    where user_id = actor and created_at > now() - interval '1 day';
    if recent_count >= 30 then
      raise exception 'You have posted many times today. Please wait and try again tomorrow.';
    end if;
    if char_length(trim(coalesce(new.body, ''))) > 0 and exists (
      select 1 from public.social_posts
      where user_id = actor and body = new.body
        and image_url is not distinct from new.image_url
        and circle_id is not distinct from new.circle_id
        and created_at > now() - interval '10 minutes'
    ) then
      raise exception 'This post was just sent. Please wait a little before sending it again.';
    end if;

  elsif tg_table_name = 'social_comments' then
    select count(*) into recent_count from public.social_comments
    where user_id = actor and created_at > now() - interval '1 hour';
    if recent_count >= 30 then
      raise exception 'You are commenting very fast. Please wait a little and try again.';
    end if;
    select count(*) into recent_count from public.social_comments
    where user_id = actor and created_at > now() - interval '1 day';
    if recent_count >= 100 then
      raise exception 'You have commented many times today. Please wait and try again tomorrow.';
    end if;
    if exists (
      select 1 from public.social_comments
      where user_id = actor and post_id = new.post_id and body = new.body
        and created_at > now() - interval '5 minutes'
    ) then
      raise exception 'This comment was just sent. Please wait a little before sending it again.';
    end if;

  elsif tg_table_name = 'social_friendships' then
    if exists (
      select 1 from public.social_friend_request_history
      where requester_id = actor and addressee_id = new.addressee_id
        and declined_at > now() - interval '7 days'
    ) then
      raise exception 'This mother did not accept the last request. Please wait before asking again.';
    end if;
    select count(*) into recent_count from public.social_friendships
    where requester_id = actor and created_at > now() - interval '1 hour';
    if recent_count >= 10 then
      raise exception 'You are sending friend requests very fast. Please wait a little and try again.';
    end if;
    select count(*) into recent_count from public.social_friendships
    where requester_id = actor and created_at > now() - interval '1 day';
    if recent_count >= 30 then
      raise exception 'You have sent many friend requests today. Please wait and try again tomorrow.';
    end if;

  elsif tg_table_name = 'social_follows' then
    select count(*) into recent_count from public.social_follows
    where follower_id = actor and created_at > now() - interval '1 day';
    if recent_count >= 100 then
      raise exception 'You have followed many mothers today. Please wait and try again tomorrow.';
    end if;

  elsif tg_table_name = 'social_messages' then
    select count(*) into recent_count from public.social_messages
    where sender_id = actor and created_at > now() - interval '1 hour';
    if recent_count >= 120 then
      raise exception 'You are sending messages very fast. Please wait a little and try again.';
    end if;
    select count(*) into recent_count from public.social_messages
    where sender_id = actor and created_at > now() - interval '1 day';
    if recent_count >= 500 then
      raise exception 'You have sent many messages today. Please wait and try again tomorrow.';
    end if;
    if char_length(trim(new.body)) >= 40 and exists (
      select 1 from public.social_messages
      where sender_id = actor and conversation_id = new.conversation_id
        and body = new.body and created_at > now() - interval '2 minutes'
    ) then
      raise exception 'This message was just sent. Please wait a little before sending it again.';
    end if;

  elsif tg_table_name = 'social_reports' then
    select count(*) into recent_count from public.social_reports
    where reporter_id = actor and created_at > now() - interval '1 day';
    if recent_count >= 20 then
      raise exception 'You have sent many reports today. Please wait and try again tomorrow.';
    end if;
    if exists (
      select 1 from public.social_reports
      where reporter_id = actor and status = 'open' and reason = new.reason
        and reported_user_id is not distinct from new.reported_user_id
        and post_id is not distinct from new.post_id
        and comment_id is not distinct from new.comment_id
        and circle_id is not distinct from new.circle_id
        and story_id is not distinct from new.story_id
    ) then
      raise exception 'You already reported this. Mamagist will check it.';
    end if;

  elsif tg_table_name = 'social_circles' then
    if new.created_by is not null then
      select count(*) into recent_count from public.social_circles
      where created_by = actor and created_at > now() - interval '1 day';
      if recent_count >= 3 then
        raise exception 'You have created many circles today. Please wait and try again tomorrow.';
      end if;
    end if;

  elsif tg_table_name = 'social_stories' then
    select count(*) into recent_count from public.social_stories
    where user_id = actor and created_at > now() - interval '1 day';
    if recent_count >= 20 then
      raise exception 'You have added many stories today. Please wait and try again tomorrow.';
    end if;

  elsif tg_table_name = 'social_circle_members' then
    select count(*) into recent_count from public.social_circle_members
    where user_id = actor and joined_at > now() - interval '1 day';
    if recent_count >= 50 then
      raise exception 'You have joined many circles today. Please wait and try again tomorrow.';
    end if;

  elsif tg_table_name = 'social_likes' then
    select count(*) into recent_count from public.social_likes
    where user_id = actor and created_at > now() - interval '1 day';
    if recent_count >= 500 then
      raise exception 'Please slow down a little and try again later.';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.social_spam_limit() from public;
revoke all on function public.social_spam_limit() from anon;
revoke all on function public.social_spam_limit() from authenticated;

drop trigger if exists social_spam_posts on public.social_posts;
create trigger social_spam_posts before insert on public.social_posts
for each row execute function public.social_spam_limit();
drop trigger if exists social_spam_comments on public.social_comments;
create trigger social_spam_comments before insert on public.social_comments
for each row execute function public.social_spam_limit();
drop trigger if exists social_spam_friendships on public.social_friendships;
create trigger social_spam_friendships before insert on public.social_friendships
for each row execute function public.social_spam_limit();
drop trigger if exists social_spam_follows on public.social_follows;
create trigger social_spam_follows before insert on public.social_follows
for each row execute function public.social_spam_limit();
drop trigger if exists social_spam_messages on public.social_messages;
create trigger social_spam_messages before insert on public.social_messages
for each row execute function public.social_spam_limit();
drop trigger if exists social_spam_reports on public.social_reports;
create trigger social_spam_reports before insert on public.social_reports
for each row execute function public.social_spam_limit();
drop trigger if exists social_spam_circles on public.social_circles;
create trigger social_spam_circles before insert on public.social_circles
for each row execute function public.social_spam_limit();
drop trigger if exists social_spam_stories on public.social_stories;
create trigger social_spam_stories before insert on public.social_stories
for each row execute function public.social_spam_limit();
drop trigger if exists social_spam_circle_members on public.social_circle_members;
create trigger social_spam_circle_members before insert on public.social_circle_members
for each row execute function public.social_spam_limit();
drop trigger if exists social_spam_likes on public.social_likes;
create trigger social_spam_likes before insert on public.social_likes
for each row execute function public.social_spam_limit();

-- Audit history. No post words, comment words, chat words or private
-- pregnancy detail is copied into this log.
create or replace function public.social_write_audit(
  p_action text,
  p_target_type text,
  p_target_id uuid,
  p_report_id uuid default null
)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;
  if public.social_is_community_admin() then
    insert into public.social_admin_audit_log(actor_id, actor_role, action, target_type, target_id, report_id)
    values (auth.uid(), 'admin', p_action, p_target_type, p_target_id, p_report_id);
  elsif public.social_is_community_helper() then
    insert into public.social_admin_audit_log(actor_id, actor_role, action, target_type, target_id, report_id)
    values (auth.uid(), 'moderator', p_action, p_target_type, p_target_id, p_report_id);
  end if;
end;
$$;
revoke all on function public.social_write_audit(text, text, uuid, uuid) from public;
revoke all on function public.social_write_audit(text, text, uuid, uuid) from anon;
revoke all on function public.social_write_audit(text, text, uuid, uuid) from authenticated;

-- Own profile now also returns her own default audience. Nobody else
-- receives these fields.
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
  community_consent_at timestamptz,
  default_post_audience text,
  default_audience_include_ids uuid[],
  default_audience_exclude_ids uuid[]
)
language sql stable security definer set search_path = public
as $$
  select
    p.id, p.display_name, p.username, coalesce(p.is_verified, false),
    p.username_changed_at, p.avatar_url, p.cover_url, p.bio, p.location,
    p.community_consent_at, p.default_post_audience,
    p.default_audience_include_ids, p.default_audience_exclude_ids
  from public.profiles p
  where p.id = auth.uid();
$$;
revoke all on function public.social_my_community_profile() from public;
revoke all on function public.social_my_community_profile() from anon;
grant execute on function public.social_my_community_profile() to authenticated;

-- Reports for main admin and Mamagist helper. This RPC is the only place
-- admin or helper can read reported limited-audience content. A report
-- about the main admin waits for main admin. Helper sees no content for
-- that report and cannot act on it.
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
  circle_id uuid,
  circle_name text,
  story_id uuid,
  story_caption text,
  story_image_url text,
  audience text,
  waiting_for_admin boolean,
  can_act boolean,
  content_hidden boolean,
  reported_user_blocked boolean,
  resolution_note text
)
language plpgsql stable security definer set search_path = public
as $$
declare
  viewer_is_admin boolean := public.social_is_community_admin();
begin
  if not viewer_is_admin and not public.social_is_community_helper() then
    raise exception 'Admin or helper only' using errcode = '42501';
  end if;
  return query
  select
    r.id, r.reason, r.status, r.created_at,
    r.reporter_id, reporter.display_name, reporter.username,
    coalesce(reporter.is_verified, false), reporter.avatar_url,
    r.reported_user_id, reported.display_name, reported.username,
    coalesce(reported.is_verified, false), reported.avatar_url,
    r.post_id,
    case when waiting then null else p.body end,
    case when waiting then null else p.image_url end,
    r.comment_id,
    case when waiting then null else c.body end,
    r.circle_id, circle_row.name,
    r.story_id,
    case when waiting then null else s.caption end,
    case when waiting then null else s.image_url end,
    p.audience,
    waiting,
    viewer_is_admin or not waiting,
    coalesce(p.admin_hidden_at is not null or c.admin_hidden_at is not null
      or s.admin_hidden_at is not null, false),
    case when viewer_is_admin then exists (
      select 1 from public.social_user_suspensions sus
      where sus.user_id = r.reported_user_id
    ) else false end,
    r.resolution_note
  from public.social_reports r
  left join public.profiles reporter on reporter.id = r.reporter_id
  left join public.profiles reported on reported.id = r.reported_user_id
  left join public.social_posts p on p.id = r.post_id
  left join public.social_comments c on c.id = r.comment_id
  left join public.social_circles circle_row on circle_row.id = r.circle_id
  left join public.social_stories s on s.id = r.story_id
  cross join lateral (
    select (
      not viewer_is_admin and (
        public.social_has_role(r.reported_user_id, 'admin')
        or public.social_has_role(p.user_id, 'admin')
        or public.social_has_role(c.user_id, 'admin')
        or public.social_has_role(s.user_id, 'admin')
      )
    ) as waiting
  ) w
  order by case when r.status = 'open' then 0 else 1 end, r.created_at desc
  limit 200;
end;
$$;
revoke all on function public.social_admin_reports() from public;
revoke all on function public.social_admin_reports() from anon;
grant execute on function public.social_admin_reports() to authenticated;

create or replace function public.social_admin_act_report(
  p_report_id uuid,
  p_action text,
  p_note text default null
)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  actor_is_admin boolean := public.social_is_community_admin();
  report_row public.social_reports%rowtype;
  target_owner uuid;
  next_status text;
  answer text;
  target_type text := 'report';
  target_id uuid := p_report_id;
begin
  if not actor_is_admin and not public.social_is_community_helper() then
    raise exception 'Admin or helper only' using errcode = '42501';
  end if;
  if p_action not in ('resolve', 'dismiss', 'hide_content', 'block_user') then
    raise exception 'Unknown report action';
  end if;
  if p_action = 'block_user' and not actor_is_admin then
    raise exception 'Only main admin can block an account.' using errcode = '42501';
  end if;

  select * into report_row from public.social_reports
  where id = p_report_id for update;
  if not found then raise exception 'Report not found'; end if;

  select coalesce(
    report_row.reported_user_id,
    (select user_id from public.social_posts where id = report_row.post_id),
    (select user_id from public.social_comments where id = report_row.comment_id),
    (select user_id from public.social_stories where id = report_row.story_id)
  ) into target_owner;
  if not actor_is_admin and public.social_has_role(target_owner, 'admin') then
    raise exception 'This report is waiting for main admin.' using errcode = '42501';
  end if;
  if not actor_is_admin and (report_row.reporter_id = me or target_owner = me) then
    raise exception 'Another helper or main admin must check this report.' using errcode = '42501';
  end if;

  if p_action = 'hide_content' then
    if report_row.post_id is null and report_row.comment_id is null
       and report_row.story_id is null then
      raise exception 'This report has no post, comment or story to hide';
    end if;
    update public.social_posts
    set admin_hidden_at = now(), admin_hidden_by = me
    where id = report_row.post_id;
    update public.social_comments
    set admin_hidden_at = now(), admin_hidden_by = me
    where id = report_row.comment_id;
    update public.social_stories
    set admin_hidden_at = now(), admin_hidden_by = me
    where id = report_row.story_id;
    target_type := case when report_row.post_id is not null then 'post'
                        when report_row.comment_id is not null then 'comment'
                        else 'story' end;
    target_id := coalesce(report_row.post_id, report_row.comment_id, report_row.story_id);
    next_status := 'resolved';
    answer := 'Thank you. We checked your report and hid the content.';
  elsif p_action = 'block_user' then
    if report_row.reported_user_id is null then
      raise exception 'This report has no user to block';
    end if;
    if report_row.reported_user_id = me then
      raise exception 'You cannot block yourself';
    end if;
    if public.social_has_role(report_row.reported_user_id, 'admin') then
      raise exception 'An admin cannot be blocked here';
    end if;
    insert into public.social_user_suspensions(user_id, reason, created_by)
    values (report_row.reported_user_id, report_row.reason, me)
    on conflict (user_id) do update
      set reason = excluded.reason, created_by = excluded.created_by, created_at = now();
    target_type := 'user';
    target_id := report_row.reported_user_id;
    next_status := 'resolved';
    answer := 'Thank you. We checked your report and took action.';
  elsif p_action = 'dismiss' then
    next_status := 'dismissed';
    answer := 'Thank you. We checked your report. No action was needed this time.';
  else
    next_status := 'resolved';
    answer := 'Thank you. We checked your report and resolved it.';
  end if;

  update public.social_reports
  set status = next_status, reviewed_by = me, reviewed_at = now(),
      resolution_note = nullif(trim(coalesce(p_note, '')), '')
  where id = p_report_id;

  insert into public.social_notifications(user_id, actor_id, kind, post_id, body)
  values (report_row.reporter_id, null, 'report_answer', report_row.post_id, answer);

  perform public.social_write_audit(
    'report_' || p_action, target_type, target_id, p_report_id
  );
  return next_status;
end;
$$;
revoke all on function public.social_admin_act_report(uuid, text, text) from public;
revoke all on function public.social_admin_act_report(uuid, text, text) from anon;
grant execute on function public.social_admin_act_report(uuid, text, text) to authenticated;

-- Main admin makes and removes helpers. Helper cannot use these.
create or replace function public.social_admin_search_helpers(p_query text)
returns table (
  id uuid,
  display_name text,
  username text,
  avatar_url text,
  is_verified boolean,
  is_helper boolean,
  is_admin boolean
)
language plpgsql stable security definer set search_path = public
as $$
declare
  clean text := lower(trim(coalesce(p_query, '')));
begin
  if not public.social_is_community_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  return query
  select p.id, p.display_name, p.username, p.avatar_url,
    coalesce(p.is_verified, false),
    public.social_has_role(p.id, 'moderator'),
    public.social_has_role(p.id, 'admin')
  from public.profiles p
  where p.community_consent_at is not null
    and (clean = '' or lower(coalesce(p.username, '')) like '%' || clean || '%'
      or lower(coalesce(p.display_name, '')) like '%' || clean || '%'
      or public.social_has_role(p.id, 'moderator'))
  order by public.social_has_role(p.id, 'moderator') desc, p.display_name
  limit 20;
end;
$$;
revoke all on function public.social_admin_search_helpers(text) from public;
revoke all on function public.social_admin_search_helpers(text) from anon;
grant execute on function public.social_admin_search_helpers(text) to authenticated;

create or replace function public.social_admin_set_helper(
  p_user_id uuid,
  p_is_helper boolean
)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.social_is_community_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = p_user_id and community_consent_at is not null
  ) then
    raise exception 'This mother has not joined Community yet.';
  end if;
  if public.social_has_role(p_user_id, 'admin') then
    raise exception 'Main admin already has full power.';
  end if;
  if p_is_helper then
    insert into public.user_roles(user_id, role)
    values (p_user_id, 'moderator') on conflict (user_id, role) do nothing;
    perform public.social_write_audit('helper_added', 'user', p_user_id, null);
  else
    delete from public.user_roles
    where user_id = p_user_id and role = 'moderator';
    perform public.social_write_audit('helper_removed', 'user', p_user_id, null);
  end if;
end;
$$;
revoke all on function public.social_admin_set_helper(uuid, boolean) from public;
revoke all on function public.social_admin_set_helper(uuid, boolean) from anon;
grant execute on function public.social_admin_set_helper(uuid, boolean) to authenticated;

create or replace function public.social_admin_audit_log(p_limit integer default 30)
returns table (
  id uuid,
  actor_id uuid,
  actor_name text,
  actor_role text,
  action text,
  target_type text,
  target_id uuid,
  report_id uuid,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.social_is_community_admin()
     and not public.social_is_community_helper() then
    raise exception 'Admin or helper only' using errcode = '42501';
  end if;
  return query
  select a.id, a.actor_id, p.display_name, a.actor_role, a.action,
    a.target_type, a.target_id, a.report_id, a.created_at
  from public.social_admin_audit_log a
  left join public.profiles p on p.id = a.actor_id
  where public.social_is_community_admin() or a.actor_id = auth.uid()
  order by a.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
end;
$$;
revoke all on function public.social_admin_audit_log(integer) from public;
revoke all on function public.social_admin_audit_log(integer) from anon;
grant execute on function public.social_admin_audit_log(integer) to authenticated;

-- Backup status is only a date main admin records by hand. It does not
-- claim any automatic backup exists.
create or replace function public.social_admin_backup_status()
returns table (last_manual_backup_date date)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.social_is_community_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  return query
  select (
    select nullif(value, '')::date from public.social_admin_settings
    where key = 'last_manual_backup_date'
  );
end;
$$;
revoke all on function public.social_admin_backup_status() from public;
revoke all on function public.social_admin_backup_status() from anon;
grant execute on function public.social_admin_backup_status() to authenticated;

create or replace function public.social_admin_set_backup_date(p_date date)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.social_is_community_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  if p_date is null or p_date > current_date then
    raise exception 'Choose a backup date that is not in the future.';
  end if;
  insert into public.social_admin_settings(key, value, updated_by, updated_at)
  values ('last_manual_backup_date', p_date::text, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  perform public.social_write_audit('backup_date_recorded', 'backup', null, null);
end;
$$;
revoke all on function public.social_admin_set_backup_date(date) from public;
revoke all on function public.social_admin_set_backup_date(date) from anon;
grant execute on function public.social_admin_set_backup_date(date) to authenticated;

-- Circle hide keeps circle admin power and adds audit when actor is main
-- admin or helper.
create or replace function public.social_hide_circle_post(p_post_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  post_circle uuid;
begin
  select circle_id into post_circle from public.social_posts
  where id = p_post_id for update;
  if not found or post_circle is null then
    raise exception 'Circle post not found';
  end if;
  if auth.uid() is null or not public.social_can_moderate_circle(post_circle) then
    raise exception 'Circle admin only' using errcode = '42501';
  end if;
  update public.social_posts
  set admin_hidden_at = now(), admin_hidden_by = auth.uid()
  where id = p_post_id;
  perform public.social_write_audit('circle_post_hidden', 'post', p_post_id, null);
end;
$$;
revoke all on function public.social_hide_circle_post(uuid) from public;
revoke all on function public.social_hide_circle_post(uuid) from anon;
grant execute on function public.social_hide_circle_post(uuid) to authenticated;

-- Official identity assignment stays main admin only and now leaves audit.
create or replace function public.social_admin_assign_official_identity(
  p_user_id uuid,
  p_display_name text,
  p_username text,
  p_is_verified boolean
)
returns void
language plpgsql security definer set search_path = public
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
    set display_name = clean_name, username = clean_username,
        username_changed_at = now(), is_verified = coalesce(p_is_verified, false)
    where id = p_user_id;
  exception
    when unique_violation then
      raise exception 'That username is already taken. Please choose another one.';
  end;
  if not found then
    raise exception 'Profile not found';
  end if;
  perform public.social_write_audit('official_identity_assigned', 'user', p_user_id, null);
end;
$$;
revoke all on function public.social_admin_assign_official_identity(uuid, text, text, boolean) from public;
revoke all on function public.social_admin_assign_official_identity(uuid, text, text, boolean) from anon;
grant execute on function public.social_admin_assign_official_identity(uuid, text, text, boolean) to authenticated;

-- Whole-row update holes closed with column grants. The app only updates
-- these columns directly. Admin and helper actions use security-definer
-- RPCs, so hiding content still works.
revoke update on public.social_posts from authenticated;
grant update (body, image_url, audience, audience_include_ids,
  audience_exclude_ids, life_event) on public.social_posts to authenticated;
revoke update on public.social_notifications from authenticated;
grant update (read_at) on public.social_notifications to authenticated;
revoke update on public.social_conversation_members from authenticated;
grant update (last_read_at) on public.social_conversation_members to authenticated;
revoke update on public.social_friendships from authenticated;
grant update (status) on public.social_friendships to authenticated;

-- Reports change only through the report RPC, so audit and reporter
-- notification cannot be bypassed by a direct table update.
revoke update on public.social_reports from authenticated;
drop policy if exists "Admin can update community reports" on public.social_reports;

-- Other mothers no longer receive her circle last-seen, pin or mute choice.
-- Her own choices come from this RPC only.
revoke select on public.social_circle_members from authenticated;
grant select (circle_id, user_id, role, joined_at)
  on public.social_circle_members to authenticated;
create or replace function public.social_my_circle_settings()
returns table (
  circle_id uuid,
  last_seen_at timestamptz,
  pinned_at timestamptz,
  notifications_enabled boolean
)
language sql stable security definer set search_path = public
as $$
  select m.circle_id, m.last_seen_at, m.pinned_at,
    coalesce(m.notifications_enabled, true)
  from public.social_circle_members m
  where m.user_id = auth.uid();
$$;
revoke all on function public.social_my_circle_settings() from public;
revoke all on function public.social_my_circle_settings() from anon;
grant execute on function public.social_my_circle_settings() to authenticated;

-- A story cannot be made permanent from the app.
create or replace function public.social_force_story_expiry()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null then
    new.created_at := now();
    new.expires_at := now() + interval '24 hours';
  end if;
  return new;
end;
$$;
revoke all on function public.social_force_story_expiry() from public;
revoke all on function public.social_force_story_expiry() from anon;
revoke all on function public.social_force_story_expiry() from authenticated;
drop trigger if exists social_force_story_expiry_trigger on public.social_stories;
create trigger social_force_story_expiry_trigger
before insert on public.social_stories
for each row execute function public.social_force_story_expiry();

create index if not exists social_comments_user_created_idx
  on public.social_comments (user_id, created_at desc);
create index if not exists social_messages_sender_created_idx
  on public.social_messages (sender_id, created_at desc);
create index if not exists social_stories_user_created_idx
  on public.social_stories (user_id, created_at desc);
create index if not exists social_reports_reporter_created_idx
  on public.social_reports (reporter_id, created_at desc);
create index if not exists social_follows_follower_created_idx
  on public.social_follows (follower_id, created_at desc);
create index if not exists social_likes_user_created_idx
  on public.social_likes (user_id, created_at desc);
