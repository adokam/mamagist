-- Mamagist Circles Facebook layout: Your Circles, Posts, Discover,
-- inside-circle admin tools, pin, mute, seen counts and circle reports.
-- Run once after 20261226190000_social_username_badge_joining.sql.
-- Do not run old 20261126090000.
--
-- Safety notes:
--   * No circle, member, post, chat, profile or other user row is deleted.
--   * Existing members start with last_seen_at = now() at migration time,
--     so nobody gets a false huge new-post count.
--   * Normal mothers cannot make themselves circle admin, remove another
--     mother, edit another mother's circle or read reports. Those actions
--     go through security-definer RPCs that check auth.uid().
--   * Seeded Mother Support, Daily Help and Ask Mothers belong to Mamagist.
--     A global Community admin moderates them.
--   * Private pregnancy data is not read or exposed here.

alter table public.social_circle_members
  add column if not exists last_seen_at timestamptz,
  add column if not exists pinned_at timestamptz,
  add column if not exists notifications_enabled boolean not null default true;

update public.social_circle_members
set last_seen_at = now()
where last_seen_at is null;

alter table public.social_circle_members
  alter column last_seen_at set default now();

alter table public.social_reports
  add column if not exists circle_id uuid references public.social_circles(id) on delete cascade;

alter table public.social_reports
  drop constraint if exists social_reports_check;
alter table public.social_reports
  drop constraint if exists social_reports_target_check;
alter table public.social_reports
  add constraint social_reports_target_check check (
    reported_user_id is not null
    or post_id is not null
    or comment_id is not null
    or circle_id is not null
  );

create index if not exists social_circle_members_user_pinned_idx
  on public.social_circle_members (user_id, pinned_at desc);
create index if not exists social_reports_circle_idx
  on public.social_reports (circle_id, created_at desc)
  where circle_id is not null;

create or replace function public.social_is_circle_admin(circle uuid, member uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.social_circle_members
    where circle_id = circle and user_id = member and role = 'admin'
  );
$$;

create or replace function public.social_can_moderate_circle(circle uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.social_is_community_admin()
    or public.social_is_circle_admin(circle, auth.uid());
$$;

create or replace function public.social_circle_name_key(p_name text)
returns text
language sql
immutable
set search_path = public
as $$
  select regexp_replace(lower(trim(coalesce(p_name, ''))), '[^a-z0-9]+', '', 'g');
$$;

create or replace function public.social_validate_circle_name(
  p_name text,
  p_circle_id uuid default null
)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  clean_name text := trim(coalesce(p_name, ''));
  name_key text := public.social_circle_name_key(clean_name);
begin
  if char_length(clean_name) < 2 then
    raise exception 'Circle name is too short. Use at least 2 characters.';
  end if;
  if char_length(clean_name) > 80 then
    raise exception 'Circle name is too long. Use 80 characters or less.';
  end if;
  if name_key in (
    'mamagist', 'debby', 'admin', 'support',
    'mamagistofficial', 'debbyofficial', 'officialmamagist',
    'officialdebby', 'mamagistsupport', 'askdebby'
  ) and not public.social_is_community_admin() then
    raise exception 'That circle name is reserved for Mamagist.';
  end if;
  if exists (
    select 1
    from public.social_circles c
    where public.social_circle_name_key(c.name) = name_key
      and (p_circle_id is null or c.id <> p_circle_id)
  ) then
    raise exception 'A circle with that name already exists. Please choose another name.';
  end if;
end;
$$;

revoke all on function public.social_is_circle_admin(uuid, uuid) from public;
revoke all on function public.social_is_circle_admin(uuid, uuid) from anon;
revoke all on function public.social_is_circle_admin(uuid, uuid) from authenticated;
revoke all on function public.social_can_moderate_circle(uuid) from public;
revoke all on function public.social_can_moderate_circle(uuid) from anon;
revoke all on function public.social_can_moderate_circle(uuid) from authenticated;
revoke all on function public.social_circle_name_key(text) from public;
revoke all on function public.social_circle_name_key(text) from anon;
revoke all on function public.social_circle_name_key(text) from authenticated;
revoke all on function public.social_validate_circle_name(text, uuid) from public;
revoke all on function public.social_validate_circle_name(text, uuid) from anon;
revoke all on function public.social_validate_circle_name(text, uuid) from authenticated;

-- Create and join as admin in one transaction. A mother never ends up
-- outside her own new circle.
create or replace function public.social_create_circle(
  p_name text,
  p_description text,
  p_image_url text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  clean_name text := trim(coalesce(p_name, ''));
  clean_description text := trim(coalesce(p_description, ''));
  base_slug text;
  next_slug text;
  created_id uuid;
  attempt integer := 0;
begin
  if me is null or not public.social_has_community_consent(me) then
    raise exception 'Join Community first';
  end if;
  if char_length(clean_description) > 300 then
    raise exception 'Circle description is too long. Use 300 characters or less.';
  end if;
  perform public.social_validate_circle_name(clean_name, null);

  base_slug := trim(both '-' from regexp_replace(lower(clean_name), '[^a-z0-9]+', '-', 'g'));
  if char_length(base_slug) < 2 then
    base_slug := 'circle';
  end if;
  base_slug := left(base_slug, 45);

  loop
    attempt := attempt + 1;
    next_slug := case
      when attempt = 1 then base_slug
      else left(base_slug, 52) || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 6)
    end;
    begin
      insert into public.social_circles (slug, name, description, image_url, created_by)
      values (next_slug, clean_name, clean_description, nullif(trim(coalesce(p_image_url, '')), ''), me)
      returning id into created_id;
      exit;
    exception
      when unique_violation then
        if attempt >= 8 then
          raise exception 'That circle name is already taken. Please choose another name.';
        end if;
    end;
  end loop;

  insert into public.social_circle_members (
    circle_id, user_id, role, last_seen_at, notifications_enabled
  )
  values (created_id, me, 'admin', now(), true);

  return created_id;
end;
$$;

-- Edit name, description and picture. Circle admin or global Mamagist
-- admin only. Seeded circles have no creator, so global admin edits them.
create or replace function public.social_update_circle(
  p_circle_id uuid,
  p_name text,
  p_description text,
  p_image_url text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_name text := trim(coalesce(p_name, ''));
  clean_description text := trim(coalesce(p_description, ''));
begin
  if auth.uid() is null or not public.social_can_moderate_circle(p_circle_id) then
    raise exception 'Circle admin only' using errcode = '42501';
  end if;
  if char_length(clean_description) > 300 then
    raise exception 'Circle description is too long. Use 300 characters or less.';
  end if;
  perform public.social_validate_circle_name(clean_name, p_circle_id);
  update public.social_circles
  set name = clean_name,
      description = clean_description,
      image_url = nullif(trim(coalesce(p_image_url, '')), '')
  where id = p_circle_id;
  if not found then
    raise exception 'Circle not found';
  end if;
end;
$$;

create or replace function public.social_mark_circle_seen(p_circle_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  update public.social_circle_members
  set last_seen_at = now()
  where circle_id = p_circle_id and user_id = auth.uid();
end;
$$;

create or replace function public.social_set_circle_pinned(
  p_circle_id uuid,
  p_pinned boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  update public.social_circle_members
  set pinned_at = case when coalesce(p_pinned, false) then now() else null end
  where circle_id = p_circle_id and user_id = auth.uid();
  if not found then
    raise exception 'Join this circle first';
  end if;
end;
$$;

create or replace function public.social_set_circle_notifications(
  p_circle_id uuid,
  p_enabled boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  update public.social_circle_members
  set notifications_enabled = coalesce(p_enabled, true)
  where circle_id = p_circle_id and user_id = auth.uid();
  if not found then
    raise exception 'Join this circle first';
  end if;
end;
$$;

-- Leave safely. A sole admin of a mother-created circle must make another
-- admin first. Seeded Mamagist circles and global admin are not trapped.
create or replace function public.social_leave_circle(p_circle_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  my_role text;
  circle_slug text;
  other_admins integer;
begin
  if me is null then
    raise exception 'Sign in first';
  end if;
  select role into my_role
  from public.social_circle_members
  where circle_id = p_circle_id and user_id = me
  for update;
  if not found then
    return;
  end if;
  select slug into circle_slug
  from public.social_circles
  where id = p_circle_id;
  select count(*) into other_admins
  from public.social_circle_members
  where circle_id = p_circle_id and role = 'admin' and user_id <> me;

  if my_role = 'admin'
    and other_admins = 0
    and circle_slug not in ('mother-support', 'daily-help', 'ask-mothers')
    and not public.social_is_community_admin()
  then
    raise exception 'You are the only admin. Make another mother admin before you leave.';
  end if;

  delete from public.social_circle_members
  where circle_id = p_circle_id and user_id = me;
end;
$$;

create or replace function public.social_remove_circle_member(
  p_circle_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_role text;
begin
  if auth.uid() is null or not public.social_can_moderate_circle(p_circle_id) then
    raise exception 'Circle admin only' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'Use Leave circle to remove yourself.';
  end if;
  select role into target_role
  from public.social_circle_members
  where circle_id = p_circle_id and user_id = p_user_id
  for update;
  if not found then
    raise exception 'That mother is not in this circle.';
  end if;
  if target_role = 'admin' and not public.social_is_community_admin() then
    raise exception 'Only Mamagist admin can remove another circle admin.';
  end if;
  if exists (
    select 1 from public.user_roles
    where user_id = p_user_id and role = 'admin'
  ) and not public.social_is_community_admin() then
    raise exception 'Only Mamagist admin can remove a Mamagist admin.';
  end if;
  delete from public.social_circle_members
  where circle_id = p_circle_id and user_id = p_user_id;
end;
$$;

create or replace function public.social_make_circle_admin(
  p_circle_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.social_can_moderate_circle(p_circle_id) then
    raise exception 'Circle admin only' using errcode = '42501';
  end if;
  update public.social_circle_members
  set role = 'admin'
  where circle_id = p_circle_id and user_id = p_user_id;
  if not found then
    raise exception 'That mother is not in this circle.';
  end if;
end;
$$;

create or replace function public.social_report_circle(
  p_circle_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  clean_reason text := trim(coalesce(p_reason, ''));
begin
  if me is null or not public.social_has_community_consent(me) then
    raise exception 'Join Community first';
  end if;
  if char_length(clean_reason) < 1 or char_length(clean_reason) > 500 then
    raise exception 'Write a short reason for this report.';
  end if;
  if not exists (select 1 from public.social_circles where id = p_circle_id) then
    raise exception 'Circle not found';
  end if;
  insert into public.social_reports (reporter_id, circle_id, reason)
  values (me, p_circle_id, clean_reason);
end;
$$;

-- Circle admin can hide a post inside her circle. Global Mamagist admin
-- can hide in any circle. The post is not deleted.
create or replace function public.social_hide_circle_post(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  post_circle uuid;
begin
  select circle_id into post_circle
  from public.social_posts
  where id = p_post_id
  for update;
  if not found or post_circle is null then
    raise exception 'Circle post not found';
  end if;
  if auth.uid() is null or not public.social_can_moderate_circle(post_circle) then
    raise exception 'Circle admin only' using errcode = '42501';
  end if;
  update public.social_posts
  set admin_hidden_at = now(), admin_hidden_by = auth.uid()
  where id = p_post_id;
end;
$$;

revoke all on function public.social_create_circle(text, text, text) from public;
revoke all on function public.social_create_circle(text, text, text) from anon;
grant execute on function public.social_create_circle(text, text, text) to authenticated;
revoke all on function public.social_update_circle(uuid, text, text, text) from public;
revoke all on function public.social_update_circle(uuid, text, text, text) from anon;
grant execute on function public.social_update_circle(uuid, text, text, text) to authenticated;
revoke all on function public.social_mark_circle_seen(uuid) from public;
revoke all on function public.social_mark_circle_seen(uuid) from anon;
grant execute on function public.social_mark_circle_seen(uuid) to authenticated;
revoke all on function public.social_set_circle_pinned(uuid, boolean) from public;
revoke all on function public.social_set_circle_pinned(uuid, boolean) from anon;
grant execute on function public.social_set_circle_pinned(uuid, boolean) to authenticated;
revoke all on function public.social_set_circle_notifications(uuid, boolean) from public;
revoke all on function public.social_set_circle_notifications(uuid, boolean) from anon;
grant execute on function public.social_set_circle_notifications(uuid, boolean) to authenticated;
revoke all on function public.social_leave_circle(uuid) from public;
revoke all on function public.social_leave_circle(uuid) from anon;
grant execute on function public.social_leave_circle(uuid) to authenticated;
revoke all on function public.social_remove_circle_member(uuid, uuid) from public;
revoke all on function public.social_remove_circle_member(uuid, uuid) from anon;
grant execute on function public.social_remove_circle_member(uuid, uuid) to authenticated;
revoke all on function public.social_make_circle_admin(uuid, uuid) from public;
revoke all on function public.social_make_circle_admin(uuid, uuid) from anon;
grant execute on function public.social_make_circle_admin(uuid, uuid) to authenticated;
revoke all on function public.social_report_circle(uuid, text) from public;
revoke all on function public.social_report_circle(uuid, text) from anon;
grant execute on function public.social_report_circle(uuid, text) to authenticated;
revoke all on function public.social_hide_circle_post(uuid) from public;
revoke all on function public.social_hide_circle_post(uuid) from anon;
grant execute on function public.social_hide_circle_post(uuid) to authenticated;

-- Direct writes are closed where an RPC must check the actor. Joining a
-- public circle stays a direct insert, and the policy forces role member.
alter table public.social_circles enable row level security;
alter table public.social_circle_members enable row level security;
revoke all on public.social_circles from public;
revoke all on public.social_circles from anon;
revoke all on public.social_circles from authenticated;
grant select on public.social_circles to authenticated;
grant all on public.social_circles to service_role;

revoke all on public.social_circle_members from public;
revoke all on public.social_circle_members from anon;
revoke all on public.social_circle_members from authenticated;
grant select, insert on public.social_circle_members to authenticated;
grant all on public.social_circle_members to service_role;

drop policy if exists "Consented mother can create circle" on public.social_circles;
drop policy if exists "Circle creator can update circle" on public.social_circles;
drop policy if exists "Circle creator can delete circle" on public.social_circles;
drop policy if exists "Mother can leave circle herself" on public.social_circle_members;

-- Circle post notifications respect each member mute choice. This replaces
-- the latest notify function from the comment replies migration and keeps
-- every other notification kind the same.
create or replace function public.social_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  target uuid;
  post_owner uuid;
  parent_owner uuid;
  comment_owner uuid;
  comment_post uuid;
  circle_name text;
begin
  if tg_table_name = 'social_friendships' then
    if tg_op = 'INSERT' and new.status = 'pending' then
      insert into public.social_notifications(user_id, actor_id, kind, body)
      values (new.addressee_id, new.requester_id, 'friend_request', 'sent you a friend request');
    elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then
      insert into public.social_notifications(user_id, actor_id, kind, body)
      values (new.requester_id, new.addressee_id, 'friend_accepted', 'accepted your friend request');
    end if;
  elsif tg_table_name = 'social_follows' then
    if new.following_id <> new.follower_id then
      insert into public.social_notifications(user_id, actor_id, kind, body)
      values (new.following_id, new.follower_id, 'follow', 'started following you');
    end if;
  elsif tg_table_name = 'social_likes' then
    select user_id into post_owner from public.social_posts where id = new.post_id;
    if post_owner is not null and post_owner <> new.user_id then
      insert into public.social_notifications(user_id, actor_id, kind, post_id, body)
      values (post_owner, new.user_id, 'post_like', new.post_id, 'liked your post');
    end if;
  elsif tg_table_name = 'social_comments' then
    select user_id into post_owner from public.social_posts where id = new.post_id;
    if new.parent_comment_id is null then
      if post_owner is not null and post_owner <> new.user_id then
        insert into public.social_notifications(user_id, actor_id, kind, post_id, comment_id, body)
        values (post_owner, new.user_id, 'post_comment', new.post_id, new.id, 'commented on your post');
      end if;
    else
      select user_id into parent_owner from public.social_comments where id = new.parent_comment_id;
      if parent_owner is not null and parent_owner <> new.user_id then
        insert into public.social_notifications(user_id, actor_id, kind, post_id, comment_id, body)
        values (parent_owner, new.user_id, 'comment_reply', new.post_id, new.id, 'replied to your comment');
      end if;
      if post_owner is not null and post_owner <> new.user_id and post_owner is distinct from parent_owner then
        insert into public.social_notifications(user_id, actor_id, kind, post_id, comment_id, body)
        values (post_owner, new.user_id, 'post_comment', new.post_id, new.id, 'commented on your post');
      end if;
    end if;
  elsif tg_table_name = 'social_comment_reactions' then
    if tg_op = 'INSERT' or old.reaction is distinct from new.reaction then
      select user_id, post_id into comment_owner, comment_post
      from public.social_comments where id = new.comment_id;
      if comment_owner is not null and comment_owner <> new.user_id then
        insert into public.social_notifications(user_id, actor_id, kind, post_id, comment_id, body)
        values (comment_owner, new.user_id, 'comment_reaction', comment_post, new.comment_id,
          case new.reaction when 'like' then 'liked your comment' else 'reacted to your comment' end);
      end if;
    end if;
  elsif tg_table_name = 'social_messages' then
    update public.social_conversations set updated_at = now() where id = new.conversation_id;
    for target in
      select user_id from public.social_conversation_members
      where conversation_id = new.conversation_id and user_id <> new.sender_id
    loop
      insert into public.social_notifications(user_id, actor_id, kind, conversation_id, body)
      values (target, new.sender_id, 'message', new.conversation_id, 'sent you a message');
    end loop;
  elsif tg_table_name = 'social_posts' and new.circle_id is not null then
    select name into circle_name from public.social_circles where id = new.circle_id;
    insert into public.social_notifications(user_id, actor_id, kind, post_id, body)
    select m.user_id, new.user_id, 'circle_post', new.id,
      'posted in ' || coalesce(circle_name, 'your circle')
    from public.social_circle_members m
    where m.circle_id = new.circle_id
      and m.user_id <> new.user_id
      and coalesce(m.notifications_enabled, true)
      and not public.social_is_blocked(m.user_id, new.user_id)
      and public.social_has_community_consent(m.user_id);
  end if;
  return new;
end;
$$;

-- Admin report list now carries circle reports too. Return type changes,
-- so drop and recreate, then restore grants. Normal mothers still get
-- Admin only and no report rows.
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
    r.circle_id,
    circle_row.name,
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
  left join public.social_circles circle_row on circle_row.id = r.circle_id
  order by
    case when r.status = 'open' then 0 else 1 end,
    r.created_at desc
  limit 200;
end;
$$;

revoke all on function public.social_admin_reports() from public;
revoke all on function public.social_admin_reports() from anon;
grant execute on function public.social_admin_reports() to authenticated;
