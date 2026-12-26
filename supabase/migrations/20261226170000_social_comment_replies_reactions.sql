-- Mamagist Community comment replies and reactions.
-- Run once after 20261226160000_social_profile_cover_life_events.sql.
-- Do not run old 20261126090000.
-- Replies are one level: a reply's parent is always a top-level comment on
-- the same post. Reactions are public only to joined mothers who can read
-- the comment. No pregnancy or Debby data is stored here.

alter table public.social_comments
  add column if not exists parent_comment_id uuid
    references public.social_comments(id) on delete cascade;
create index if not exists social_comments_parent_idx
  on public.social_comments (parent_comment_id, created_at);

create or replace function public.social_validate_comment_parent()
returns trigger language plpgsql security definer set search_path = public as $$
declare parent_row public.social_comments%rowtype;
begin
  if new.parent_comment_id is null then return new; end if;
  if new.parent_comment_id = new.id then raise exception 'A comment cannot reply to itself'; end if;
  select * into parent_row from public.social_comments where id = new.parent_comment_id;
  if not found or parent_row.post_id <> new.post_id or parent_row.parent_comment_id is not null then
    raise exception 'Reply parent must be a top-level comment on the same post';
  end if;
  if parent_row.admin_hidden_at is not null then raise exception 'This comment is not available'; end if;
  return new;
end;
$$;
revoke all on function public.social_validate_comment_parent() from public;
revoke all on function public.social_validate_comment_parent() from anon;
revoke all on function public.social_validate_comment_parent() from authenticated;
drop trigger if exists social_comments_validate_parent on public.social_comments;
create trigger social_comments_validate_parent before insert or update of parent_comment_id, post_id
  on public.social_comments for each row execute function public.social_validate_comment_parent();

-- Comment insert now also checks parent author block and circle/post access
-- through the post row visibility rules enforced by the existing post policy
-- data: joined, not blocked with post author, and circle member if needed.
drop policy if exists "Joined mother can comment as herself" on public.social_comments;
create policy "Joined mother can comment as herself" on public.social_comments
  for insert to authenticated with check (
    auth.uid() = user_id
    and public.social_has_community_consent(auth.uid())
    and exists (
      select 1 from public.social_posts p
      where p.id = post_id
        and not public.social_is_blocked(auth.uid(), p.user_id)
        and (p.circle_id is null or public.social_is_circle_member(p.circle_id, auth.uid()) or p.user_id = auth.uid())
        and (p.admin_hidden_at is null or p.user_id = auth.uid() or public.social_is_community_admin())
    )
    and (
      parent_comment_id is null
      or exists (
        select 1 from public.social_comments parent
        where parent.id = parent_comment_id
          and parent.post_id = post_id
          and parent.parent_comment_id is null
          and not public.social_is_blocked(auth.uid(), parent.user_id)
      )
    )
  );

-- The app has no comment edit. Remove direct owner update so a mother cannot
-- move a comment or clear admin-hidden fields. Admin hide uses its
-- security-definer RPC and is not affected by this policy removal.
drop policy if exists "Owner can update comment" on public.social_comments;

create table if not exists public.social_comment_reactions (
  comment_id uuid not null references public.social_comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('like','love','haha','care','sad','angry')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
create index if not exists social_comment_reactions_comment_idx
  on public.social_comment_reactions (comment_id, reaction);
alter table public.social_comment_reactions enable row level security;
revoke all on public.social_comment_reactions from public;
revoke all on public.social_comment_reactions from anon;
grant select, insert, update, delete on public.social_comment_reactions to authenticated;
grant all on public.social_comment_reactions to service_role;

drop trigger if exists social_comment_reactions_touch on public.social_comment_reactions;
create trigger social_comment_reactions_touch before update on public.social_comment_reactions
  for each row execute function public.social_touch_updated_at();

drop policy if exists "Joined mothers can read comment reactions" on public.social_comment_reactions;
create policy "Joined mothers can read comment reactions"
  on public.social_comment_reactions for select to authenticated using (
    public.social_has_community_consent(auth.uid())
    and not public.social_is_blocked(auth.uid(), user_id)
    and exists (
      select 1 from public.social_comments c
      join public.social_posts p on p.id = c.post_id
      where c.id = comment_id
        and not public.social_is_blocked(auth.uid(), c.user_id)
        and (c.admin_hidden_at is null or c.user_id = auth.uid() or public.social_is_community_admin())
        and (p.admin_hidden_at is null or p.user_id = auth.uid() or public.social_is_community_admin())
        and (p.circle_id is null or public.social_is_circle_member(p.circle_id, auth.uid()) or p.user_id = auth.uid())
    )
  );
drop policy if exists "Joined mother can react as herself" on public.social_comment_reactions;
create policy "Joined mother can react as herself"
  on public.social_comment_reactions for insert to authenticated with check (
    auth.uid() = user_id
    and public.social_has_community_consent(auth.uid())
    and exists (
      select 1 from public.social_comments c
      join public.social_posts p on p.id = c.post_id
      where c.id = comment_id
        and c.admin_hidden_at is null
        and not public.social_is_blocked(auth.uid(), c.user_id)
        and not public.social_is_blocked(auth.uid(), p.user_id)
        and (p.circle_id is null or public.social_is_circle_member(p.circle_id, auth.uid()) or p.user_id = auth.uid())
    )
  );
drop policy if exists "Mother can change own comment reaction" on public.social_comment_reactions;
create policy "Mother can change own comment reaction"
  on public.social_comment_reactions for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create or replace function public.social_validate_comment_reaction_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.comment_id is distinct from old.comment_id or new.user_id is distinct from old.user_id then
    raise exception 'A comment reaction cannot be moved';
  end if;
  return new;
end;
$$;
revoke all on function public.social_validate_comment_reaction_update() from public;
revoke all on function public.social_validate_comment_reaction_update() from anon;
revoke all on function public.social_validate_comment_reaction_update() from authenticated;
drop trigger if exists social_comment_reactions_validate_update on public.social_comment_reactions;
create trigger social_comment_reactions_validate_update before update
  on public.social_comment_reactions for each row
  execute function public.social_validate_comment_reaction_update();

drop policy if exists "Mother can remove own comment reaction" on public.social_comment_reactions;
create policy "Mother can remove own comment reaction"
  on public.social_comment_reactions for delete to authenticated
  using (auth.uid() = user_id);

alter table public.social_notifications
  add column if not exists comment_id uuid references public.social_comments(id) on delete cascade;
alter table public.social_notifications
  drop constraint if exists social_notifications_kind_check;
alter table public.social_notifications
  add constraint social_notifications_kind_check check (
    kind in (
      'friend_request','friend_accepted','post_like','post_comment','message',
      'follow','circle_post','report_answer','comment_reply','comment_reaction'
    )
  );

-- Replace notify function with all prior kinds plus reply/reaction rules.
-- Top-level comment notifies post author. Reply notifies parent comment
-- author and post author when different people. Reaction insert/change
-- notifies comment author. Self actions never notify.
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
      and not public.social_is_blocked(m.user_id, new.user_id)
      and public.social_has_community_consent(m.user_id);
  end if;
  return new;
end;
$$;
drop trigger if exists social_comment_reactions_notify on public.social_comment_reactions;
create trigger social_comment_reactions_notify after insert or update on public.social_comment_reactions
  for each row execute function public.social_notify();

-- Admin hide already targets comment_id, so replies are covered. Hiding a
-- parent does not delete replies; read policy hides each hidden row itself.
