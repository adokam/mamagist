# community

`/community` uses the real social backend when the migration
`supabase/migrations/20261225170000_social_community.sql` has been applied.
Until then it clearly falls back to the approved demo design, so the app does
not break before the database is ready.

Real Community has a consent screen before joining. It explains that name,
profile picture, posts, stories, comments and optional bio or location can be
seen by joined mothers, and that community pictures can be opened by anyone
with the picture link. Pregnancy week, stage, dates, private state, Debby
chats and health information are not shown.

People you may know and friend requests show name and photo only. Real names
only are used in Community. No mother label, week label or stage label is
shown.

Real features wired in the frontend: feed posts with picture upload, stories,
likes, comments, save post, share, hide or unhide, follow or unfollow, report,
block, edit or delete own post, saved posts from the bookmark, friend requests,
people you may know, friends, circles, friend chat and notifications. Tapping a
mother name or photo opens her public profile with Add friend, Message, Follow
or Unfollow, Report, Block, photos, friends and posts. Bio and location show
there only if she added them. The Profile tab opens the existing Mamagist
profile route, where name, picture, bio and optional location can be edited.
There is no separate community profile.

The old `20261126090000` community migration must not be run. The new social
migration replaces it. Do not claim the backend is live until the new SQL has
been applied and tested with real accounts.
