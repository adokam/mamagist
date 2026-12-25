-- Mamagist real community foundation.
-- Run this file once in the Supabase SQL editor for project rgmsaopxjmirvxslrtxk.
-- Do not run the older 20261126090000 community migration. This file replaces it.
-- Public community data is separate from private pregnancy data. Week, stage,
-- due date and private state are never copied into these tables.

alter table public.profiles
  add column if not exists location text,
  add column if not exists community_consent_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_display_name_length') then
    alter table public.profiles add constraint profiles_display_name_length
      check (display_name is null or char_length(display_name) <= 80);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_bio_length') then
    alter table public.profiles add constraint profiles_bio_length
      check (bio is null or char_length(bio) <= 300);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_location_length') then
    alter table public.profiles add constraint profiles_location_length
      check (location is null or char_length(location) <= 80);
  end if;
end $$;

create table public.social_circles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 300),
  image_url text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.social_circle_members (
  circle_id uuid not null references public.social_circles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'admin')),
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);

create table public.social_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  circle_id uuid references public.social_circles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 2000),
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(trim(body)) > 0 or image_url is not null)
);

create table public.social_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.social_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.social_likes (
  post_id uuid not null references public.social_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.social_saved_posts (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.social_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table public.social_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table public.social_hidden_posts (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.social_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table public.social_stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  image_url text not null,
  caption text not null default '' check (char_length(caption) <= 200),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  check (expires_at > created_at)
);

create table public.social_friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  addressee_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> addressee_id),
  unique (requester_id, addressee_id)
);

-- One row for each direction is prevented by this index.
create unique index social_friendships_pair_idx
  on public.social_friendships (
    least(requester_id, addressee_id),
    greatest(requester_id, addressee_id)
  );

create table public.social_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.social_conversations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.social_conversation_members (
  conversation_id uuid not null references public.social_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create table public.social_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.social_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.social_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete cascade,
  kind text not null check (kind in ('friend_request', 'friend_accepted', 'post_like', 'post_comment', 'message', 'follow')),
  post_id uuid references public.social_posts(id) on delete cascade,
  conversation_id uuid references public.social_conversations(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 300),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.social_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid references auth.users(id) on delete cascade,
  post_id uuid references public.social_posts(id) on delete cascade,
  comment_id uuid references public.social_comments(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'reviewed', 'closed')),
  created_at timestamptz not null default now(),
  check (reported_user_id is not null or post_id is not null or comment_id is not null)
);

insert into public.social_circles (slug, name, description) values
  ('mother-support', 'Mother Support', 'Help and encouragement from mothers'),
  ('daily-help', 'Daily Help', 'Questions and practical daily help'),
  ('ask-mothers', 'Ask Mothers', 'Ask mothers and share what worked for you')
on conflict (slug) do nothing;

create index social_posts_created_idx on public.social_posts (created_at desc);
create index social_posts_circle_created_idx on public.social_posts (circle_id, created_at desc);
create index social_posts_user_idx on public.social_posts (user_id, created_at desc);
create index social_comments_post_idx on public.social_comments (post_id, created_at);
create index social_likes_post_idx on public.social_likes (post_id);
create index social_saved_posts_user_idx on public.social_saved_posts (user_id, created_at desc);
create index social_stories_active_idx on public.social_stories (expires_at desc, created_at desc);
create index social_friendships_addressee_idx on public.social_friendships (addressee_id, status, created_at desc);
create index social_friendships_requester_idx on public.social_friendships (requester_id, status, created_at desc);
create index social_circle_members_user_idx on public.social_circle_members (user_id);
create index social_conversation_members_user_idx on public.social_conversation_members (user_id);
create index social_messages_conversation_idx on public.social_messages (conversation_id, created_at);
create index social_notifications_user_idx on public.social_notifications (user_id, created_at desc);
create index social_reports_status_idx on public.social_reports (status, created_at desc);

-- Helper functions avoid RLS recursion. They return booleans only.
create or replace function public.social_is_blocked(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.social_blocks
    where (blocker_id = a and blocked_id = b)
       or (blocker_id = b and blocked_id = a)
  );
$$;

create or replace function public.social_are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.social_friendships
    where status = 'accepted'
      and ((requester_id = a and addressee_id = b)
        or (requester_id = b and addressee_id = a))
  );
$$;

create or replace function public.social_is_circle_member(circle uuid, member uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.social_circle_members
    where circle_id = circle and user_id = member
  );
$$;

create or replace function public.social_is_conversation_member(conversation uuid, member uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.social_conversation_members
    where conversation_id = conversation and user_id = member
  );
$$;

create or replace function public.social_has_community_consent(member uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = member and community_consent_at is not null
  );
$$;

revoke all on function public.social_is_blocked(uuid, uuid) from public;
revoke all on function public.social_are_friends(uuid, uuid) from public;
revoke all on function public.social_is_circle_member(uuid, uuid) from public;
revoke all on function public.social_is_conversation_member(uuid, uuid) from public;
revoke all on function public.social_has_community_consent(uuid) from public;
grant execute on function public.social_is_blocked(uuid, uuid) to authenticated;
grant execute on function public.social_are_friends(uuid, uuid) to authenticated;
grant execute on function public.social_is_circle_member(uuid, uuid) to authenticated;
grant execute on function public.social_is_conversation_member(uuid, uuid) to authenticated;
grant execute on function public.social_has_community_consent(uuid) to authenticated;

create or replace function public.social_touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.social_touch_updated_at();
create trigger social_circles_touch before update on public.social_circles
  for each row execute function public.social_touch_updated_at();
create trigger social_posts_touch before update on public.social_posts
  for each row execute function public.social_touch_updated_at();
create trigger social_comments_touch before update on public.social_comments
  for each row execute function public.social_touch_updated_at();
create trigger social_friendships_touch before update on public.social_friendships
  for each row execute function public.social_touch_updated_at();

create or replace function public.social_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  target uuid;
  post_owner uuid;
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
  end if;
  return new;
end;
$$;

create trigger social_friendships_notify after insert or update on public.social_friendships
  for each row execute function public.social_notify();
create trigger social_follows_notify after insert on public.social_follows
  for each row execute function public.social_notify();
create trigger social_likes_notify after insert on public.social_likes
  for each row execute function public.social_notify();
create trigger social_comments_notify after insert on public.social_comments
  for each row execute function public.social_notify();
create trigger social_messages_notify after insert on public.social_messages
  for each row execute function public.social_notify();

-- Start a one-to-one chat only between accepted friends who have not blocked
-- each other. The function creates both member rows in one transaction.
create or replace function public.social_start_conversation(other_user uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  existing uuid;
  created uuid;
begin
  if me is null or other_user is null or me = other_user then
    raise exception 'Invalid conversation';
  end if;
  if not public.social_are_friends(me, other_user)
     or public.social_is_blocked(me, other_user) then
    raise exception 'Only friends can start a chat';
  end if;

  select c.id into existing
  from public.social_conversations c
  join public.social_conversation_members a on a.conversation_id = c.id and a.user_id = me
  join public.social_conversation_members b on b.conversation_id = c.id and b.user_id = other_user
  where (select count(*) from public.social_conversation_members m where m.conversation_id = c.id) = 2
  order by c.created_at
  limit 1;
  if existing is not null then return existing; end if;

  insert into public.social_conversations(created_by) values (me) returning id into created;
  insert into public.social_conversation_members(conversation_id, user_id)
  values (created, me), (created, other_user);
  return created;
end;
$$;
revoke all on function public.social_start_conversation(uuid) from public;
grant execute on function public.social_start_conversation(uuid) to authenticated;

alter table public.social_circles enable row level security;
alter table public.social_circle_members enable row level security;
alter table public.social_posts enable row level security;
alter table public.social_comments enable row level security;
alter table public.social_likes enable row level security;
alter table public.social_saved_posts enable row level security;
alter table public.social_follows enable row level security;
alter table public.social_hidden_posts enable row level security;
alter table public.social_stories enable row level security;
alter table public.social_friendships enable row level security;
alter table public.social_blocks enable row level security;
alter table public.social_conversations enable row level security;
alter table public.social_conversation_members enable row level security;
alter table public.social_messages enable row level security;
alter table public.social_notifications enable row level security;
alter table public.social_reports enable row level security;

grant select, insert, update, delete on public.social_circles to authenticated;
grant select, insert, delete on public.social_circle_members to authenticated;
grant select, insert, update, delete on public.social_posts to authenticated;
grant select, insert, update, delete on public.social_comments to authenticated;
grant select, insert, delete on public.social_likes to authenticated;
grant select, insert, delete on public.social_saved_posts to authenticated;
grant select, insert, delete on public.social_follows to authenticated;
grant select, insert, delete on public.social_hidden_posts to authenticated;
grant select, insert, delete on public.social_stories to authenticated;
grant select, insert, update, delete on public.social_friendships to authenticated;
grant select, insert, delete on public.social_blocks to authenticated;
grant select on public.social_conversations to authenticated;
grant select, update on public.social_conversation_members to authenticated;
grant select, insert, delete on public.social_messages to authenticated;
grant select, update, delete on public.social_notifications to authenticated;
grant insert on public.social_reports to authenticated;
grant all on all tables in schema public to service_role;

-- Public profile fields are no longer readable by every signed-in user.
-- A mother can read her own row. Another mother can read name, picture, bio
-- and location only when both joined Community and neither blocked the other.
drop policy if exists "Signed-in users can read profiles" on public.profiles;
drop policy if exists "Own or joined mother profile" on public.profiles;
create policy "Own or joined mother profile" on public.profiles
  for select to authenticated using (
    auth.uid() = id
    or (
      community_consent_at is not null
      and public.social_has_community_consent(auth.uid())
      and not public.social_is_blocked(auth.uid(), id)
    )
  );

-- Circles are discoverable. Circle posts require membership.
create policy "Signed in mothers can read circles" on public.social_circles
  for select to authenticated using (true);
create policy "Consented mother can create circle" on public.social_circles
  for insert to authenticated
  with check (auth.uid() = created_by and public.social_has_community_consent(auth.uid()));
create policy "Circle creator can update circle" on public.social_circles
  for update to authenticated using (auth.uid() = created_by)
  with check (auth.uid() = created_by);
create policy "Circle creator can delete circle" on public.social_circles
  for delete to authenticated using (auth.uid() = created_by);

create policy "Signed in mothers can read circle members" on public.social_circle_members
  for select to authenticated using (true);
create policy "Mother can join circle herself" on public.social_circle_members
  for insert to authenticated
  with check (auth.uid() = user_id and role = 'member'
    and public.social_has_community_consent(auth.uid()));
create policy "Mother can leave circle herself" on public.social_circle_members
  for delete to authenticated using (auth.uid() = user_id);

-- Feed posts are public to signed-in mothers who joined community.
-- Blocked pairs cannot see or interact with each other.
create policy "Joined mothers can read feed and member circle posts" on public.social_posts
  for select to authenticated using (
    public.social_has_community_consent(auth.uid())
    and not public.social_is_blocked(auth.uid(), user_id)
    and (circle_id is null or public.social_is_circle_member(circle_id, auth.uid()) or user_id = auth.uid())
  );
create policy "Joined mother can post as herself" on public.social_posts
  for insert to authenticated with check (
    auth.uid() = user_id
    and public.social_has_community_consent(auth.uid())
    and (circle_id is null or public.social_is_circle_member(circle_id, auth.uid()))
  );
create policy "Owner can update post" on public.social_posts
  for update to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id
    and (circle_id is null or public.social_is_circle_member(circle_id, auth.uid())));
create policy "Owner can delete post" on public.social_posts
  for delete to authenticated using (auth.uid() = user_id);

create policy "Joined mothers can read comments" on public.social_comments
  for select to authenticated using (
    public.social_has_community_consent(auth.uid())
    and not public.social_is_blocked(auth.uid(), user_id)
    and exists (select 1 from public.social_posts p where p.id = post_id)
  );
create policy "Joined mother can comment as herself" on public.social_comments
  for insert to authenticated with check (
    auth.uid() = user_id
    and public.social_has_community_consent(auth.uid())
    and exists (
      select 1 from public.social_posts p
      where p.id = post_id and not public.social_is_blocked(auth.uid(), p.user_id)
    )
  );
create policy "Owner can update comment" on public.social_comments
  for update to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "Owner can delete comment" on public.social_comments
  for delete to authenticated using (auth.uid() = user_id);

create policy "Joined mothers can read likes" on public.social_likes
  for select to authenticated using (
    public.social_has_community_consent(auth.uid())
    and not public.social_is_blocked(auth.uid(), user_id)
  );
create policy "Joined mother can like as herself" on public.social_likes
  for insert to authenticated with check (
    auth.uid() = user_id
    and public.social_has_community_consent(auth.uid())
    and exists (
      select 1 from public.social_posts p
      where p.id = post_id and not public.social_is_blocked(auth.uid(), p.user_id)
    )
  );
create policy "Mother can remove own like" on public.social_likes
  for delete to authenticated using (auth.uid() = user_id);

create policy "Joined mothers can read active stories" on public.social_stories
  for select to authenticated using (
    expires_at > now()
    and public.social_has_community_consent(auth.uid())
    and not public.social_is_blocked(auth.uid(), user_id)
  );
create policy "Joined mother can add own story" on public.social_stories
  for insert to authenticated with check (
    auth.uid() = user_id and public.social_has_community_consent(auth.uid())
  );
create policy "Owner can delete story" on public.social_stories
  for delete to authenticated using (auth.uid() = user_id);

create policy "Mother can read own and accepted friendships" on public.social_friendships
  for select to authenticated using (
    auth.uid() in (requester_id, addressee_id)
    or (status = 'accepted' and public.social_has_community_consent(auth.uid()))
  );
create policy "Joined mother can send friend request" on public.social_friendships
  for insert to authenticated with check (
    auth.uid() = requester_id and status = 'pending'
    and public.social_has_community_consent(auth.uid())
    and public.social_has_community_consent(addressee_id)
    and not public.social_is_blocked(auth.uid(), addressee_id)
  );
create policy "Addressee can answer friend request" on public.social_friendships
  for update to authenticated using (auth.uid() = addressee_id and status = 'pending')
  with check (auth.uid() = addressee_id and status in ('accepted', 'declined'));
create policy "Either friend can remove friendship" on public.social_friendships
  for delete to authenticated using (auth.uid() in (requester_id, addressee_id));

create policy "Mother can read own blocks" on public.social_blocks
  for select to authenticated using (auth.uid() = blocker_id);
create policy "Mother can block as herself" on public.social_blocks
  for insert to authenticated with check (auth.uid() = blocker_id);
create policy "Mother can unblock herself" on public.social_blocks
  for delete to authenticated using (auth.uid() = blocker_id);

create policy "Member can read conversation" on public.social_conversations
  for select to authenticated using (public.social_is_conversation_member(id, auth.uid()));
create policy "Member can read conversation members" on public.social_conversation_members
  for select to authenticated using (public.social_is_conversation_member(conversation_id, auth.uid()));
create policy "Member can update own read time" on public.social_conversation_members
  for update to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Member can read messages" on public.social_messages
  for select to authenticated using (public.social_is_conversation_member(conversation_id, auth.uid()));
create policy "Friend member can send message" on public.social_messages
  for insert to authenticated with check (
    auth.uid() = sender_id
    and public.social_has_community_consent(auth.uid())
    and public.social_is_conversation_member(conversation_id, auth.uid())
    and not exists (
      select 1 from public.social_conversation_members m
      where m.conversation_id = conversation_id
        and m.user_id <> auth.uid()
        and public.social_is_blocked(auth.uid(), m.user_id)
    )
  );
create policy "Sender can delete own message" on public.social_messages
  for delete to authenticated using (auth.uid() = sender_id);

create policy "Mother can read own notifications" on public.social_notifications
  for select to authenticated using (auth.uid() = user_id);
create policy "Mother can update own notifications" on public.social_notifications
  for update to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "Mother can delete own notifications" on public.social_notifications
  for delete to authenticated using (auth.uid() = user_id);

create policy "Mother can read own saved posts" on public.social_saved_posts
  for select to authenticated using (auth.uid() = user_id);
create policy "Mother can save post herself" on public.social_saved_posts
  for insert to authenticated with check (
    auth.uid() = user_id and public.social_has_community_consent(auth.uid())
  );
create policy "Mother can remove own saved post" on public.social_saved_posts
  for delete to authenticated using (auth.uid() = user_id);

create policy "Joined mothers can read follows" on public.social_follows
  for select to authenticated using (public.social_has_community_consent(auth.uid()));
create policy "Mother can follow as herself" on public.social_follows
  for insert to authenticated with check (
    auth.uid() = follower_id
    and public.social_has_community_consent(auth.uid())
    and public.social_has_community_consent(following_id)
    and not public.social_is_blocked(auth.uid(), following_id)
  );
create policy "Mother can unfollow herself" on public.social_follows
  for delete to authenticated using (auth.uid() = follower_id);

create policy "Mother can read own hidden posts" on public.social_hidden_posts
  for select to authenticated using (auth.uid() = user_id);
create policy "Mother can hide post herself" on public.social_hidden_posts
  for insert to authenticated with check (
    auth.uid() = user_id and public.social_has_community_consent(auth.uid())
  );
create policy "Mother can unhide own hidden post" on public.social_hidden_posts
  for delete to authenticated using (auth.uid() = user_id);

-- Reports are write-only in the app. Moderation reads them with service role.
create policy "Mother can report as herself" on public.social_reports
  for insert to authenticated with check (
    auth.uid() = reporter_id and public.social_has_community_consent(auth.uid())
  );

-- One public media bucket for avatars, posts, stories and circles.
-- Public read means anyone with a picture link can open it. Uploads are
-- limited to a folder named with the signed-in user's id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'community-media', 'community-media', true, 8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Anyone can read community media" on storage.objects
  for select to public using (bucket_id = 'community-media');
create policy "Joined mother can upload own community media" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'community-media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.social_has_community_consent(auth.uid())
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif')
  );
create policy "Mother can replace own community media" on storage.objects
  for update to authenticated using (
    bucket_id = 'community-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  ) with check (
    bucket_id = 'community-media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif')
  );
create policy "Mother can delete own community media" on storage.objects
  for delete to authenticated using (
    bucket_id = 'community-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
