# Mamagist Architecture

## Folders

- `src/features/auth` - Sign up, sign in, sign out, session handling.
  - `AuthProvider` / `useAuth`: restores the session on app load, listens for sign in and sign out, exposes `user`, `loading` and `signOut`.
  - `AuthGuards`: `RequireAuth` (used by the `_tabs` layout) and `GuestOnly` (used by /login and /signup), plus the loading screen shown while the session is checked.
  - `SignupPage` (/signup, step 1 of 3) and `LoginPage` (/login). Form rules are in `validation.ts`; friendly error messages in `authErrors.ts`.
- `src/features/profile` - Public profile (profiles) and private profile (private_profiles).
- `src/features/pregnancy-calculator` - Due date, current week and trimester calculations.
- `src/features/daily-checklist` - Daily tasks and per-day completions.
- `src/features/home` - The Home screen at /home (greeting, pregnancy or baby card, checklist, Ask Debby, daily feeling check-in, Tools grid, tip of the week).
- `src/features/ai-chat` - Ask Debby chat. Talks only to the debby-chat edge function.
- `src/features/notifications` - Push permission, subscriptions, reminder settings.
- `src/features/settings` - Language, timezone, reminders, legal links, account deletion.
- `src/features/community` - Real community frontend with clear demo fallback until the social migration is applied.
- `src/components` - Shared UI components; `ui/` holds base shadcn components.
- `src/components/BottomBar.tsx` - Shared bottom bar (Home, Debby, Community, Daily, Profile). Shown on pages under the `_tabs` layout route; /login and /signup have no bar.
- `src/legal` - Terms of use and privacy policy pages (/terms, /privacy). All legal details live in one place, `src/legal/legalInfo.ts` (company name, contact email, address, data region, backup days, last updated, court city) — both pages read those constants, so fill them in there. The legal text is a draft for review by a Nigerian lawyer before launch.
- Route rules: signed-out visitors on /home, /debby, /community, /daily or /profile go to /login. Signed-in users on /login or /signup go to /home. /terms and /privacy are open to everyone. The bottom bar is hidden on /login, /signup, /terms and /privacy.
- `docs/design` - The design screenshots. Every screen must match them.
- `src/config` - App-wide constants (`constants.ts`). No secrets.
- `src/integrations/supabase` - Generated Supabase client and database types. Do not edit by hand.
- `src/routes` - App pages (TanStack Router, file-based).
- `supabase/migrations` - Every database change, one SQL file per concern, applied in order.
- `supabase/functions` - Edge functions (debby-chat, send-daily-reminders). Not created yet.

## Tables (row level security is on for every table)

Every user_id / id that points to auth.users uses ON DELETE CASCADE: deleting an account deletes all her rows.

- `profiles` - Any signed-in user can read. Only the owner can insert or update.
- `private_profiles` - Only the owner can read, insert or update. Nobody else can read it. updated_at auto-updates. Holds `health_consent_at` (when she agreed to the use of her health information, set by the signup trigger) alongside `terms_accepted_at` and `privacy_accepted_at`.
- `user_roles` - Owner can read her own role. Only the service role can insert, update or delete.
- `daily_tasks` - Signed-in users can read active tasks. No app writes; edited in the Supabase dashboard.
- `task_completions` - Only the owner can read, insert and delete. One row per user, task and day.
- `chats` - One row per Debby chat. Only the owner can read her own chats, rename her own chats (the title column only, 1 to 80 characters) and delete her own chats. She cannot insert: only the debby-chat function creates a chat, on the first message. Deleting a chat deletes its messages. Backend applied by hand in Supabase; recorded for history in migration `20261128120000` (marked already applied, must not be run again).
- `chat_messages` - Owner can read. Only the service role can insert. Nobody can update or delete from the app. Each row has `chat_id` (NULL only for old rows from before multi-chat); deleting a chat deletes its messages.
- `chat_summaries` - Owner can read. Only the service role can write. The owner can clear her own notes by updating her own row with `summary` set to an empty string and `updated_at` set to now — that is the only update the app makes, from Settings ("Clear what Debby remembers").
- `weekly_content` - Signed-in users can read (weeks 1 to 42). No app writes. Rows marked "Draft, pending review" must be reviewed by a doctor or midwife before launch.
- `push_subscriptions` - Only the owner can read, insert and delete. Endpoint is unique.
- `notify_list` - Owner can insert and read her own rows. One row per user and topic.

Signup trigger `on_auth_user_created` (function `handle_new_user`, security definer, fixed search_path) creates a profiles, private_profiles and user_roles (role user) row for every new user.
Migration `20261113100220` replaces `handle_new_user` so it also saves the signup metadata: `full_name` goes into private_profiles.full_name, and when `terms_accepted` is true, terms_accepted_at and privacy_accepted_at are set to now() on the server. The trigger, tables and policies are unchanged.
Migration `20261129120000` (not yet run — the user runs it in the Supabase SQL Editor) adds `health_consent_at` to private_profiles and replaces `handle_new_user` again so it also sets health_consent_at to now() when the signup metadata field `health_consent` is true. The app sends `health_consent: true` in the signUp metadata (`buildSignupMetadata` in `src/features/auth/signupData.ts`); no date is ever sent from the phone.

Storage bucket `avatars`: 1 MB limit, image extensions only, users can only write inside a folder named with their own user id. Currently private (see report).

## How to continue without Lovable

1. Clone the GitHub repository and run `npm install`, then `npm run dev`.
2. Copy `.env.example` to `.env` and fill in the Supabase URL and anon (publishable) key from Supabase > Project Settings > API.
3. Apply database changes with the Supabase CLI: `supabase link --project-ref <ref>` then `supabase db push`. Add new changes as new files in `supabase/migrations`; never edit old ones.
4. Deploy edge functions with `supabase functions deploy <name>`; set secrets (e.g. the Groq key) with `supabase secrets set`.
5. Host the front end on Vercel: import the repository and add the same environment variables in Vercel.
6. `src/integrations/supabase/types.ts` can be regenerated with `supabase gen types typescript --project-id <ref>`.

## Design tokens

Defined in `src/config/theme.ts` as palettes and applied as CSS variables on `<html>` by `applyPalette()` (called from `src/features/settings/darkMode.ts` whenever light/dark mode changes); `src/styles.css` only maps those variables to Tailwind tokens. Use the Tailwind classes (`bg-background`, `bg-card`, `text-ink`, `bg-primary`, ...), never raw hex values in a screen. Tokens are named by job: background, surface, card, ink, muted, line, primary, primary-contrast, accent, alert, alert-border, primary-dark. There is no cream, peach or coral anywhere in the app.

- Font: Nunito (Google Fonts), falling back to system fonts. Corner radius token `--radius` is 1.25rem.

## Switching the theme

The app has four palettes in `src/config/theme.ts` — `wine` (active), `green`, `plum`, and `red` — each with a light and a dark version using the same token names. To switch the whole app to another color, change one word: the `ACTIVE_THEME` constant in `src/config/theme.ts`, e.g. `export const ACTIVE_THEME: ThemeName = "plum";`. No other file needs to change. The light and dark values of every palette pass WCAG contrast 4.5 to 1 for ink on background/card/surface, muted on background, primary-contrast on primary, and ink on accent/alert (checked with a contrast script; see the Wine Peach colour change).

## Pregnancy calculator

Location: src/features/pregnancy-calculator

Plain functions with no screen code and no AI. Other features can reuse them.

- dueDateFromLastPeriod: adds 280 days to the last period date.
- lastPeriodFromDueDate: subtracts 280 days from the due date.
- pregnancyAge: returns weeks, days, and trimester for a given day.
- validateLastPeriod: rejects future dates and dates more than 44 weeks old.

The functions use PREGNANCY_DAYS (280) and MAX_PREGNANCY_WEEKS (44) from src/config/constants.ts. They work on plain calendar dates only, with no time of day. "Today" is the date in the user's own time zone. Unit tests sit next to the functions.

Trimesters: 1 is up to 13 weeks 6 days. 2 is 14 weeks 0 days to 27 weeks 6 days. 3 is 28 weeks and later.

## Signup flow

- /signup: step 1 of 3. Name, email, password, and two required boxes: acceptance of the Terms and Privacy Policy, and a separate consent for the use of her health information, including voice if she uses the microphone or voice call ("I agree that Mamagist can use my health information..."). The Continue button stays disabled until both are ticked. SignUp sends `health_consent: true` in the user metadata next to `full_name` and `terms_accepted`.
- /signup/period: step 2 of 3. Last period date or due date. Saves last_period_date and due_date to private_profiles. Signed in users only.
- /signup/details: step 3 of 3. Stage, first baby, state, and baby birth date (new mothers only). Saves to private_profiles. Signed in users only.

Both step 2 and step 3 can be skipped. The app must work fully with no date. Dates and health details are never logged to the console or to analytics.

## States list

src/config/nigerian-states.ts holds the 36 states and the Federal Capital Territory. It feeds the state dropdown in step 3.

## Home screen

Location: src/features/home. Route: /home.

- Loads her own private_profiles row (full_name, last_period_date, due_date, stage, baby_birth_date, timezone) and, when she is pregnant with a date, the weekly_content tip for her week. Shows loading placeholders, and a friendly message with "Try again" if loading fails.
- Header: a small muted date line ("Thursday, 27 November") in her saved time zone (formatDateLine in `src/features/pregnancy-calculator/calendarDate.ts`, phone time when none is saved), above the bold greeting, with the settings button on the right.
- Greeting: "Good morning" before 12:00, "Good afternoon" from 12:00, "Good evening" from 17:00, in her phone time, with her first name (first word of full_name). The name is never put in the page title.
- Pregnant or no stage, with a date: a primary gradient card with soft round shapes. On the left a 112px progress ring (white track at 25%, white progress stroke with round ends, completed weeks in large bold text with "weeks" under it — ProgressRing in `src/components/ProgressRing.tsx`). On the right a small pill with the trimester name, "27 weeks, 3 days", "Due 14 Feb 2027", and a bold "X days to go" line (daysToGoText in homeSummary.ts; "Due today" on the day, "X days past your due date" after it). Under these, three segments for the 1st, 2nd and 3rd trimester: passed ones white at 70%, the current one solid white, the next ones white at 25%, with small 1st, 2nd, 3rd labels. Past 42 weeks it adds "Please talk to your clinic about your next steps." With only a due date, the rest is worked out with the calculator.
- No date: "Add your due date" card with a calendar icon in an accent circle and an "Add date" button to /pregnancy-date.
- New mother or breastfeeding: "Your baby" card with a baby icon in an accent circle and the baby age (weeks under 12 weeks, then months), or a welcome line with no numbers when there is no birth date. No tip card.
- Every stage: daily feeling check-in card (Good, Tired, Nauseous, Worried). Tap saves for today in localStorage per user on the phone only (`dailyCheckIn.ts`), shows a short caring response and an Ask Debby button that opens Debby. Nothing is sent unless she sends a message herself.
- Every stage: "Today's checklist" card with a 48px progress ring, first three tasks tappable to tick or untick on Home using the same useDailyChecklist toggle, and a chevron to /daily for the full list.
- Quick actions row: Tasks (/daily), Mothers (/community design preview), Install (/install). Existing routes only.
- Ask Debby card (accent background): a 44px primary circle with a white D, the title and "Tell Debby how you feel today and get advice for your week.", and under them a white pill that looks like an input ("Tell Debby how you feel") with a small round primary arrow button. Tapping anywhere on the pill opens Debby the same way as the bottom bar tab: her most recent chat when one exists, a new empty chat at /debby when she has none yet.
- Tip of the week (pregnant only): surface card with weekly_content title and tip, Read more expands body when present. Week = completed weeks, at least 1 and at most 42. Hidden when there is no row.
- The install card has a download icon in an accent circle and links to /install.
- Cards are spaced 14px apart and fade in while rising 8px over 250ms, one after another 40ms apart (card-in in `src/styles.css`); the animation is turned off when the phone asks for reduced motion.
- The rules are plain functions in homeSummary.ts, with unit tests next to them.

## Edit pregnancy date

- /pregnancy-date: signed in users only, with the bottom bar. Reuses the signup step 2 screen (PregnancyDateForm in src/features/pregnancy-calculator) with no step bar or step label. Her saved dates are filled in. Save writes last_period_date and due_date to her private_profiles row, then goes to /home. Cancel goes to /home. Same checks and the same "I don't know the date" mode as signup step 2.

## Daily checklist

Location: src/features/daily-checklist. Route: /daily, with the bottom bar (Daily active).

- Reads the active daily_tasks rows, her own private_profiles row (stage, dates, timezone) and her own task_completions from the last 90 days. Ticking a task inserts her row (user_id, task_id, completed_on); unticking deletes her matching row. The screen updates at once; if saving fails the box goes back and a short friendly message shows. "Already exists" counts as done.
- Today: the calendar date (YYYY-MM-DD) in private_profiles.timezone, or Africa/Lagos if empty, using the Intl API. It is worked out again when the app becomes visible or gets focus, and every 30 seconds, so the list resets at midnight without a reload.
- Task rule (selectTasks): a task applies when its stage matches hers (empty stage counts as pregnant); its trimester is empty or equals hers (a task with a trimester never applies when hers is unknown); min_week is empty or at most her weeks; max_week is empty or at least her weeks. New mother and breastfeeding ignore weeks and trimester. Sorted by sort_order. Her weeks and trimester come from pregnancyAge, using her last period date or the one worked out from her due date; with no date they are unknown.
- Streak rule (computeStreak): a day is complete when every task that applied that day (selectTasks with her weeks and trimester on that day) has a completion that day. A day with no tasks is not complete. The streak counts complete days in a row, ending today if today is complete, otherwise ending yesterday. At most 90.
- The Home checklist card uses the same data code (useDailyChecklist) to show "4 of 6 done" in a small ring.
- Completions and health details are never logged to the console or to analytics.
- Tasks are edited in the Supabase dashboard (daily_tasks). They must be reviewed by a doctor or midwife before launch.
- The rules are plain functions in selectTasks.ts, streak.ts and today.ts, with unit tests next to them.

## Ask Debby chat

Location: src/features/ai-chat. Routes: /debby (a new empty chat) and /debby/:chatId (an open chat), signed in users only, with the bottom bar (Debby active).

Multi-chat design (like Claude and ChatGPT, but Mamagist's own look):

- Opening Debby from another screen — the bottom bar tab or Home's Ask Debby pill — reopens her most recent chat (latest updated_at) when one exists, so coming back to the app continues the conversation instead of landing in a blank new chat. With no chats yet, or when the latest chat lookup fails, it opens a new empty chat at /debby. The lookup reads only the id and updated_at of her own newest chats row (fetchLatestChatId in debbyChats.ts, useOpenDebby.ts) and runs before navigating, so there is no flash of the new chat greeting. Tapping Debby in the bottom bar while already on any /debby address does nothing (debbyEntryAction in debbyChats.ts). Starting fresh stays explicit: the New chat pill in the menu panel. Empty chats are never saved: a chat only exists after the first message gets its reply, and the debby-chat function creates it.
- When the first message of a new chat gets its reply, the screen keeps the chat_id from the reply and changes the address to /debby/:chatId with a router replace (no history entry), so a refresh keeps the chat.
- The hamburger button at the left of the header opens a side panel from the left (85% wide, max 340px, dim layer behind it; tapping the dim layer, choosing a chat or New chat closes it). Inside: a small Mamagist logo and name, then "Recents", then her chats newest first by updated_at, grouped Today, Yesterday, Earlier in her time zone (groupChats in chatGroups.ts, using her timezone from private_profiles). Each row is 48px tall: chat icon, title on one line with an ellipsis, three dot button on the right. The open chat's row has a soft surface background. 30 chats load first, with a "Load more" button (useDebbyChatList.ts). No chats: "No chats yet. Tell Debby how you feel to start one." At the bottom, always visible: her round avatar with her first initial on the left (opens /profile) and a New chat pill on the right (primary, plus icon). The panel uses theme tokens, so it looks right in light and dark mode.
- The three dot button opens a small menu with Rename and Delete. Rename opens a small dialog with the title already filled in (80 character limit, trimmed, not empty — validateChatTitle in chatTitle.ts); saving updates the title on her own chat row (renameDebbyChat in debbyChatActions.ts) and the row in the list. Delete opens a dialog ("Delete this chat? This removes the chat and its messages for good. Debby keeps short notes about you until you clear them in Settings."); deleting removes her own chat row (deleteDebbyChat) and its messages, and if it was the open chat the screen goes to /debby as a new chat. Both dialogs show a friendly error when they fail.
- After every reply the menu list is kept fresh (applyReplyToChatList in chatListUpdates.ts): a new chat's first reply adds the chat to the top with the title from the reply; any other reply moves its chat to the top; a "gone" reply drops the chat from the list, because it no longer exists.
- Switching chats fully resets the view: tapping New chat or choosing another chat clears the messages, the input text, the loading, error and limit state, and the scroll position. A new chat shows an empty screen; an existing chat shows a loading state and then only that chat's messages. Tapping New chat while already in an empty new chat just closes the panel. The first reply of a new chat moving the address from /debby to /debby/:chatId is not a switch, so the messages stay. A reply that arrives after she switched chats, or after she reset the view, does not appear in the new chat — it is saved in the chat it was sent from, and she sees it when she opens that chat. One new chat is created for the first message only: every later send reuses the chat id from the first reply, including a message sent while the first reply is still on its way (debbyChatView.ts, useDebbyChat.ts, DebbyPage.tsx).
- The edge function lives in supabase/functions/debby-chat/index.ts and is created and deployed from the Supabase dashboard, not from this app. The front end only calls `supabase.functions.invoke("debby-chat", { body: { message, chat_id } })` with the existing Supabase client (debbyApi.ts), sending chat_id as null for the first message of a new chat. No key is ever in the front end.
- Typed Debby web search (2026-12-27): debby-chat may use Groq built-in browser search for typed questions that need fresh facts, including general topics. The search call uses model `openai/gpt-oss-120b` with `tools: [{ type: "browser_search" }]` and `tool_choice: "required"` on the server only. Safety runs first and a danger reply never waits for search. Voice call turns do not search. Normal support and ordinary pregnancy guidance do not search. The search request is standalone and cleaned first: no profile, summary or chat history is sent to the search step, and known name, pregnancy week, due date, contact details, exact address and other private profile details are removed from the search words. A general city she typed can stay. Health searches prefer WHO, NHS, CDC, ACOG, NCDC, the Nigerian Federal Ministry of Health or another trusted health authority. Web findings are treated as untrusted reference text. Sources do not show under normal answers, and Debby may name a source only when her current message asks where she got the answer. If search fails, Debby falls back to a careful normal answer and says she could not check the latest information when the question needs fresh facts. One mother message still counts once against the daily cap. Smart title and summary calls do not search. Message text, search words and search findings are never logged.
- debby-chat response fields (JSON):
  - `code`: one of ok, safety, limit, busy, error, too_long, gone (gone means the chat does not exist any more)
  - `reply`: the text shown as Debby's message
  - `safety_triggered`: true or false
  - `remaining`: messages left today (only on ok and limit)
  - `chat_id`: the chat the reply belongs to (always on ok, safety, limit, busy, error, too_long)
  - `title`: the chat's title (only on a new chat's first reply)
- Code handling is the pure function debbyReplyState (debbyResponse.ts): ok shows the reply; safety shows it in an alert bubble with a 2px alert border; limit shows it and turns the input off ("Debby will be back tomorrow") until her day changes in her time zone (same today code as the daily checklist); busy and error show it with "Try again", which resends the same message without a second bubble of hers; too_long shows it with no retry; gone shows the reply as a Debby bubble with a small "Start a new chat" button under it and the input off. A failed call (no internet, auth error, or no valid answer) shows "We could not reach Debby. Check your internet and try again." with "Try again".
- Header line: "Your pregnancy guide · 26 weeks, 4 days" from pregnancyAge, "Your pregnancy guide" with no date, "Your guide for new mothers" for new_mother and breastfeeding (debbyText.ts).
- History: the last 50 chat_messages rows for the open chat only (filtered by chat_id), oldest at the top. When 50 came back, "Load earlier messages" loads 50 more. An empty chat shows a start screen, not a message: the Mamagist heart logo mark (56px, primary), one greeting line centred (26px, weight 700) — "Morning, [first name]. How are you feeling?" before 12:00, "Afternoon, ..." before 17:00, "Evening, ..." from 17:00, in her time zone, with no name and no comma when there is no name (startGreeting in debbyText.ts) — and underneath, in small muted text (13px), "Debby is an AI guide, not a doctor." It disappears as soon as she sends her first message, and the messages show as normal. There are no quick reply chips any more: chips.ts was deleted, and the first Debby message ("Hello ... I am Debby...") is gone with it.
- Messages are text only (never HTML or markdown), kept in memory only (never in local storage), and never logged to the console or analytics. Max 1000 characters; a counter shows after 900.
- Voice mic (voice.ts, transcribeAudio.ts, useVoiceRecorder.ts, DebbyPage.tsx): when the input is empty and the browser has `navigator.mediaDevices.getUserMedia` and `MediaRecorder`, a round 48px mic button sits in the Go button's slot. Tapping it asks for the microphone and records, picking the first supported type from `audio/webm;codecs=opus`, `audio/webm`, `audio/mp4` (MediaRecorder.isTypeSupported). While recording the input row becomes a recording bar: a pulsing dot in the alert color, a timer like 0:07, and Cancel (X) and Done (check, primary) buttons at least 44px. Recording stops by itself at 60 seconds as if Done was tapped; under 1 second counts as too short and sends nothing. On Done the screen shows "Writing it down..." with animated dots and disables the input while the recording is sent to the `transcribe-audio` edge function (deployed by the user in Supabase) as FormData with one `audio` field. On code ok the text goes into the input box (a space is added when the input already has text), the input is focused, and the message is not sent — she reads it and taps Go herself. The other codes show a small note under the input row for 5 seconds: empty or too_short "I did not hear anything. Please try again."; too_big "That was too long. Please keep it under one minute."; limit "You have used all your messages for today."; busy "The voice service is busy. Please try again in a minute."; bad_audio or error or a failed call "We could not write that down. Please type your message or try again."; microphone permission refused "Please allow the microphone for Mamagist in your browser settings." The transcribe-audio reply is JSON `{ code, text }` where code is one of ok, empty, too_short, too_big, bad_audio, limit, busy, error, and text is only there when the code is ok. The recording stays in memory only: it is never saved, never kept after sending, never put in storage or in a URL, and never logged. Every microphone track is stopped when recording ends, is cancelled, fails, or the screen is left (the hook's unmount cleanup), so the microphone never stays on. The service worker never caches the call: it is a POST to an edge function (public/sw.js skips non-GET requests and all /functions/ paths). She stays signed in until she logs out herself.
- Voice call (callVoice.ts, DebbyCall.tsx, DebbyAvatar.tsx, DebbyPage.tsx): a round wine phone button in the Debby header shows when SpeechRecognition is available, otherwise the header shows Voice call works best in Chrome on Android. and opens a full screen dark call view with animated Debby avatar, name pill with state, caption bubbles and one red end call button bottom right, side pill mute and speaker only, settings gear top left. Without getUserMedia, MediaRecorder or speechSynthesis the tap shows a plain unsupported message. Hands free: the call opens listening by itself with no greeting, no mic press. Live words run alone: while browser speech recognition works, no getUserMedia stream, recorder or sound checker runs beside it, because holding the microphone that way can stop Android recognition giving interim words. Recognition is a fresh object per start, interimResults and continuous on, language en-US then en-GB then en-NG, since en-NG gave no live words on the test phone; activity comes from its sound and speech start and end events. Turns method: mic is never open while Debby thinks or speaks, recognition is aborted the moment a turn sends, results from an older session are ignored, and a fresh listening session starts about 600ms after her speech really ends; tap anywhere on the call screen while she speaks interrupts and opens the mic after 300ms, never over a safety reply; a first-turn transcript matching her last reply, its tail, or a short one to three word fragment of it like "I'm" or "I'm Deb" is dropped silently with no bubble and no send, while real differing words are kept and an echo prefix is stripped from real words after it. The same echo check covers the recording fallback transcript. Her turn exists before recognition starts so first interim words are not dropped. If sound was heard but no words have landed when the quiet timer fires, recognition is stopped to flush final words and waited on briefly before live words are judged failed; words already typing send at once. Recognition words are live captions and send at once with no transcription wait, so the call flows; people speak correct English to Debby. Only when recognition truly fails, absent, error, rapid ends twice with no words, sound heard but no words after the flush, or a long turn with no speech event and no words after one fresh restart, does the call open the microphone and use a recording segment, in memory only, sent to transcribe-audio; then the rest of the call uses recording plus transcribe-audio hands free with auto send on quiet, as can happen in an installed PWA. Silence never shows a did-not-hear bubble: listening continues, and other transcribe failures show at most once per code in a call. She can pause and continue in the same message; end of turn is voice activity based, streaming speech plus live transcription plus a short pause triggering the reply, so a turn sends after 1.2 seconds with no new words, one clear word like hello sends normally after echo words are removed, and 60 seconds silence shows Are you still there with call end after 30 more seconds without a tap. On the recording path sound level counts as speech; in live mode a still speaking recognition event never cuts a turn with no words yet, but once words are present the last new words time ends the turn even if speechend never fires and the speaking flag stays stuck, so no mic tap is needed. Interrupt is by tap only, never over a safety reply. Voice turns ask debby-chat for a streamed reply (stream and voice true in the body, debbyApi.ts askDebbyStream): the function must send a meta event with safety_triggered and chat_id before any words, then delta events with reply text from Groq streaming, then a done event with the same JSON shape as a whole reply, saving the final reply and doing title work after the stream so it never blocks first words. The call caption grows as deltas arrive and complete sentences speak in order only after meta says the reply is not a safety reply; a safety reply is held, then spoken in full. Tap interrupt, speaker off and call end abort the stream fetch. If the deployed function answers whole JSON instead of events, that whole reply is used as before with no second send, so the front end is safe before the function streaming deploy. Typed chat still sends whole. Debug timing with ?debug=1 shows millisecond timings only, no words. Phone voices are cached on call open and on voiceschanged, and the reply is spoken sentence by sentence starting with the first sentence as soon as the reply arrives; the name pill shows Thinking with no thinking line in the captions. Wine mic is tap to finish at once or tap interrupt, never over a safety reply, which is always spoken in full. Local phone voices are preferred and speechSynthesis is warmed with a silent utterance at call start. Words send through the same useDebbyChat send into the same chat, reply spoken sentence by sentence with the phone voice and shown as caption, then listening starts again. Limit and gone are spoken plainly and the call ends after. Debby voice is female only with no switch: Indian voices including en-IN and Indian named voices are excluded, local en-US female first, online en-US female next, en-GB only if no usable en-US voice exists. No paid voice service. First reply address change waits until call ends. Ending, leaving or unmounting stops speech, recognition, recorder tracks, audio context and timers. Recordings stay in memory only, live words and captions are not stored, no chat text is logged. Privacy page says Chrome live words may send her voice to Google only on a Chrome voice call, local phone voices are preferred but an online phone maker or browser voice could carry Debby reply words off the phone, smart titles send Groq her first message and Debby reply and show only to her, and her turn recording goes to Groq for final words only when the browser cannot write live words or gives no words for sound it heard, with no recording kept. First voice call per user on a device shows a Continue or Cancel notice before DebbyCall mounts, so the mic cannot start before Continue. Privacy policy version changes show one dismissible in-app notice to signed-in users, stored on device per user and version.
- Privacy rules for chats: do not log chat titles, messages or replies; do not store chats or titles on the phone (the chat list lives in the in-memory query cache only); the service worker never caches the chat list or any chat message (public/sw.js skips Supabase, auth, debby-chat and edge-function requests). The chat tables are typed in debbyChats.ts (debbySupabase) because src/integrations/supabase/types.ts is generated and must not be edited by hand.
- Layout: header at the top, only the messages scroll, the note and input sit above the bottom bar, sized with dynamic viewport units. When the phone keyboard opens, the screen follows the visible area so the input stays in view.

## PWA install

- Icons: the official logo source is `public/icon.svg` (mother holding her baby inside a white heart outline on a wine rounded square, with small white dots; the same mark as `src/components/Logo.tsx`, used in the auth hero, install page, Debby header and menu and the Community header). Keep the shapes in `public/icon.svg` and `Logo.tsx` matching when either changes; `Logo.tsx` reads the primary token for the wine. Every build runs `scripts/build-icons.mjs` (see `package.json` "build") to make `public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png`, `public/apple-touch-icon.png`, `public/favicon.png` and `public/favicon.ico` from that SVG on a full wine background with no green; the PNGs are gitignored and never uploaded by hand. The manifest is `public/manifest.webmanifest` (start URL /home, standalone, wine background, wine theme).
- The service worker `public/sw.js` is registered by `initPwa` in `src/features/pwa/useInstallPrompt.ts`, started from `src/routes/__root.tsx`. A tiny head script captures `beforeinstallprompt` early, before app code loads. It caches only the app shell (offline page and icon) and same-origin static files. It never caches Supabase auth, debby-chat, chat messages, dates, names or health data. Failed page visits show `public/offline.html`. A new service worker waits instead of activating by itself; Profile, Settings, Home card and `/install` show Update app, and tapping it posts SKIP_WAITING and reloads once the new worker controls the page.
- Profile and Settings have a real Install app button (`InstallAppButton.tsx`, state in `pwaState.ts`): one tap starts install directly where the browser prompt was captured, Update app shows when an update waits, Installed shows when already installed, and short steps on `/install` are only the fallback when the browser gives no prompt, like iPhone Share > Add to Home Screen. Home shows a small dismissible InstallCard with the same direct install or update action, hiding when installed or dismissed unless an update waits.
- Offline content: only generic daily task titles and the weekly tip text are kept in localStorage (`src/features/pwa/offlineCache.ts`), so Daily and Home can show what was last loaded when there is no internet.

## Settings

- `/settings` (SettingsPage, under the bottom bar). Rows: Dark mode, Daily reminders, Reminder time, Language, Clear what Debby remembers, Install app or Update app or Installed, Privacy policy, Terms of use, Log out, Delete my account (alert tokens, below Log out). Delete my account opens a dialog that needs the exact word DELETE, then calls the `delete-account` edge function with `{ confirm: "DELETE" }` (deployed by the user in Supabase). On `{ ok: true }` she is signed out, sent to /login, and shown "Your account and data have been deleted." On failure the dialog stays open with a friendly error. The service worker never caches this call: it is a POST to an edge function (public/sw.js skips non-GET requests and all /functions/ paths).
- Dark mode (`src/features/settings/darkMode.ts`): saved on the device in localStorage as light, dark or system; system follows the phone setting and is the default. The `.dark` class on `<html>` switches the tokens in `src/styles.css`; `initTheme` runs once in `src/routes/__root.tsx`.
- Reminders save `reminders_enabled` and `reminder_time` to her own private_profiles row only. The screen says "Reminders will start soon." — sending is built later.
- Language shows English with the note "Debby answers in the language you write."
- Clear what Debby remembers (debbyMemory.ts): opens a dialog ("Debby will forget the short notes she keeps about you. Your chats stay. She will still know your week and stage."). Clear updates her own chat_summaries row with an empty summary; having no row yet counts as success. A short confirmation shows on the Settings screen. Her chats are never touched by this.

## Profile

- `/profile` (ProfilePage): a centered 84px round avatar in the primary color with her first initial in white, her name in bold at 24px, and a small chip with her stage (Pregnant, New mother, or Breastfeeding) in the accent color with ink text. Under it a surface card with her week, trimester and due date and an outline "Edit date" button to /pregnancy-date (pregnant with a date); other stages get a simple card that fits the stage. Then a white card with a line border called "Your details": each row has a small icon, a muted label at 13px and the value at 16px in bold — Stage, State, First baby, and Baby's birth date when it exists — with a thin divider between rows and "Not set" in muted text for an empty value. Under the card, the primary "Edit details" button opens a form for full name, stage, first baby, state and baby birth date; it saves to her own private_profiles row with the same rules as signup step 3 (`detailsUpdate` in `src/features/profile/details.ts`, birth date never in the future) and shows friendly errors. Then a Profile picture, bio and location card and a white card with rows that have an icon: Saved posts, Admin panel for an admin only, Settings, Install app or Update app or Installed as a direct button, Privacy policy, Terms of use. At the bottom, the outline Log out button (same sign out and go to /login as Settings). Profile picture upload is in that card after consent and migration. There is no separate community profile.

## Staying signed in

- She stays signed in until she logs out herself. There is no inactivity auto sign out and no PIN. Manual Log out stays in Profile and Settings. The old `mamagist:last-activity` key is removed on app load.

## Forgot password

- Login has a "Forgot password?" link to /forgot-password. She enters her email; Supabase sends a reset link to `<site>/reset-password` (built from `window.location.origin` at runtime, so no domain is hard-coded). The screen always shows the same message, whether or not the email has an account.
- /reset-password reads the recovery session from the reset link, asks for a new password of at least 8 characters, saves it with Supabase, signs her out of the recovery session and sends her to /login. An expired or used link shows a friendly message with a link to ask for a new one. The redirect address `<site>/reset-password` must be allowlisted in Supabase Auth > URL Configuration > Redirect URLs.

## Community

- `/community` loads the real social backend when `supabase/migrations/20261225170000_social_community.sql` has been applied. Before that, or if loading fails, it clearly falls back to the approved demo design so the app does not break.
- Joining needs community consent. The consent screen says Community is public to signed-in joined mothers, community pictures can be opened by anyone with the link, and pregnancy week, stage, dates, private state, Debby chats and health information are not shown.
- People you may know and friend requests show name and photo only. Real names only are used. No mother label, week label or stage label is shown in Community.
- Real frontend wiring covers feed posts with picture upload, stories, likes, comments, three-dot Save post, Share, Hide or Unhide, Follow or Unfollow, Report, Block and own Edit or Delete, saved posts from Profile, friend requests, friends, circles, friend chat and notifications. Tapping a mother name or photo opens her public profile with Add friend, Message, Follow or Unfollow, Report, Block, photos, friends and posts. Bio and location show there only if she added them. Bottom Profile opens the existing Mamagist profile route. Composer avatar opens her own public profile with posts, photos and friends.
- Post pictures are shown full without crop. Tap opens a zoom viewer. Share can go to feed, a joined circle, a friend chat, or outside Mamagist, using existing social tables with no extra migration.
- Tapping any story, including your own, opens the story viewer; the plus button adds another story. Phone back closes only the top Community layer first (picture viewer, story viewer, share sheet, three-dot menu, public profile, chat or public preview) and stays in Community. Swipe down is only an extra close way.
- Public profile privacy migration `20261225180000_social_public_profile_privacy.sql` runs after the social migration. Other mothers then read only name, picture, bio and location through `social_public_profiles` when both joined and neither blocked the other. Direct `profiles` access is closed to signed-in users; own profile, join and save use own-row RPCs. `private_profiles` stays owner-only.
- Profile picture update is direct from the main Profile picture and profile card camera badge only. Square crop zoom and move controls prepare a 512px JPEG, upload it to community-media, save avatar_url through the own profile RPC and reload so feed, stories, chat, friends and public profile use the new picture. Remove picture clears avatar_url and deletes the own old storage file when possible. No new migration is needed.
- Own Profile has View as public, opening the outsider view with name, picture, bio, location, posts, photos and friends only, with Back to my profile and phone back exit.
- `/profile` is the one Mamagist profile. It has a Profile picture, bio and location card for name, picture, optional bio and optional location, plus a Saved posts row that opens Community Saved posts directly. Picture upload needs community consent and the applied migration.
- The old `20261126090000` community migration must not be run. The new social migration replaces it with profiles public fields with joined-only profile reading, posts, comments, likes, saved posts, follows, hidden posts, stories, friendships, conversations, messages, notifications, blocks, reports, circles, circle members, storage bucket policies and RLS. Backend is not live until that SQL is applied and tested.

- Community header has no Real community banner and no saved bookmark. Red count badges show incoming friend requests on Friends, unread friend chats on Chat and unread notifications on Notifications. Create Story is always the first story card, her posted Your Story is the next separate card when present, and plus adds another story.
- Notification kinds are friend_request, friend_accepted, post_like, post_comment, message, follow, circle_post and report_answer. There is no mention system, so no mention notification exists. Migration `20261225190000_social_notifications_admin_reports.sql` adds circle post and report answer notifications, admin-hidden content, community suspension and admin-only report reading and actions. Reports are never exposed to normal mothers. Only `public.user_roles` role `admin` can open the hidden Admin panel in Profile, resolve or dismiss a report, hide reported post or comment content, or block the reported user from Community. There is no shield or Reports entry in Community. The reporter receives a report_answer notification. Migration `20261226120000_social_admin_panel_counts.sql` adds the admin-only `social_admin_counts` RPC for total users, joined Community, posts, live stories, comments and reports waiting. Counts only, with no private health data.

## Login and signup look

- /login and /signup (step 1, and the "Check your email" screen) use a soft gradient made from the background and card tokens, a small Mamagist logo mark (a primary rounded square with a white heart, `src/features/auth/AuthIntro.tsx`) above the title, and the line "Your pregnancy guide, week by week." under the title. No photos, no external images, no new fonts. The signup steps and validation are unchanged.

- Mother tools (`src/features/tools`, `/tools/$toolId`): Home Tools grid is stage based. Pregnant or no stage sees Kick Counter, Contraction Counter, Weight Tracker and Danger Signs. New mother or breastfeeding sees Feeding Tracker, Weight Tracker, Danger Signs and Daily Tasks. Entries are phone localStorage per user only, no migration, no sending, no logging. Danger checker sorts red hospital now, yellow clinic today, green watch, and says it does not diagnose. No clinic linking.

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

## Community post dividers and timestamps (2026-12-26)

- Feed, circle, saved, profile timeline and demo posts are white sections in light mode and black sections in dark mode, separated by one thick light gray band like Facebook. Post pictures stay edge to edge, with header, text and actions padded.
- Community timestamps use one helper: under one minute is Just now, then rounded-down minutes, hours and days, then month and day in the current year, with year added for earlier years. The exact date and time stay in the time element title and aria label. It is used for posts, comments, replies, stories, notifications, chat list and chat messages.

## Community sticky header (2026-12-26)

- The Community title row and Home, Friends, Circles, Chat and Notifications tab row stay sticky at the top while the composer, stories and posts scroll under them, in real Community and the demo fallback. Circles is full screen like Facebook Groups: opening Circles hides that main Community toolbar and shows back, Circles, plus and search, then Your Circles, Posts and Discover. Inside one circle only the circle top bar shows. Back from a circle returns to the Circles list. Back from the Circles list returns Community Home and the main toolbar returns. The header background is opaque white in light mode and black in dark mode, below overlays and sheets.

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
  or exclude choices decide who can read each community post. Audience
  is checked in the database, not only hidden in the app.
- A Mamagist helper role can see reported content only, so reports can
  be checked without giving a helper open access to posts or messages.
- Optional app lock in Settings. A 4 number PIN is stored on the phone
  only as a salted hash. A correct PIN or fingerprint stores only a
  per-account unlock timestamp tied to the current lock settings, so a
  quick refresh or app update reload does not ask again. The app locks
  again after 30 seconds hidden, five minutes without activity, logout,
  account switch or an app lock settings change. Private screens are
  not rendered while locked.
  Fingerprint unlock works where the phone has a platform authenticator
  and PIN always remains as fallback. Forgot PIN checks the account
  password, then offers a new PIN or turning lock off. Log in, signup,
  password reset, invite, privacy, terms and install pages never lock.
- Spam limits slow very fast posting and messaging from new or very
  active accounts without blocking normal mothers.
- New passwords at signup and reset need at least 8 characters with one
  letter and one number, with a plain strength meter. Log in keeps the
  old rule so no mother is locked out by the change. Signup has a
  hidden honeypot field for bots. There is no CAPTCHA by decision.
- Community pictures are re-encoded on the phone before upload through
  `prepareCommunityImage`. Size is capped by kind, rotation is fixed
  and location and camera metadata are stripped. SVG is refused and a
  picture that cannot decode is never uploaded as the original file.
- Outside links in community text render through `SafeText`. They warn
  with the full address before opening. Mamagist links open directly.
- Vercel sends security headers for every path. The content security
  policy starts as report only so violations can be watched before
  anything is enforced.
- Backups, restore testing, token revocation, admin multi factor
  authentication and the Supabase Auth settings checklist live in
  `docs/SECURITY_AND_BACKUP.md`. Backups were empty with point in time
  recovery off when checked on 2026-12-26. The parent or owner must
  verify the Supabase Auth settings in the dashboard. Code cannot set
  email confirmation, rate limits or the redirect allowlist.

- Post words show the first paragraph in feeds with Facebook style …see more. Tapping it expands the exact remaining paragraphs in place and See less wraps them again. A very long first paragraph is shortened in the feed. This applies to Home, profile, Circles, Saved and shared posts. Comments stay unchanged.
