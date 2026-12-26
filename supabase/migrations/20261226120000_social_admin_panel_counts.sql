-- Mamagist hidden Admin panel counts.
-- Run once in the Supabase SQL editor for project rgmsaopxjmirvxslrtxk,
-- after 20261225190000_social_notifications_admin_reports.sql.
-- Do not run the old 20261126090000 community migration.
--
-- Counts only. No names, pregnancy details, dates, chats or other
-- private health data leave this function. Only a signed-in user with
-- role 'admin' in public.user_roles can call it.

create or replace function public.social_admin_counts()
returns table (
  total_users bigint,
  joined_community bigint,
  posts bigint,
  stories bigint,
  comments bigint,
  reports_waiting bigint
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
    (select count(*) from auth.users),
    (
      select count(*)
      from public.profiles p
      where p.community_consent_at is not null
        and not exists (
          select 1
          from public.social_user_suspensions s
          where s.user_id = p.id
        )
    ),
    (select count(*) from public.social_posts),
    (
      select count(*)
      from public.social_stories
      where expires_at > now()
    ),
    (select count(*) from public.social_comments),
    (
      select count(*)
      from public.social_reports
      where status = 'open'
    );
end;
$$;

revoke all on function public.social_admin_counts() from public;
revoke all on function public.social_admin_counts() from anon;
grant execute on function public.social_admin_counts() to authenticated;
