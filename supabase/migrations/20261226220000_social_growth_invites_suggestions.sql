-- Mamagist early Community growth.
-- Adds removed People You May Know suggestions, personal and circle invite
-- attribution, and one invite_joined notification kind.
-- Non-destructive. No pregnancy, health, email or private profile data is
-- exposed by the invite preview.

create table if not exists public.social_removed_suggestions (
  user_id uuid not null references auth.users(id) on delete cascade,
  suggested_user_id uuid not null references auth.users(id) on delete cascade,
  removed_at timestamptz not null default now(),
  primary key (user_id, suggested_user_id),
  check (user_id <> suggested_user_id)
);

create index if not exists social_removed_suggestions_user_idx
  on public.social_removed_suggestions (user_id, removed_at desc);

alter table public.social_removed_suggestions enable row level security;

drop policy if exists "Mother can read own removed suggestions"
  on public.social_removed_suggestions;
create policy "Mother can read own removed suggestions"
  on public.social_removed_suggestions
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Mother can remove own suggestion"
  on public.social_removed_suggestions;
create policy "Mother can remove own suggestion"
  on public.social_removed_suggestions
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and suggested_user_id <> auth.uid()
    and public.social_has_community_consent(auth.uid())
    and public.social_has_community_consent(suggested_user_id)
    and not public.social_is_blocked(auth.uid(), suggested_user_id)
  );

drop policy if exists "Mother can refresh own removed suggestion"
  on public.social_removed_suggestions;
create policy "Mother can refresh own removed suggestion"
  on public.social_removed_suggestions
  for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and suggested_user_id <> auth.uid()
    and public.social_has_community_consent(auth.uid())
    and public.social_has_community_consent(suggested_user_id)
    and not public.social_is_blocked(auth.uid(), suggested_user_id)
  );

drop policy if exists "Mother can restore own removed suggestion"
  on public.social_removed_suggestions;
create policy "Mother can restore own removed suggestion"
  on public.social_removed_suggestions
  for delete to authenticated
  using (auth.uid() = user_id);

revoke all on public.social_removed_suggestions from public;
revoke all on public.social_removed_suggestions from anon;
grant select, insert, update, delete
  on public.social_removed_suggestions to authenticated;
grant all on public.social_removed_suggestions to service_role;

create table if not exists public.social_invite_attributions (
  invitee_id uuid primary key references auth.users(id) on delete cascade,
  inviter_id uuid not null references auth.users(id) on delete cascade,
  circle_id uuid references public.social_circles(id) on delete set null,
  claimed_at timestamptz not null default now(),
  completed_at timestamptz,
  notified_at timestamptz,
  check (invitee_id <> inviter_id)
);

create index if not exists social_invite_attributions_inviter_idx
  on public.social_invite_attributions (inviter_id, claimed_at desc);

alter table public.social_invite_attributions enable row level security;

-- No direct table access for mothers. Claim and complete go through the
-- checked functions below, so attribution cannot be forged for another user.
revoke all on public.social_invite_attributions from public;
revoke all on public.social_invite_attributions from anon;
revoke all on public.social_invite_attributions from authenticated;
grant all on public.social_invite_attributions to service_role;

alter table public.social_notifications
  drop constraint if exists social_notifications_kind_check;
alter table public.social_notifications
  add constraint social_notifications_kind_check check (
    kind in (
      'friend_request','friend_accepted','post_like','post_comment','message',
      'follow','circle_post','report_answer','comment_reply','comment_reaction',
      'post_share','invite_joined'
    )
  );

-- Public invite preview. Signed-out visitors receive only public display
-- name, username, badge, picture and public circle words. User ids are
-- returned only to a signed-in joined mother who is not blocked.
create or replace function public.social_invite_preview(
  p_username text,
  p_circle_slug text default null
)
returns table (
  inviter_id uuid,
  display_name text,
  username text,
  is_verified boolean,
  avatar_url text,
  circle_id uuid,
  circle_slug text,
  circle_name text,
  circle_description text,
  circle_image_url text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  clean_username text := lower(trim(coalesce(p_username, '')));
  clean_slug text := nullif(lower(trim(coalesce(p_circle_slug, ''))), '');
  viewer uuid := auth.uid();
  can_see_ids boolean := false;
begin
  if clean_username !~ '^[a-z][a-z0-9._]{2,19}$' then
    return;
  end if;
  if clean_slug is not null and clean_slug !~ '^[a-z0-9-]{2,60}$' then
    return;
  end if;
  if clean_slug is not null and not exists (
    select 1 from public.social_circles c where c.slug = clean_slug
  ) then
    return;
  end if;

  return query
  select
    case
      when viewer is not null
       and public.social_has_community_consent(viewer)
       and not public.social_is_blocked(viewer, p.id)
      then p.id else null
    end,
    p.display_name,
    p.username,
    coalesce(p.is_verified, false),
    p.avatar_url,
    case
      when viewer is not null
       and public.social_has_community_consent(viewer)
       and not public.social_is_blocked(viewer, p.id)
      then c.id else null
    end,
    c.slug,
    c.name,
    c.description,
    c.image_url
  from public.profiles p
  left join public.social_circles c on c.slug = clean_slug
  where lower(p.username) = clean_username
    and p.community_consent_at is not null
    and not exists (
      select 1 from public.social_user_suspensions s where s.user_id = p.id
    )
    and (
      viewer is null
      or viewer = p.id
      or not public.social_is_blocked(viewer, p.id)
    )
  limit 1;
end;
$$;

revoke all on function public.social_invite_preview(text, text) from public;
grant execute on function public.social_invite_preview(text, text) to anon;
grant execute on function public.social_invite_preview(text, text) to authenticated;

-- Claim is allowed only before the invitee joins Community. The first valid
-- inviter wins, so a later link cannot steal attribution.
create or replace function public.social_claim_invite(
  p_username text,
  p_circle_slug text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  clean_username text := lower(trim(coalesce(p_username, '')));
  clean_slug text := nullif(lower(trim(coalesce(p_circle_slug, ''))), '');
  inviter uuid;
  circle uuid;
  existing public.social_invite_attributions%rowtype;
  recent_claims integer;
begin
  if me is null then
    return 'signed-out';
  end if;
  if public.social_has_community_consent(me) then
    return 'already-joined';
  end if;
  if clean_username !~ '^[a-z][a-z0-9._]{2,19}$' then
    return 'invalid';
  end if;

  select p.id into inviter
  from public.profiles p
  where lower(p.username) = clean_username
    and p.community_consent_at is not null
    and not exists (
      select 1 from public.social_user_suspensions s where s.user_id = p.id
    )
  limit 1;

  if inviter is null then
    return 'invalid';
  end if;
  if inviter = me then
    return 'self';
  end if;
  if public.social_is_blocked(me, inviter) then
    return 'blocked';
  end if;

  if clean_slug is not null then
    select c.id into circle
    from public.social_circles c
    where c.slug = clean_slug
    limit 1;
    if circle is null then
      return 'invalid-circle';
    end if;
  end if;

  select * into existing
  from public.social_invite_attributions a
  where a.invitee_id = me;

  if found then
    if existing.inviter_id = inviter then
      return 'claimed';
    end if;
    return 'already-claimed';
  end if;

  select count(*) into recent_claims
  from public.social_invite_attributions a
  where a.inviter_id = inviter
    and a.claimed_at > now() - interval '24 hours';

  if recent_claims >= 100 then
    return 'rate-limited';
  end if;

  insert into public.social_invite_attributions (invitee_id, inviter_id, circle_id)
  values (me, inviter, circle)
  on conflict (invitee_id) do nothing;

  return 'claimed';
end;
$$;

revoke all on function public.social_claim_invite(text, text) from public;
revoke all on function public.social_claim_invite(text, text) from anon;
grant execute on function public.social_claim_invite(text, text) to authenticated;

-- Complete runs after Community joining. It marks completion once and sends
-- at most one invite_joined notification, with an hourly safety limit.
create or replace function public.social_complete_invite()
returns table (
  inviter_id uuid,
  display_name text,
  username text,
  is_verified boolean,
  avatar_url text,
  circle_id uuid,
  circle_slug text,
  circle_name text,
  circle_description text,
  circle_image_url text,
  notified boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  attribution public.social_invite_attributions%rowtype;
  recent_notifications integer;
  did_notify boolean := false;
begin
  if me is null or not public.social_has_community_consent(me) then
    return;
  end if;

  select * into attribution
  from public.social_invite_attributions a
  where a.invitee_id = me
    and a.completed_at is null
  for update;

  if not found then
    return;
  end if;

  update public.social_invite_attributions
  set completed_at = now()
  where invitee_id = me
    and completed_at is null;

  if not public.social_has_community_consent(attribution.inviter_id)
     or public.social_is_blocked(me, attribution.inviter_id) then
    return;
  end if;

  select count(*) into recent_notifications
  from public.social_notifications n
  where n.user_id = attribution.inviter_id
    and n.kind = 'invite_joined'
    and n.created_at > now() - interval '1 hour';

  if attribution.notified_at is null and recent_notifications < 20 then
    insert into public.social_notifications (user_id, actor_id, kind, body)
    values (
      attribution.inviter_id,
      me,
      'invite_joined',
      'joined Mamagist from your invite'
    );
    update public.social_invite_attributions
    set notified_at = now()
    where invitee_id = me;
    did_notify := true;
  end if;

  return query
  select
    p.id,
    p.display_name,
    p.username,
    coalesce(p.is_verified, false),
    p.avatar_url,
    c.id,
    c.slug,
    c.name,
    c.description,
    c.image_url,
    did_notify
  from public.profiles p
  left join public.social_circles c on c.id = attribution.circle_id
  where p.id = attribution.inviter_id
  limit 1;
end;
$$;

revoke all on function public.social_complete_invite() from public;
revoke all on function public.social_complete_invite() from anon;
grant execute on function public.social_complete_invite() to authenticated;
