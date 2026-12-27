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
block, edit or delete own post, saved posts from Profile, friend requests,
people you may know, friends, circles, friend chat and notifications. Tapping a
mother name or photo opens her public profile with Add friend, Message, Follow
or Unfollow, Report, Block, photos, friends and posts. Bio and location show
there only if she added them. Bottom Profile opens the existing Mamagist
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

Tapping any story, including your own story, opens the story viewer. The
plus button adds another story. Phone back button or back gesture closes
only the top Community layer first: picture viewer, story viewer, share
sheet, three-dot menu, public profile, chat or public preview. It stays in
Community instead of leaving for Home. Swipe down on a picture or story is
only an extra close way.

Public profile privacy migration:
`supabase/migrations/20261225180000_social_public_profile_privacy.sql`.
Run it once after `20261225170000_social_community.sql`, before tapping
Update app for this frontend if possible. The frontend falls back to safe
columns only if it is deployed first, but the database lock is not complete
until the SQL runs. After it runs, other mothers read only name, picture,
bio and location through `social_public_profiles`, and only when both
mothers joined Community and neither blocked the other. Direct reads and
writes on `profiles` are closed to signed-in users. Her own profile, joining
and saving use RPCs that only touch her own row. `private_profiles` stays
owner-only, so week, due date, stage, state, first baby and settings never
show to another mother.

Own Profile has View as public. It opens the outsider public profile view
with name, picture, bio, location, posts, photos and friends only, plus a
clear Back to my profile exit. Phone back also closes the preview.

Profile picture update is direct: tap the picture or camera badge on the
main Profile or in the profile card only. Choose
a picture, adjust the square crop with zoom and move controls, then Use this
picture. It uploads to community-media, saves avatar_url through the own
profile RPC, reloads Community or Profile, and removes the old own storage
file when possible. Remove picture clears avatar_url and deletes the own
storage file when possible. No migration is needed because the existing
bucket, delete policy and public profile RPC cover it.

Community header has no Real community banner and no saved bookmark. Saved
posts open from Profile. Red badges show friend requests, unread chats and
unread notifications. Create Story is first, Your Story is next when posted,
and plus adds another story. Composer avatar opens her own public profile.
Profile picture camera update stays on main Profile only.

Notifications migration:
`supabase/migrations/20261225190000_social_notifications_admin_reports.sql`.
Run it once after the social and public profile privacy migrations. Kinds are
friend_request, friend_accepted, post_like, post_comment, message, follow,
circle_post and report_answer. There is no mention system. Reports are admin
only through `public.user_roles` role `admin`: list, resolve, dismiss, hide
reported post or comment, and block reported user from Community. Normal
mothers cannot read reports.

Admin panel migration:
`supabase/migrations/20261226120000_social_admin_panel_counts.sql`.
Run it once after the notifications and admin reports migration. It adds
admin-only counts for total users, joined Community, posts, live stories,
comments and reports waiting. The panel is hidden in Profile for an admin
only. Community has no shield or Reports entry.

## Community profile, cover and life events (2026-12-26)

- Own Profile and public profile use one Facebook style social profile: back arrow, name, three dots, cover photo, centered overlapping profile picture, centered name, friends, followers, following and posts counts, centered user-written bio, centered optional location, All, Photos and Friends, Personal details with location only, Friends See all and timeline posts. Profile content uses 16px side padding, Posts heading comes before the composer, post pictures run edge to edge, and post text and actions stay padded.
- Private pregnancy week, due date, stage, state and first baby stay owner-only under My pregnancy details in the own profile menu. They are not copied into Community tables or public profile views.
- Composer arrangement is avatar, status box, image icon, then Photo, Story and Life event. Tapping opens a full clean Create post page with large paragraph text. No Reels or video.
- Life event is chosen by the user only. Choices are Baby born, Naming ceremony, Baby first steps, Back to work or her own words. Nothing is filled from pregnancy data.
- Changing profile picture creates an updated profile picture post. Changing cover creates an updated cover photo post. Removing either creates no post.
- Follow and friend stay separate. A new accepted friendship creates follow rows both ways by database trigger. Unfollowing a friend keeps the friendship.
- Database change is `supabase/migrations/20261226160000_social_profile_cover_life_events.sql`: cover_url, post kind and life_event, 10000 character post body, public profile view and own profile RPCs with cover, and friend acceptance follow trigger. It must be run live once after push.

## Community notifications, photo albums and load speed (2026-12-26)

- Community top row is Home, Friends, Circles, Chat and Notifications. There is no top Profile and no duplicate bell. Notifications carries the red unread badge and marks notifications read when opened. Bottom Profile remains the own profile.
- Profile header back, name and three dots sit a little lower. Cover, profile picture, timeline and feed post pictures and Photos grid pictures open the full picture viewer with zoom and phone back. Own profile and cover cameras are small round buttons. Each opens a sheet with View, Change and Remove options, with no big cover buttons on the photo.
- Photos uses Post Photos on own profile and albums Uploads, Cover photos and Profile pictures with counts and grids. Albums derive from post kind, story pictures and current avatar or cover. No fake album data and no Create Album.
- Feed and profile post three-dot menus show Save photo to phone beside Save post when the post has a picture. Picture viewer three dots also has Save photo to phone. Own picture viewer menu has Make Profile Picture, Make cover photo and Delete. Other mothers pictures only get Save photo to phone. Making profile or cover creates the matching update post. Deleting a current avatar or cover clears it before deleting its post.
- Community load was serial: own profile, then people, then the main table batch, then admin status, with no cache on return. People, tables and admin status now load in parallel after consent is known, selected columns replace star selects, Community and Profile share one React Query cache, and a session cache renders public Community data at once while fresh data loads behind it. Session cache excludes chats, notifications, hidden posts, saved state, pending requests, admin state, private pregnancy data and Debby data. Skeleton shows only before first data.

## Community comment replies and reactions (2026-12-26)

- Tapping Comment opens a bottom sheet over the feed with drag handle, post like summary, Like, Comment and Share actions, Most relevant comments and Write a comment. Swipe down, close or phone back closes the sheet and leaves feed scroll position unchanged. Comments do not expand inline.
- Each comment and reply shows avatar, bubble, time, Like and Reply, plus reaction count and top reaction icons. Tap Like toggles Like. Long press opens Like, Love, Haha, Care, Sad and Angry. One reaction per mother per comment.
- Reply opens a full Replies page with parent comment, nested replies and a focused input prefilled with the person name. Replies are one level in data. Replying to a reply stays in the same thread and mentions that person in the draft. Comment count includes replies.
- Own comment or reply can be deleted. Other mothers comments can be reported or blocked. Admin report hide covers comments and replies through comment_id.
- Database change is `supabase/migrations/20261226170000_social_comment_replies_reactions.sql`: parent_comment_id with one-level validation, social_comment_reactions with RLS, notification comment_id, comment_reply and comment_reaction kinds, and notify trigger updates. It must be run live once after `20261226160000`. Demo comments, replies and reactions stay local on the phone.

## Post dividers and timestamps

Feed, circle, saved, profile timeline and demo posts sit in white sections separated by a thick light gray band like Facebook. Dark mode uses black sections with a dark gray band.

Timestamps read Just now under one minute, then 1m to 59m, 1h to 23h, 1d to 6d, then month and day, with the year added for earlier years. Values round down. Exact date and time are in the title and aria label. Posts, comments, replies, stories, notifications and chats use the same helper.

## Sticky header

The Mamagist title row and Home, Friends, Circles, Chat and Notifications tab row stay fixed at the top while Community content scrolls under them, in real Community and the demo fallback. Circles is full screen like Facebook Groups: opening Circles hides that main Community toolbar and shows back, Circles, plus and search, then Your Circles, Posts and Discover. Inside one circle only the circle top bar shows. Back from a circle returns to the Circles list. Back from the Circles list returns Community Home and the main toolbar returns. Composer, stories and posts are not sticky.

## Community username, joining and verified badge (2026-12-26)

- Display names may repeat. Username is unique, lowercase, 3 to 20
  characters, starts with a letter and may contain letters, numbers, dot and
  underscore. Nicknames may be used. Joining Community requires display name,
  username and agreement to Community rules and privacy. Profile picture, bio
  and location are requested with Skip. Username may be changed once every
  30 days. Existing joined mothers without a username finish it before using
  Community, keeping posts, friends, chats, picture, bio and location.
- Username shows under the name on profiles, in people search, people you may
  know and friend requests. It does not show on every post or comment.
  Verified official accounts show a wine badge beside the name in posts,
  comments, replies, stories, chat, profiles, people lists and notifications.
  Normal mothers have no badge.
- Reserved usernames and display names for Mamagist, Debby, admin and support
  cannot be taken by normal mothers. Impersonation can be reported from post,
  profile and comment menus. Pregnancy week, due date, stage, state and first
  baby status stay private and are not Community joining fields.
- Migration `20261226190000_social_username_badge_joining.sql` adds
  `username_changed_at` and `is_verified`, normalizes existing usernames,
  clears only invalid, reserved or duplicate usernames for completion, adds
  the lower-case unique index and format check, recreates the public profile
  view with username and badge only, and adds join, save, availability and
  admin assignment RPCs. Old join and save RPCs remain for the deploy gap and
  cannot set username or badge. Direct `profiles` writes stay closed.
- Later official assignment is admin only. After the real Mamagist and Debby
  accounts exist, Daniel signs in as admin and calls
  `social_admin_assign_official_identity(account_id, display_name, username, true)`
  for each account, or uses service role in Supabase. Normal mothers cannot
  call it successfully and cannot set their own badge.

## Community Circles Facebook layout (2026-12-26)

- Circles opens on Your Circles, with Posts and Discover beside it. Your
  Circles lists joined circles only, pinned first, then new posts and recent
  activity, then name. Posts shows posts from joined circles only. Discover
  shows unjoined public circles only. Search filters the open subtab by
  circle name and description. Home feed still shows main feed posts only;
  joined-circle feed ranking is later research and was not changed here.
- Inside a circle is a dedicated view with cover picture, public member
  count, member faces, Invite, Posts, About, Photos and Members. Composer
  opens the full Create post page already set to that circle. Phone back
  returns to the Circles list and stays in Community. Circle posts reuse the
  normal post card actions. Photos opens the existing picture viewer with
  Save photo.
- The circle three-dot menu is Manage your content, Pin or Unpin circle,
  Share, Report circle, Manage notifications and Leave circle. Invite and
  share to a friend use existing friend chat. No fake invite record is made.
- Creating a public circle joins the creator at once as circle admin through
  one RPC. Reserved Mamagist, Debby, Admin and Support names and duplicate
  circle names are blocked for normal mothers. Seeded Mother Support, Daily
  Help and Ask Mothers belong to Mamagist and are moderated by global admin.
  Circle admin can edit her circle, remove a normal member, make another
  member admin and hide a post inside her circle. A circle admin cannot
  remove another admin. A sole admin of a mother-created circle must make
  another admin before leaving.
- Migration `20261226200000_social_circles_facebook_layout.sql` adds member
  last seen, pin and notification choice, circle reports, atomic create and
  admin RPCs, mute-aware circle post notifications and admin report circle
  fields. Existing members start last seen at migration time so no false
  huge new-post count appears. Direct circle and member writes are closed
  where an RPC must check the actor, so a mother cannot make herself admin,
  remove another mother, edit another circle or read reports. Frontend falls
  back to old circle fields before the SQL is live and does not lock mothers
  out of Community.
- Demo fallback mirrors Your Circles, Posts, Discover, inside circle, menu
  and create locally, clearly labelled demo.

## Community shared posts (2026-12-26)

- Sharing to feed or a circle creates a real outer post pointing at the original post with `shared_from_post_id`. Original words and picture are not copied and no Shared from line is written.
- Outer post shows sharer, Follow when applicable, time and public mark, optional caption, then a bordered inner original card with original author, username, badge, time, words and picture. Like, Comment and Share belong to the outer post.
- A viewer can read an outer share only when she can also read the original. Circle posts therefore cannot leak to nonmembers through sharing. Blocked pairs stay respected.
- Deleted or admin-hidden originals show Post unavailable inside the outer share. Outer caption, likes and comments stay. Editing a share edits caption only. Deleting a share deletes outer post only.
- Original author receives a `post_share` notification. Friend chat and outside sharing send clean original words and picture link without a Shared from line.
- Legacy copied shares beginning with Shared from are cleaned in display only. Database rows are not deleted or guessed backfilled.
- Migration `20261226210000_social_shared_posts.sql` must run live after push. Before it runs, sharing falls back to clean copied words and picture so Community does not lock.

## Refresh navigation (2026-12-26)

Community place lives in validated address search values: tab, Circles subtab, circle id, circle inner tab, chat id and person id. Refresh, phone back, forward and reopening a copied Community link stay on the same tab, circle, chat or public profile. Invalid ids fall back inside Community, not app Home. No message text, health data, due date or private pregnancy detail goes in the address. Profile view also lives in its address. Auth loading waits for the saved browser session check before deciding signed out, so refresh does not bounce through login to Home.

## Community early growth (2026-12-26)

- Community Home feed mixes normal posts with posts from joined circles, newest first. A pinned circle gets a small six-hour ordering lift only. Circle posts show an In circle label and tapping it opens that circle full screen. Hidden, blocked and admin-hidden rules stay. A quiet circle with notifications off leaves Home feed but stays visible inside the circle and Circles Posts. Nonmembers never receive circle posts in Home feed, and shared-post privacy still applies.
- People you may know is ranked with mutual friends first, then shared joined circles, follows, profile picture and bio completeness, and recent Community activity. Reason text is shown with username and badge. Friends tab has the full list and Home feed has one compact horizontal section after the first few posts or in the empty feed. Add friend, Follow or Following and Remove suggestion are available. Remove suggestion hides only that suggestion for 90 days. No phone contacts, pregnancy week, due date, stage or private location is used.
- Personal invite links use `/invite/:username`. Circle invite links add `?circle=:slug`. Invite actions are in Friends, People You May Know empty state, Home empty state, Profile menu and inside-circle Invite. Native share, WhatsApp and copy link are supported.
- Invite landing is public and safe. It shows Mamagist logo, inviter public name, picture, username and badge, plus circle name and description when present. Signed-out visitors store only username and circle slug on the phone for up to 30 days. Attribution is claimed only before Community joining, first valid inviter wins, self invite and already-joined attribution are refused, and completion after joining sends at most one `invite_joined` notification with an hourly safety limit. Old usernames do not resolve. No user id is in the public link.
- Migration `20261226220000_social_growth_invites_suggestions.sql` adds removed suggestions with RLS, invite attributions with no direct mother table access, invite preview, claim and complete RPCs, and the `invite_joined` notification kind. Before SQL is live, ranking and feed still work, remove suggestion works for the current screen, signed-in invite preview uses the safe public profile view, and attribution waits plainly.
- Demo fallback mirrors joined circle Home posts, quiet circles, ranked suggestions with reasons, local remove, compact Home suggestions and local demo invite sheets.

## Security batch (2026-12-26)

- Post audience choices, a private Close Friends list and named include
  or exclude choices decide who can read each post. Audience is checked
  in the database, not only hidden in the app.
- A Mamagist helper can see reported content only. Reports do not open
  a mother's posts or friend messages to a helper.
- Spam limits slow very fast posting and messaging without blocking
  normal mothers.
- `SafeText.tsx` renders post and comment text as plain text. Only http
  and https links linkify. Outside links warn with the full address
  before opening in a new tab with noopener and noreferrer. Links to
  mamagist.vercel.app open directly. No HTML from a post is rendered.
- `imagePrepare.ts` re-encodes pictures on the phone before upload.
  Avatar caps at 1024, cover and circle at 1600, post and story at
  2048 on the longest side. Output is JPEG quality 0.85 with metadata
  stripped and rotation fixed. SVG is refused. GIF becomes a still
  JPEG. A picture that cannot decode, such as HEIC on a browser
  without support, fails with a plain message and the original file is
  never uploaded as a fallback. Callers in upload flows must use this
  helper for every community picture.
- App lock, password rules, signup honeypot and Vercel headers are app
  wide. See the security batch section in `ARCHITECTURE.md` and
  `docs/SECURITY_AND_BACKUP.md`. The parent or owner must verify the
  Supabase Auth settings in the dashboard.

- Post words show the first paragraph in feeds with Facebook style …see more. Tapping it expands the exact remaining paragraphs in place and See less wraps them again. A very long first paragraph is shortened in the feed. This applies to Home, profile, Circles, Saved and shared posts. Comments stay unchanged.
