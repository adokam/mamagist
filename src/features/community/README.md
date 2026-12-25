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
likes, comments, save post, hide or unhide, follow or unfollow, report,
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

Post pictures show the full picture without crop on a peach background.
Tapping a post picture opens a full viewer with author, caption, like and
comment actions, close, pinch zoom and double tap zoom. Share opens a sheet:
share to feed, share to a joined circle, send to a friend in chat, or share
outside Mamagist. Shared feed and circle posts keep the original author name
in the post words. Friend share sends the words and picture link in chat.
No extra migration is needed for this sharing because it uses social_posts,
social_circle_members, social_conversations and social_messages.
