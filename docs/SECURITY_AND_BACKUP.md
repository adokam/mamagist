# Mamagist security and backup

Plain steps for the owner. No secrets belong in this file, in the repo or
in chat.

## Where backups stand

Checked on 2026-12-26: Supabase backups were empty and point in time
recovery was off. That means a bad delete or a broken migration today
could lose mother data with no way back. Treat the manual export below
as urgent until a paid plan decision is made.

## Manual database export

Do this before any risky migration and at least once a week while there
is no automatic backup.

1. In the Supabase dashboard, open the project and copy the database
   connection string from the database settings. Keep it out of chat.
2. On a trusted computer, run a full dump to a file with the date in the
   name. Replace the connection string placeholder with the real one.

   ```bash
   pg_dump "postgresql://USER:PASSWORD@HOST:5432/postgres" \
     --format=custom --no-owner --file="mamagist-2026-12-26.dump"
   ```

3. Encrypt the dump before it moves anywhere. Use age or gpg with a key
   only the owner holds.

   ```bash
   age --recipient age1OWNER_PUBLIC_KEY \
     --output mamagist-2026-12-26.dump.age mamagist-2026-12-26.dump
   ```

   Or with gpg:

   ```bash
   gpg --encrypt --recipient owner@example.com mamagist-2026-12-26.dump
   ```

4. Store the encrypted file outside Supabase. Good places are an
   encrypted drive at home plus one cloud folder the owner controls.
   Never store it in this repo and never send it in chat.
5. Delete the plain unencrypted dump from the computer after the
   encrypted copy is confirmed.
6. Write the date and file name in a private note so the newest backup
   is easy to find.

## Community pictures are separate

A database dump does not hold the pictures in the `community-media`
storage bucket. Copy that bucket on the same schedule.

1. Use the Supabase dashboard storage view or the Supabase CLI to list
   and download the `community-media` bucket to a dated folder.
2. Encrypt the folder the same way as the database dump.
3. Store it beside the database backup with the same date in the name.
4. A restore needs both parts from the same date or pictures will point
   at files that are not there.

## Test the restore before you need it

A backup that was never restored is a hope, not a backup.

1. Create a separate throwaway Supabase project. Never test on the live
   project.
2. Decrypt a copy of the newest dump on a trusted computer.
3. Restore it into the throwaway project with `pg_restore`.
4. Check that tables, row counts and a few known records look right.
5. Upload a few copied `community-media` pictures and open them.
6. Delete the throwaway project and the decrypted copy when done.
7. Repeat this test after any big schema change.

## Paid plan decision

Before many mothers join, decide on Supabase Pro or another plan with
daily backups and point in time recovery. Manual exports depend on one
person remembering. Automatic backups do not. Until that decision is
made and paid for, the manual export above is the only safety net.

## Revoke the temporary Supabase token

A temporary Supabase access token was created for setup work. When the
work that needed it is done:

1. Open Supabase account settings and find access tokens.
2. Revoke the temporary token by name.
3. Confirm the app still works. The app uses its own project keys and
   does not need a personal access token.
4. Never paste a token, a database password or a service role key in
   chat or in this repo.

## Admin account checklist

- [ ] Admin email uses a strong unique password.
- [ ] Multi factor authentication is on for the Supabase account.
- [ ] Multi factor authentication is on for the GitHub account that can
      push to this repo.
- [ ] Multi factor authentication is on for the Vercel account.
- [ ] Only the owner holds the admin role in the app.
- [ ] Recovery codes are stored offline in a safe place.
- [ ] Old sessions and old devices are signed out.

## Supabase Auth settings checklist

The parent or owner must verify each line in the Supabase dashboard.
Code alone cannot set these.

- [ ] Email confirmation is ON for new signups.
- [ ] Password minimum is 8 with at least one letter and one number if
      the dashboard allows that rule. The app already checks this rule
      at signup and reset.
- [ ] Signup and log in rate limits are set to sane low values.
- [ ] Redirect allowlist holds only `https://mamagist.vercel.app` and
      `https://mamagist.vercel.app/reset-password` plus any local
      address truly needed for testing.
- [ ] No CAPTCHA for now. This is a deliberate choice so mothers are
      not blocked. The signup honeypot and rate limits carry this load.
      Revisit if bot signups appear.
- [ ] Leaked password protection is on if the current plan allows it.
- [ ] Email templates use plain words and the Mamagist name.

## App side protections in this batch

- Optional app lock PIN on the phone with fingerprint where the phone
  supports it. The PIN never leaves the phone.
- New password rule at signup and reset with a plain strength meter.
- Hidden honeypot field on signup. Bots that fill it get the normal
  check email screen and no account call is made.
- Community pictures are re-encoded on the phone before upload so
  location and camera metadata are removed.
- Outside links in community text warn before opening.
- Security headers on Vercel with a report only content security
  policy, so violations can be watched before anything is enforced.
