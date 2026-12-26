-- Mamagist Community notifications and admin reports.
-- Run once in the Supabase SQL editor for project rgmsaopxjmirvxslrtxk,
-- after 20261225170000_social_community.sql and
-- 20261225180000_social_public_profile_privacy.sql.
-- Do not run the old 20261126090000 community migration.
--
-- Notification kinds after this file:
--   friend_request, friend_accepted, post_like, post_comment, message,
--   follow, circle_post, report_answer.
-- There is no mention system in Community, so there is no mention kind.
--
-- Reports stay private. Normal mothers can only insert their own report.
-- Only a user with role 'admin' in public.user_roles can read reports or
-- use the report action function. Roles remain writable only by service role.

-- New notification kinds.
alter table public.social_notifications
  drop constraint if exists social_notifications_kind_check;
alter table public.social_notifications
  add constraint social_notifications_kind_check check (
    kind in (
      'friend_request', 'friend_accepted', 'post_like', 'post_comment',
      'message', 'follow', 'circle_post', 'report_answer'
    )
  );

-- Report review fields and clearer final states. Old reviewed and closed
-- values stay valid for any report already handled before this file.
alter table public.social_reports
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists resolution_note text
    check (resolution_note is null or char_length(resolution_note) <= 500);
alter table public.social_reports
  drop constraint if exists social_reports_status_check;
alter table public.social_reports
  add constraint social_reports_status_check check (
    status in ('open', 'reviewed', 'closed', 'resolved', 'dismissed')
  );

-- Admin-hidden content. The owner and an admin can still see it, other
-- mothers cannot. This is separate from a mother hiding a post from herself.
alter table public.social_posts
  add column if not exists admin_hidden_at timestamptz,
  add column if not exists admin_hidden_by uuid references auth.users(id) on delete set null;
alter table public.social_comments
  add column if not exists admin_hidden_at timestamptz,
  add column if not exists admin_hidden_by uuid references auth.users(id) on delete set null;

-- A community block by an admin is a suspension from Community only.
-- It does not touch private pregnancy data or Debby chats.
create table if not exists public.social_user_suspensions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 500),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.social_user_suspensions enable row level security;
revoke all on public.social_user_suspensions from public;
revoke all on public.social_user_suspensions from anon;
revoke all on public.social_user_suspensions from authenticated;
grant all on public.social_user_suspensions to service_role;

-- One admin check used by policies and functions. It reads only the
-- signed-in user's own role row through the security-definer function.
create or replace function public.social_is_community_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;
revoke all on function public.social_is_community_admin() from public;
revoke all on function public.social_is_community_admin() from anon;
grant execute on function public.social_is_community_admin() to authenticated;

-- A suspended mother no longer counts as joined for Community access.
-- Her own private app data is not changed by this function.
create or replace function public.social_has_community_consent(member uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = member
      and p.community_consent_at is not null
      and not exists (
        select 1 from public.social_user_suspensions s where s.user_id = member
      )
  );
$$;
revoke all on function public.social_has_community_consent(uuid) from public;
revoke all on function public.social_has_community_consent(uuid) from anon;
grant execute on function public.social_has_community_consent(uuid) to authenticated;

-- Keep the public profile view closed for a suspended mother too.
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

-- Notification creation for every current Community action.
create or replace function public.social_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target uuid;
  post_owner uuid;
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
    insert into public.social_notifications(user_id, actor_id, kind, body)
    values (new.following_id, new.follower_id, 'follow', 'started following you');
  elsif tg_table_name = 'social_likes' then
    select user_id into post_owner from public.social_posts where id = new.post_id;
    if post_owner is not null and post_owner <> new.user_id then
      insert into public.social_notifications(user_id, actor_id, kind, post_id, body)
      values (post_owner, new.user_id, 'post_like', new.post_id, 'liked your post');
    end if;
  elsif tg_table_name = 'social_comments' then
    select user_id into post_owner from public.social_posts where id = new.post_id;
    if post_owner is not null and post_owner <> new.user_id then
      insert into public.social_notifications(user_id, actor_id, kind, post_id, body)
      values (post_owner, new.user_id, 'post_comment', new.post_id, 'commented on your post');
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
    select
      m.user_id,
      new.user_id,
      'circle_post',
      new.id,
      'posted in ' || coalesce(circle_name, 'your circle')
    from public.social_circle_members m
    where m.circle_id = new.circle_id
      and m.user_id <> new.user_id
      and not public.social_is_blocked(m.user_id, new.user_id)
      and public.social_has_community_consent(m.user_id);
  end if;
  return new;
end;
$$;

drop trigger if exists social_posts_notify on public.social_posts;
create trigger social_posts_notify after insert on public.social_posts
  for each row execute function public.social_notify();

-- Admin-hidden posts and comments disappear for other mothers.
drop policy if exists "Joined mothers can read feed and member circle posts" on public.social_posts;
create policy "Joined mothers can read feed and member circle posts"
  on public.social_posts for select to authenticated using (
    public.social_has_community_consent(auth.uid())
    and not public.social_is_blocked(auth.uid(), user_id)
    and (circle_id is null or public.social_is_circle_member(circle_id, auth.uid()) or user_id = auth.uid())
    and (admin_hidden_at is null or user_id = auth.uid() or public.social_is_community_admin())
  );

drop policy if exists "Joined mothers can read comments" on public.social_comments;
create policy "Joined mothers can read comments"
  on public.social_comments for select to authenticated using (
    public.social_has_community_consent(auth.uid())
    and not public.social_is_blocked(auth.uid(), user_id)
    and exists (select 1 from public.social_posts p where p.id = post_id)
    and (admin_hidden_at is null or user_id = auth.uid() or public.social_is_community_admin())
  );

-- Reports: insert stays open to a joined mother reporting as herself.
-- Read and update are admin only. No delete grant is given to the app.
revoke all on public.social_reports from public;
revoke all on public.social_reports from anon;
revoke all on public.social_reports from authenticated;
grant insert, select, update on public.social_reports to authenticated;
grant all on public.social_reports to service_role;

drop policy if exists "Admin can read community reports" on public.social_reports;
create policy "Admin can read community reports"
  on public.social_reports for select to authenticated
  using (public.social_is_community_admin());

drop policy if exists "Admin can update community reports" on public.social_reports;
create policy "Admin can update community reports"
  on public.social_reports for update to authenticated
  using (public.social_is_community_admin())
  with check (public.social_is_community_admin());

-- Report list for the admin screen. A normal mother gets an error and
-- no report rows. Only public community fields are returned.
create or replace function public.social_admin_reports()
returns table (
  id uuid,
  reason text,
  status text,
  created_at timestamptz,
  reporter_id uuid,
  reporter_name text,
  reporter_avatar_url text,
  reported_user_id uuid,
  reported_user_name text,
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
    reporter.avatar_url,
    r.reported_user_id,
    reported.display_name,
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

-- One safe admin action path. It checks the admin role again, changes only
-- the reported content or reported user, and answers the reporter through
-- a report_answer notification with no admin identity attached.
create or replace function public.social_admin_act_report(
  p_report_id uuid,
  p_action text,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  report_row public.social_reports%rowtype;
  next_status text;
  answer text;
begin
  if not public.social_is_community_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  if p_action not in ('resolve', 'dismiss', 'hide_content', 'block_user') then
    raise exception 'Unknown report action';
  end if;

  select * into report_row
  from public.social_reports
  where id = p_report_id
  for update;
  if not found then
    raise exception 'Report not found';
  end if;

  if p_action = 'hide_content' then
    if report_row.post_id is null and report_row.comment_id is null then
      raise exception 'This report has no post or comment to hide';
    end if;
    update public.social_posts
    set admin_hidden_at = now(), admin_hidden_by = me
    where id = report_row.post_id;
    update public.social_comments
    set admin_hidden_at = now(), admin_hidden_by = me
    where id = report_row.comment_id;
    next_status := 'resolved';
    answer := 'Thank you. We checked your report and hid the content.';
  elsif p_action = 'block_user' then
    if report_row.reported_user_id is null then
      raise exception 'This report has no user to block';
    end if;
    if report_row.reported_user_id = me then
      raise exception 'You cannot block yourself';
    end if;
    if exists (
      select 1 from public.user_roles
      where user_id = report_row.reported_user_id and role = 'admin'
    ) then
      raise exception 'An admin cannot be blocked here';
    end if;
    insert into public.social_user_suspensions(user_id, reason, created_by)
    values (report_row.reported_user_id, report_row.reason, me)
    on conflict (user_id) do update
      set reason = excluded.reason,
          created_by = excluded.created_by,
          created_at = now();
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
  set status = next_status,
      reviewed_by = me,
      reviewed_at = now(),
      resolution_note = nullif(trim(coalesce(p_note, '')), '')
  where id = p_report_id;

  insert into public.social_notifications(user_id, actor_id, kind, post_id, body)
  values (report_row.reporter_id, null, 'report_answer', report_row.post_id, answer);

  return next_status;
end;
$$;
revoke all on function public.social_admin_act_report(uuid, text, text) from public;
revoke all on function public.social_admin_act_report(uuid, text, text) from anon;
grant execute on function public.social_admin_act_report(uuid, text, text) to authenticated;
