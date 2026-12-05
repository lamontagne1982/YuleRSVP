# YuleRSVP update 5

Forgot password, sign-up that works end to end, usernames, virtual gatherings chosen by the host, and a way to check that video really works.

## What changed

**Sign-in and sign-up**
- **Forgot password.** There's a "Forgot password?" link on sign-in that opens `/forgot-password` (email or username). The email links to `/account/password`, where you choose a new password, with clear success and error states. Expired or used links are explained.
- **Sign-up, end to end.** You give your name, a username (with a live availability check) and an email, then see a "Check your email" screen with "Send the link again". An existing email gets "There's already an account…" with Sign in and Reset password buttons. Passwords are at least 8 characters, with a Show/Hide toggle.
- **Email not confirmed** at sign-in offers "Resend the confirmation email".
- **The PKCE error is fixed.** Email links now go to `/auth/confirm?token_hash=…` and are checked with `verifyOtp`, so they work in any browser or device. `/auth/callback` still works for older links and explains a browser mismatch in plain words. Branded templates are in `supabase/email-templates/`.
- **Usernames.**
  - Unique and case-insensitive: 3–20 characters, letters, numbers and `_`. Reserved names are blocked.
  - You choose one at sign-up, or edit it in the new **Account** page (`/account`), alongside display name, email change and password change.
  - Older accounts get a one-time "Pick a username" card on the dashboard, with a "Not now" button.
  - The header shows `@username`, which links to Account.
  - You can **sign in with email or username**. The username is turned into an email on the server by a SECURITY DEFINER RPC that needs the server secret, so the browser never sees an email.

**Virtual gatherings (host's choice)**
- **Card create and edit** has "How will everyone gather?" with two switches: **In person** (address) and **Add a virtual gathering** (choose when the room opens: at the start, 15 min, 30 min, 1 hour or 2 hours before). Pick one or both. Online-only events need no address.
- **Guest RSVP** offers **Coming in person / Joining virtually / Can't make it**, adjusted to what the host chose. An online-only event shows "I'll be there / Can't make it". The old "Can't be there in person? Join by video" opt-in card is gone.
- **Virtual guests** get a "Your seat: The virtual gathering" block on their invitation. Its **Join the gathering** button turns on when the room opens, and **Test camera & mic** sits next to it. Guests who declined or haven't replied are asked to reply first. The host can still open the room any time.
- **Host card page:** replies are split **In person / Virtually**. A Virtual gathering panel shows video status, Open the room, **Start test room**, Test camera & mic, and lock.
- **The dashboard and card list** show in-person and virtual counts.
- **Invitation emails** say "Join in person or virtually". Online-only invitations show "Where: a virtual gathering".

**Checking video**
- **`/check`** shows a camera preview, camera and mic pickers, and a mic level meter with plain status ("We can hear you"). Nothing is recorded.
- **Start test room** (hosts):
  1. Checks the settings.
  2. Pings the video service with your API key, which tells "wrong key" apart from "can't reach it".
  3. Joins a private room on its own and sends your camera and mic.
  4. Leaves and reports each step.
- No third-party branding appears anywhere.

**Other**
- **Landing and sign-in** copy now leans on "Bring the whole family together, near and far", plus a new FAQ: "What if some of the family can't travel?"
- **Missing migrations no longer crash the app.**
  - Time zone helpers fall back to America/New_York.
  - Pages show a polished "One more step: update the database" panel.
  - Older databases fall back to the older RSVP function.

## Packages
No new packages since update 4.

## SQL (Supabase → SQL Editor), in order
1. `migrations/002_v4.sql` (you haven't run it yet)
2. `migrations/003_v5.sql`
3. Optional, for username sign-in: `select private.set_job_secret('cron', '<your CRON_SECRET>');`

`003` refuses to run until `002` is done ("run migrations/002_v4.sql first"), and changes nothing when it refuses. Both files are safe to run again. `schema.sql` is the combined end state, for a brand-new database.

## Tested
- `tsc`, `eslint` and `next build` (Next 16.5.0, React 19.3.1): clean.
- Database tests on real Postgres 17, upgrade path and fresh install: 113 and 107 checks pass, and the two schemas come out identical.
- 43 browser checks against a mocked Supabase:
  - sign-in by username (the email never reaches the page);
  - unconfirmed-email resend, sign-up checks, existing email, check-email screen;
  - forgot password and choosing a new password;
  - the PKCE message and `/account` protection;
  - the username prompt and the `@username` header;
  - card format switches;
  - all guest RSVP variants and the virtual seat (locked and open);
  - declined guests blocked from the room.
- Start test room succeeded against a real LiveKit server (local dev build 1.13.11): connected in about 200 ms, camera and mic sent, left cleanly.
