-- Mamagist Community proper shared posts, Facebook style.
-- Run once after 20261226200000_social_circles_facebook_layout.sql.
-- A share is a new outer post pointing at the original post. Original words
-- and picture are not copied. A viewer can read the outer share only when
-- she can also read the original, so a circle post cannot leak outside its
-- circle through sharing. Deleted originals leave Post unavailable.

alter table public.social_posts
  add column if not exists shared_from_post_id uuid
    references public.social_posts(id) on delete set null,
  add column if not exists shared_original_unavailable boolean not null default false;

create index if not exists social_posts_shared_from_idx
  on public.social_posts (shared_from_post_id)
  where shared_from_post_id is not null;

-- Outer share may have empty caption and no copied picture. Keep the old
-- body-or-picture rule for normal posts and allow a real share reference.
do $$
declare
  constraint_row record;
begin
  for constraint_row in
    select conname
    from pg_constraint
    where conrelid = 'public.social_posts'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%image_url%'
      and pg_get_constraintdef(oid) ilike '%body%'
  loop
    execute format('alter table public.social_posts drop constraint %I', constraint_row.conname);
  end loop;
end $$;

alter table public.social_posts
  drop constraint if exists social_posts_content_check;
alter table public.social_posts
  add constraint social_posts_content_check check (
    char_length(trim(body)) > 0
    or image_url is not null
    or shared_from_post_id is not null
    or shared_original_unavailable
  );

-- One visibility rule for a post row. Security definer is needed so the
-- outer share policy can check the original without recursive RLS.
-- ignore_hidden is only for checking an original: if admin hides the
-- original, the outer share stays and the app shows Post unavailable.
create or replace function public.social_post_visible_to(
  p_post_id uuid,
  p_viewer uuid,
  p_ignore_hidden boolean default false
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  post_row public.social_posts%rowtype;
begin
  if p_viewer is null or not public.social_has_community_consent(p_viewer) then
    return false;
  end if;

  select * into post_row from public.social_posts where id = p_post_id;
  if not found then
    return false;
  end if;

  if public.social_is_blocked(p_viewer, post_row.user_id) then
    return false;
  end if;

  if post_row.circle_id is not null
     and post_row.user_id <> p_viewer
     and not public.social_is_circle_member(post_row.circle_id, p_viewer) then
    return false;
  end if;

  if not p_ignore_hidden
     and post_row.admin_hidden_at is not null
     and post_row.user_id <> p_viewer
     and not (p_viewer = auth.uid() and public.social_is_community_admin()) then
    return false;
  end if;

  if post_row.shared_from_post_id is not null then
    return public.social_post_visible_to(post_row.shared_from_post_id, p_viewer, true);
  end if;

  return true;
end;
$$;
revoke all on function public.social_post_visible_to(uuid, uuid, boolean) from public;
revoke all on function public.social_post_visible_to(uuid, uuid, boolean) from anon;
grant execute on function public.social_post_visible_to(uuid, uuid, boolean) to authenticated;

-- Validate share shape and protect share fields from direct edits. Caption
-- edits stay allowed. The only shared-field change allowed after insert is
-- the deleted-original transition made by the delete trigger below.
create or replace function public.social_validate_shared_post()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  original_row public.social_posts%rowtype;
begin
  if tg_op = 'INSERT' then
    new.shared_original_unavailable := false;
    if new.shared_from_post_id is not null then
      if new.shared_from_post_id = new.id then
        raise exception 'A post cannot share itself';
      end if;
      select * into original_row
      from public.social_posts
      where id = new.shared_from_post_id;
      if not found then
        raise exception 'Original post is not available';
      end if;
      if original_row.shared_from_post_id is not null then
        raise exception 'Share the original post';
      end if;
      if new.image_url is not null or coalesce(new.kind, 'post') <> 'post'
         or new.life_event is not null then
        raise exception 'A shared post cannot copy the original picture or type';
      end if;
    end if;
    return new;
  end if;

  if new.shared_from_post_id is distinct from old.shared_from_post_id
     or new.shared_original_unavailable is distinct from old.shared_original_unavailable then
    if old.shared_from_post_id is not null
       and new.shared_from_post_id is null
       and new.shared_original_unavailable then
      return new;
    end if;
    raise exception 'Shared post link cannot be changed';
  end if;

  return new;
end;
$$;
revoke all on function public.social_validate_shared_post() from public;
revoke all on function public.social_validate_shared_post() from anon;
revoke all on function public.social_validate_shared_post() from authenticated;

drop trigger if exists social_posts_validate_shared on public.social_posts;
create trigger social_posts_validate_shared
  before insert or update on public.social_posts
  for each row execute function public.social_validate_shared_post();

-- When an original is deleted, keep every outer share and mark it
-- unavailable. Outer caption, likes and comments stay.
create or replace function public.social_mark_shares_unavailable()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.social_posts
  set shared_from_post_id = null,
      shared_original_unavailable = true
  where shared_from_post_id = old.id;
  return old;
end;
$$;
revoke all on function public.social_mark_shares_unavailable() from public;
revoke all on function public.social_mark_shares_unavailable() from anon;
revoke all on function public.social_mark_shares_unavailable() from authenticated;

drop trigger if exists social_posts_mark_shares_unavailable on public.social_posts;
create trigger social_posts_mark_shares_unavailable
  before delete on public.social_posts
  for each row execute function public.social_mark_shares_unavailable();

alter table public.social_posts enable row level security;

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
    and (
      shared_from_post_id is null
      or public.social_post_visible_to(shared_from_post_id, auth.uid(), false)
    )
  );

drop policy if exists "Owner can update post" on public.social_posts;
create policy "Owner can update post"
  on public.social_posts for update to authenticated using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (circle_id is null or public.social_is_circle_member(circle_id, auth.uid()))
  );

-- Original author gets a post_share notification. Circle destination still
-- gets circle_post notifications with mute choice respected.
alter table public.social_notifications
  drop constraint if exists social_notifications_kind_check;
alter table public.social_notifications
  add constraint social_notifications_kind_check check (
    kind in (
      'friend_request','friend_accepted','post_like','post_comment','message',
      'follow','circle_post','report_answer','comment_reply','comment_reaction',
      'post_share'
    )
  );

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
  elsif tg_table_name = 'social_posts' then
    if new.shared_from_post_id is not null then
      select user_id into post_owner
      from public.social_posts
      where id = new.shared_from_post_id;
      if post_owner is not null
         and post_owner <> new.user_id
         and not public.social_is_blocked(post_owner, new.user_id)
         and public.social_has_community_consent(post_owner) then
        insert into public.social_notifications(user_id, actor_id, kind, post_id, body)
        values (post_owner, new.user_id, 'post_share', new.id, 'shared your post');
      end if;
    end if;
    if new.circle_id is not null then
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
  end if;
  return new;
end;
$$;

drop trigger if exists social_posts_notify on public.social_posts;
create trigger social_posts_notify after insert on public.social_posts
  for each row execute function public.social_notify();
