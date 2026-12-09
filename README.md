# YuleRSVP: full app files (update 5, through v6.9)

Drop these files into `~/Documents/yulersvp`, keeping the same folder layout, and
let them overwrite the files that already exist. They replace `app/layout.tsx` and
`app/globals.css`, and update 4 adds `app/manifest.ts`, `app/apple-icon.png`,
`public/icons/`, `public/email/`, the Santa tracker (`app/santa/`, `components/santa/`,
`lib/santa/`), `vercel.json`, `.env.example` and `migrations/`. They never touch
`.env.local`.

## Before you run the app

1. Packages. Update 4 adds LiveKit (live room), Resend (emails), the Santa
   tracker's 3D globe and `server-only`:

   ```bash
   npm install @supabase/supabase-js @supabase/ssr livekit-client @livekit/components-react livekit-server-sdk server-only resend three @react-three/fiber d3-geo topojson-client world-atlas
   npm install -D @types/three @types/d3-geo @types/topojson-client
   ```

   v6.5 adds `pdfjs-dist` (slides and PDFs shared in the video room):

   ```bash
   npm install pdfjs-dist@6.5.438
   ```

   `@react-three/fiber` 9.8.x supports React up to 19.3. If `npm ls react` shows
   19.4 or newer, pin React with `npm install react@19.3 react-dom@19.3` (or
   upgrade fiber once it supports 19.4). Details in `SANTA-TRACKER.md`.

   Fonts (Fraunces, Inter, Parisienne) come from `next/font/google`, which is
   built into Next.js. It downloads the fonts once at build time, so the first
   `npm run dev` or `npm run build` needs an internet connection.

2. Tailwind CSS v4, as set up by `create-next-app`. `app/globals.css` starts with
   `@import "tailwindcss";` and defines the design tokens (`bg-pine`,
   `text-berry`, `bg-cream`, `text-gold`, `border-line`, `text-muted`...).

3. Optional: delete `app/favicon.ico` so browsers use the new `app/icon.svg` logo.

4. `.env.local`: the two Supabase values are required; everything else is optional
   and documented in `.env.example`. Never use the service role key:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://bapsufrleeiguwilihog.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
   NEXT_PUBLIC_SITE_URL=https://your-domain.example
   RESEND_API_KEY=re_...
   ```

   `NEXT_PUBLIC_SITE_URL` is required for emails (links must work on the
   guest's phone, so localhost is refused unless `EMAIL_ALLOW_LOCALHOST_LINKS=true`).
   `NEXT_PUBLIC_*` values are baked in at build time, so rebuild or redeploy after
   changing it.

5. SQL. On an existing database, run these once each in the Supabase SQL Editor,
   in order (skip any you already ran). Each is safe to re-run:
   1. `migrations/002_v4.sql`
   2. `migrations/003_v5.sql` (usernames, in-person/virtual RSVPs, virtual room time)
   3. `migrations/004_v6.sql` (invite types, occasions, email/text preferences)
   4. `migrations/006_v6.3.sql` (site-wide text opt-in; `005_v6.2.sql` is now an empty placeholder)
   5. `migrations/007_v6.4.sql` (shared invite link, add-me requests, link activity)
   6. `migrations/008_v6.5.sql` (host names, shared items)
   7. `migrations/009_v6.6.sql` (joining choice, gift exchange v2)
   8. `migrations/010_v6.7.sql` (contact groups, breakout rooms, party-morning email)
   9. `migrations/011_v6.8.sql` (Amazon gift ideas)
   10. `migrations/012_v6.9.sql` (gift status and reminders, set-by-host replies, drop-in moments, dial-in codes, players-only Secret Santa)

   Each file stops with "run migrations/… first" if the one before it is missing, and
   changes nothing. A brand-new database can run `schema.sql` instead. It's the same end state.
   Until you run them, the app shows a "One more step: update the database" panel
   (or, for 007, an "Invite link" note on the card page) instead of crashing.

6. Supabase > Authentication > URL Configuration:

   - Site URL: `http://localhost:3000` (change to `https://yulersvp.com` when you go live)
   - Redirect URLs: `http://localhost:3000/**` and `https://yulersvp.com/**`

7. Supabase > Authentication > Emails > Templates: paste the files from
   `supabase/email-templates/` (subjects are in its README). Their links go to
   `/auth/confirm?token_hash=...`, so they work in any browser. The default templates
   use the PKCE flow, which fails with "code challenge does not match" when the link
   opens in a different browser.

8. Username sign-in uses `CRON_SECRET` as a server secret. Set it in `.env.local`
   and run `select private.set_job_secret('cron', '<same value>');` once in the SQL
   Editor. Without it, email sign-in still works.

## proxy.ts vs middleware.ts

`proxy.ts` is for **Next.js 16** (`export async function proxy`). On **Next.js 15
or earlier**, rename it to `middleware.ts` and export `middleware` instead. Leave
`lib/supabase/proxy.ts` alone. The proxy already protects `/dashboard`,
`/contacts`, `/cards/*` and `/account/*`, and leaves `/`, `/invite`, `/login`,
`/forgot-password`, `/check` and `/auth` public.

On **Next.js 15** also delete line 6 of `components/santa/globe-scene.tsx`
(`/* eslint-disable react-hooks/immutability */`). That rule only exists in the
React Compiler lint plugin that ships with Next 16, and Next 15's build stops on
unknown rules. Everything else builds unchanged on 15.5 (checked with 15.5.29).

## Pages

| Route | What it does |
| --- | --- |
| `/` | Landing page: hero with a live invitation mockup and snowfall, how it works, designs, features, FAQ, sign-up call to action. Signed-in hosts see "Open dashboard" |
| `/login` | Sign in with **email or username**, create an account (name, username with a live availability check, email, password) with a "Check your email" screen and resend, or get an emailed sign-in link. "Forgot password?" link. `/login?mode=signup` opens on Create account |
| `/forgot-password` | Email or username → reset link (same answer whether or not the account exists) |
| `/auth/confirm` | Where email links land (`token_hash` + `verifyOtp`): confirm sign-up, magic link, reset password, change email, invite |
| `/auth/callback` | Older PKCE links (`?code=`), with a friendly message if opened in another browser |
| `/account` | Display name, username, change email, link to change password, **Replay the quick tour**, **Delete my account** |
| `/account/password` | Choose a new password (also where the reset link lands) |
| `/check` | Test camera & mic (device pickers, mic meter, preview). Signed-in hosts also get **Start test room**, a real solo video connection test |
| `/dashboard` | First-run **quick tour** (skippable; replay from Account), totals (invited, coming in person, joining virtually, awaiting), a one-time "Pick a username" prompt for older accounts, a "Get your party ready" checklist, your cards |
| `/contacts` | Add contacts (form on the left), searchable list with delete |
| `/cards` | All your cards with reply bars |
| `/cards/new` | Create a card: **occasion** (Christmas, Birthday, New Year's, Hanukkah, Thanksgiving/Friendsgiving, General) and 24 designs, **opening effect** (snow, sparkles, confetti, gold dust, petals, balloons, none) with intensity, optional chime and **Preview opening**, when/where, gift exchange, **Who gets what** (invite types), and optionally pick guests. Live preview with "Preview as" each invite type |
| `/cards/[id]` | Card summary (art, greeting, When, Where), countdown, replies split **in person / virtually**, gift exchange panel, virtual gathering panel (video status, Open the room, Start test room, Test camera & mic, lock), guest list with **Send invite / Resend** (emailed from YuleRSVP) plus Copy · Open · Text per guest, **Send invites to all**, **Texts** (per guest: Not opted in / Opted in / Unsubscribed; for opted-in guests: Text invitation, party-day reminder, Secret Santa text, and Text the invitation to all opted-in guests), add or remove guests, Preview as guest, delete card |
| `/cards/[id]/edit` | Edit everything on a card, including time zone, end time, gift exchange, and how people gather: **In person** (address) and/or **Add a virtual gathering** (with when the room opens) |
| `/cards/[id]/live` | Host live room: join as yourself or as the **Party cam** (rear camera, shown big to everyone); mute one or everyone, spotlight, lower hands, remove, lock |
| `/invite/[token]` | Public guest page: wax-sealed envelope that opens to the real card (or the card directly), live countdown, **Coming in person / Joining virtually / Can't make it** with a note (choices match the host's format), grab bag or Secret Santa (opt in, wishlist, reveal), a "Your seat" block with **Join the gathering** for virtual guests (active when the room opens) and Test camera & mic, an optional **Get texts about parties** checkbox (unchecked) with a mobile number, right below the RSVP buttons, Track Santa |
| `/i/[code]` | **v6.4 shared invite link** (one per card, from **Copy invite link** on the card page). Rich link preview (`opengraph-image` / `twitter-image`, "Daniel L. invited you"), then one field: phone or email. A match on the card's guest list opens that guest's own `/invite/[token]`; no match offers **Try a different number or email** or **Ask Daniel to add me** (a request the host approves or dismisses on the card page or dashboard). Rate-limited; shows no guest data |
| `/invite/[token]/live` | Guest live room: lobby with camera/mic preview and an optional name tag ("Grandma · Boston"), then the room: gallery (paged: 6/9/16 per page) or speaker view, raise hand, reactions, chat, people list |
| `/optout/[token]` | Guest preferences: unsubscribe from emails, turn off texts, erase my details |
| `/privacy`, `/terms`, `/sms-terms` | Legal pages (placeholder text marked for legal review) |
| `/api/twilio/inbound` | Twilio inbound webhook (signature-checked): STOP (site-wide opt-out) / START / HELP |
| `/api/live/token` | Issues LiveKit tokens (guest by invite token, host by session) |
| `/api/twilio/voice` | **v6.9 phone dial-in** (off unless `DIALIN_ENABLED=true` and the dial-in settings are set): Twilio voice webhook, signature-checked; asks for the party's 7-digit code and connects the caller to the video room by SIP. See `UPDATE-6.9.md` |
| `/api/cron/gift-reminders` | Daily Vercel Cron: Secret Santa match and reminder emails (never texts) |
| `/santa` | Christmas Eve Santa tracker: 3D globe, live position, nine reindeer. `?from=/invite/<token>` adds a "Back to your invitation" link |

## Names guests see (v6.5)

Guests never see a username or an email address as a person's name. Hosts add a first and
last name at sign-up (or once, from the dashboard or card page, if their account predates
v6.5). Formats:

- **Daniel Lamontagne** on things addressed to one guest: their invitation, the envelope,
  the email ("Daniel Lamontagne via YuleRSVP").
- **Daniel L.** on anything shared or public: link previews ("Daniel L. invited you"), the
  invite-link page, the video room, shared items.
- **Daniel** in friendly copy: "Ask Daniel to add me", "Daniel draws names soon",
  the header chip.
- No name yet: "Your host" / "You're invited", and email comes from "YuleRSVP". Sending
  invitations, texting invitations and copying links wait until a name is added, with a short
  form right there on the card page.

## Shared invite link (v6.4)

Each card gets one short link, `https://www.yulersvp.com/i/<code>` (10 random
characters). The host copies it from **Invite link** on the card page, can make a
**New link** (the old one stops working) or **Turn off link**. Guests confirm a
phone or email; the server (`share_confirm`, a security-definer function that
needs `CRON_SECRET`) matches it against that card's guests only: email
case-insensitively (Gmail dots and +tags ignored), phone as E.164 against the
contact's phone and the guest's texting number. One match goes straight to that
guest's invitation; a shared household phone shows a short "Which invitation is
yours?" list (first name + initial). Tries are limited to 10 per visitor and 60
per link per 15 minutes; add-me requests to 5 per visitor and 30 per link per hour,
deduplicated. **Approve** adds the person to Contacts and the card as a normal
guest (never opted in to texts). Opens, matches, RSVPs and requests show in
**Activity** on the card page and dashboard, next to emails and texts. Needs
`migrations/007_v6.4.sql`.

## Invite types ("Who gets what")

Each card has 1–8 invite types; every guest belongs to one (new guests get the
default). A type says whether its guests are invited **in person** (they see the
address and can use the virtual room as a backup if the card has one), **virtual**
(they never receive the address; the database leaves it out of their invite), and
whether they're in the **grab bag** and/or **Secret Santa**. A type can also carry a
private note ("Park on Maple St"). What a guest can do is always the type's
switches AND what the card offers, computed in the database (`private.guest_caps`)
and used by `get_public_invite`, `respond_to_invite`, `get_live_access`, the Secret
Santa RPCs and invitation emails. Change a guest's type from the guest list. Virtual
Secret Santa guests can add a private mailing address that only their Santa sees,
after names are locked (never the host).

## Privacy and opt-outs

Every invitation links to `/optout/<token>`: guests can unsubscribe from all
YuleRSVP emails (honored for every host, and checked before every send; emails
also carry `List-Unsubscribe` headers), turn off texts, or erase their note,
wishlist, mailing address and phone. Hosts can delete their account from Account
(cards, guests, replies, contacts, then the login).

## Behavior worth knowing

- **Email and Text links** are percent-encoded with `encodeURIComponent`, so spaces
  are `%20`. There are no more `+` signs in Mail. Greeting names are friendly:
  "Aunt Mabel Henderson" becomes "Hi Aunt Mabel!". The Text link uses the
  iOS/macOS Messages form `sms:NUMBER&body=...`.
- **Invites are never sent automatically.** **Send invite** emails one guest from
  YuleRSVP (through Resend) when you click it; **Send invites to all** does
  the rest after a confirm. Email and Text open your own Mail or Messages app with
  a prefilled note instead. The only automatic emails are Secret Santa matches,
  and only when the host picks "Email them" and locks the names. The only automatic
  text is the one welcome text a guest gets right after ticking the text opt-in box.
- **The envelope animation:** the seal pops, the flap swings open in 3D, then the
  real invitation (art, greeting, date and place) slides up out of the pocket and
  the envelope drops away. Visitors with "reduce motion" turned on skip straight
  to the card. Snowfall and sparkles also respect that setting.
- **Toasts** confirm actions (link copied, contact saved, guest removed, card
  created or deleted, reply sent). Messages from server actions arrive as
  `?notice=...` and are removed from the address bar after they show.
- **Deleting a contact** who is still on a card is blocked by the database
  (`invitations.contact_id` is `ON DELETE RESTRICT`). The app shows which cards
  they are on. Remove them from those cards first.
- **Removing a guest** deletes their invitation and reply, and their link stops
  working ("Invitation not found").
- **Deleting a card** deletes its invitations and replies (cascade). Contacts stay.
- **Invite links** use the request host (`x-forwarded-host`/`x-forwarded-proto`
  behind a proxy), falling back to `NEXT_PUBLIC_SITE_URL`.
- Pages wrap their data access in `<Suspense>`, and `lib/supabase/server.ts` calls
  `await connection()`, so the app builds under Next.js 16 Cache Components. Both
  are harmless on Next.js 15.

## Countdown and time zones

Each card stores an IANA time zone (`cards.timezone`). A new card defaults to the
host's browser zone, and it can be changed in the card form. The party starts at the
date and time in that zone (no time means the start of the day). It ends at the end
time (the next day if the end is earlier than the start), otherwise 4 hours later,
or at midnight for an all-day party. The same rules run in SQL
(`private.party_starts_at` / `party_ends_at`) and in `lib/party-time.ts`.

The countdown renders a placeholder on the server and starts ticking after
hydration, so the markup never mismatches. It shows days, hours, minutes and seconds
before the party, "The party is on!" with a **Join the live party** button during
it (the button appears 30 minutes early), and "Thanks for coming" after.

## Gift exchange

- **Grab bag:** a budget and an optional note, shown on every invite ("Bring one
  wrapped gift around $25").
- **Secret Santa:** guests who replied Accept or Maybe can opt in on their invite
  and keep a wishlist of up to 10 ideas, each with an optional link. The host taps
  **Draw names**: a random single cycle, so nobody draws themselves and there are no
  two-person swaps. It needs at least 3 people. Redraw as often as you like, then
  **Lock names**. Only after locking can each guest tap **Reveal who you're shopping
  for** on their invite. If an unlocked draw's opt-ins change, the draw is cleared.
  **Reset draw** clears a lock.
- **Privacy:** pairings stay hidden from the host unless they turn on "Show me the
  pairings". Wishlists are visible only to the guest's own Secret Santa. Guest RPCs
  only ever return the caller's own match.
- **Delivery:** "On their invitation" (you share links as usual) or "Email them": once names are locked, each participant gets their match N days before the
  party (default 14), plus a reminder 3 days before. Each send is recorded in
  `gift_sends`, so it never goes out twice. (Texting a guest that their match is ready
  is a separate, host-triggered button under Texts.)

## Setting up video for virtual gatherings (LiveKit Cloud)

1. Create a free project at cloud.livekit.io.
2. Go to **Settings > API Keys** and create a key. Copy the WebSocket URL
   (`wss://<project>.livekit.cloud`), the API key and the secret.
3. Set `NEXT_PUBLIC_LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` in
   `.env.local` and in Vercel. Restart `npm run dev`, or redeploy.
4. Check it: sign in, open `/check`, and press **Start test room**. It checks the
   settings, pings the video service with your key, joins a private room on its own,
   sends your camera and mic, and leaves. Every step shows a check mark or the reason it failed.
5. On a card, turn on **Add a virtual gathering** and pick when the room opens (at the
   start, or 15 minutes to 2 hours before). Guests who answer **Joining virtually** get a
   Join button on their invitation that turns on at that time and works until the end.
   Hosts can open the room any time and join as "Party cam" with mute, remove and lock
   controls. Guests who said they can't make it, or haven't replied, are asked to reply first.

The UI is fully custom: no LiveKit stylesheet, logos or prefabs. Rooms are named
`yule-<card id>`. Guest tokens can only publish camera and mic, and they expire when
the party ends.

## Sharing in the video room (v6.5)

The **Share** button in the room's dock opens a sheet with four choices:

- **Recipe**: name, ingredients and steps (one per line). Paste a whole recipe into
  Ingredients and it's split into name, ingredients and steps for you.
- **Photo**: a JPEG, PNG or WebP, for example a photo of a recipe card. Shrunk in the
  browser to about 1600 px, at most 4 MB.
- **Slides or PDF**: a PDF up to 25 MB, shown page by page right in the room. The person
  who shared it (or the host) turns the pages and everyone follows; someone who joins late
  opens on the current page. PowerPoint, Keynote and Google Slides: export as PDF to show it
  in the room, or share its link.
- **Link**: opens in a new tab, with an optional note.

Everything is saved to the card: guests find it on their invitation under
**Shared during the party**, and the host sees it on the card page with **Remove**.
The host can remove anything; a guest can remove what they shared. Text is stored and
shown as plain text (no HTML), links must be http(s).

Needs `npm install pdfjs-dist@6.5.438` (renders PDFs in the browser) and
`migrations/008_v6.5.sql`, which also creates the private `shared-items` Storage bucket
and its policies. If your project has no Storage, the SQL skips the bucket with a notice:
recipes, notes and links still work; photos and PDFs don't.

How files are protected: uploads go only to a one-time path the database issues for that
card (10 minutes); photos are streamed through the app after it checks the invitation, and
PDFs open through a 10-minute signed link handed out after the same check. Storage paths are
random and never shown on a page. Removed items stop being readable. Files of removed items
stay in the bucket (the app has no admin key to delete them); clear them from the Supabase
Storage page if you like.

## Setting up email (Resend)

1. Create an account at resend.com and add a **domain** you own (for example
   `yulersvp.com`).
2. Add the DNS records Resend shows (SPF/MX and DKIM, plus DMARC if you like) at
   your DNS host. Wait for the domain to show **Verified**. Until then Resend only
   delivers to your own address.
3. Create an API key with Sending access and set `RESEND_API_KEY`. `EMAIL_FROM` is
   optional and defaults to `YuleRSVP <invites@yulersvp.com>`; set it if you send
   from another verified address.
4. Set `NEXT_PUBLIC_SITE_URL` to your public `https://` URL. Email links and the
   header art (`public/email/*.jpg`) are served from it.

All email goes through one server-only module, `lib/email/resend.ts`, which uses
the official `resend` SDK. Invitations and Secret Santa mail share it.

### Invitation emails

- **Send invite** on a guest row emails that guest a branded invitation (card art
  in the category's colors, "Daniel invited you to the Christmas party", the host's
  note, When in the card's time zone, Where with a Maps link, an in-person / by-video
  line that matches the guest's invite type, Good to know, and a big **Open your
  invitation** button; no raw URL is printed in the body) with a plain-text version.
  It is the only way email leaves the app (there is no "open my mail app" button).
- **Who it's from.** The From name is the host's full name: `"Daniel Lamontagne via
  YuleRSVP" <invites@yulersvp.com>`, and the email says "Daniel invited you…". The name
  comes from the profile's first and last name (v6.5), never from a username or email
  address. With no name yet, sending waits and the card page asks for it right there.
  Replies go to the host's sign-in email (reply-to).
- The button is disabled, with a tooltip, when the contact has no email or Resend
  isn't configured. After a send the row shows **Emailed Dec 5, 1:10 AM** (in your
  own time zone) and the button becomes **Resend**, which asks first.
- **Send invites to all** lists who will get it, then sends through
  Resend's batch endpoint (up to 100 per request, one request at a time).
- **No double sends:** every click gets its own Resend idempotency key
  (`invite/<invitation id>/<click id>`; bulk: `invite-all/<card id>/<click id>/<n>`).
  A double-click or retry returns the first result instead of sending again.
- **Log:** each attempt is written to `invitation_sends` (append-only, RLS: hosts
  see and add only rows for their own guests). A trigger keeps
  `invitations.last_emailed_at` and `email_send_count` up to date. Guests never
  see any of it.

## Setting up texts (Twilio)

**How texting works (v6.3, matches the registered A2P 10DLC campaign):** the host
always emails the invitation first. On the invitation page, right below the RSVP buttons,
the guest sees an optional, unchecked **Get texts about parties** box with the registered
wording and a mobile-number field. Ticking it and tapping **Join texts** opts that number
in once, for every YuleRSVP host and card (`sms_subscribers`), and sends one welcome text.
After that, on a card's **Texts** section, the host can text any guest marked **Opted in**
the invitation link (max 3, once per 24 hours), a party-day reminder (party day only, card
needs a start time) and a Secret Santa notice (once the guest has a match). STOP opts the
number out of all YuleRSVP texts; START resubscribes. These four messages are the only
texts the app can send; `sendSms()` refuses anything else. Exact wording, segments and
rules: `sms-compliance.md`. The guest-row **Text** link still just opens the host's own
Messages app.

1. Run `migrations/006_v6.3.sql` in the Supabase SQL editor (works whether or not you ran
   `005_v6.2.sql`; 005 is now an empty placeholder).
2. Register the A2P 10DLC brand and campaign, buy a local number and put it in a
   Messaging Service.
3. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_MESSAGING_SERVICE_SID`
   (or `TWILIO_FROM_NUMBER`) in Vercel, then redeploy. `CRON_SECRET` must be set (the
   opt-in checkbox and the webhook use it) and match `private.set_job_secret('cron', …)`.
4. In the Messaging Service > Integration, set **Incoming messages > Send a webhook** to
   `https://www.yulersvp.com/api/twilio/inbound` (HTTP POST). STOP and START depend on it.
5. YES is no longer special in the app. If you customize the STOP/HELP/START replies in
   Opt-Out Management, set `SMS_KEYWORD_REPLIES=twilio`.
6. Texts skip any number that has opted out (`sms_opt_outs`), for every host.

## Setting up the daily cron (Vercel)

1. `vercel.json` schedules `GET /api/cron/gift-reminders` daily at 14:00 UTC (9 or
   10 am Eastern). Crons run on production deployments. Hobby plans allow daily
   crons.
2. Create a secret: `openssl rand -hex 32`. Add it in Vercel as `CRON_SECRET`.
   Vercel sends it as `Authorization: Bearer <CRON_SECRET>`.
3. In the Supabase SQL editor, store the same value once (only a SHA-256 hash is kept):

   ```sql
   select private.set_job_secret('cron', 'paste-the-same-CRON_SECRET');
   ```

4. Test it: `curl -H "Authorization: Bearer $CRON_SECRET" https://YOUR_DOMAIN/api/cron/gift-reminders`
   returns `{ ok, claimed, sent, failed }`.

### Why there is no Supabase secret key

The cron needs to read other people's contacts and pairings, which normally calls
for the service role / secret key. Instead, it uses the **publishable key** and two
`SECURITY DEFINER` functions, `gift_claim_due_sends` and `gift_finish_send`.
- Each function first checks `CRON_SECRET` against a hash in `private.app_secrets`.
  That schema isn't exposed to the API, and `set_job_secret` can't be run by API
  roles.
- A leaked publishable key alone can't call them.
- A leaked `CRON_SECRET` only exposes what's due to be sent, never arbitrary tables.

The live token route needs no admin database access either. Guests are checked
through `get_live_access(token)`, and hosts by RLS on their own card. Every secret
(`LIVEKIT_API_SECRET`, `RESEND_API_KEY`, `TWILIO_AUTH_TOKEN`, `CRON_SECRET`) is read
only in server files marked `import "server-only"` or in route handlers.

## Install as an app (PWA)

`app/manifest.ts` makes YuleRSVP installable: standalone display, pine theme color,
ornament icons (192, 512 and maskable 512) and an Apple touch icon. On iPhone, open
the site in Safari, then Share > Add to Home Screen. In Chrome, use Install app.
There are no push notifications yet.


## Joining choice and gift exchange (v6.6)

Each guest has one plain choice: **In person**, **Online** or **Either** (stored as the
card's three built-in invite types, so the address rules stay in the database). Cards that
still use custom guest groups keep them, with an optional "Use the simpler setup" switch
that can be undone for 30 days.

With `GIFT_V2=true` (after `migrations/009_v6.6.sql`), a Secret Santa gets a join-by date.
The morning after it, names are drawn automatically (daily cron `/api/cron/gift-reminders`,
and also when the host or a guest opens their page). Couples and households never draw
each other; the host can draw again with one tap before names go out. A Santa and their
giftee can ask each other anonymous questions on the invitation page, with an email
notice. New gift messages are email only: the four registered texts are unchanged.

YuleRSVP sets only the sign-in cookies it needs. There are no advertising or tracking
cookies, so no cookie banner is needed. See `UPDATE-6.6.md`.

## Groups, rooms, cooking together and quick starts (v6.7)

After `migrations/010_v6.7.sql`: contact groups (with a default way to join and households),
quick starts on New card, breakout rooms in the video room (set up on the card page), the
Santa tracker panel and Cook together in the video room, a party-morning email for online
guests, "Add someone late" / "Take someone out" / "Ask to join" for the gift exchange, tip
cards and a new tour. Before 010 runs, these parts hide themselves.

Shopping links on the gift reveal are built but **off**: they only appear with
`AFFILIATE_ENABLED=true` plus a partner setting. See `UPDATE-6.7.md` for the settings,
the disclosure wording and what is not built yet.

## Amazon links, gift ideas, moments and phone dial-in (v6.8, v6.9)

- **Amazon (v6.9):** every Amazon link on the site carries one tag, the site's own
  `AMAZON_ASSOCIATE_TAG` (default `yulersvp-20`), including links guests paste.
  Hosts no longer add their own tracking ID. `AMAZON_WISHLIST=off` hides all Amazon parts.
  One line shows near Amazon links: "As an Amazon Associate, YuleRSVP earns from
  qualifying purchases. Your price is the same." No percentages are shown anywhere.
- **Gift ideas:** a curated list in `lib/gift-catalog.ts` (Kitchen, Cozy clothes, Home,
  Toys & games; filter by price and who it's for). Each idea is an Amazon search link with a
  typical price range, never a made-up product, price or rating. Guests tap **Add to my list**.
- **After `migrations/012_v6.9.sql`:** "I've got the gift" for Secret Santa and grab bag
  players, the host's **Who has their gift** list with one **Send a friendly reminder** email
  a day, **Mark reply** for guests who answered in person or by phone ("set by you"),
  **drop-in moments** (the toast, gift opening, time with the kids, just to say hi, or your own)
  that guests who can't stay pick on their invitation, and Secret Santa draws only among people
  who are actually playing. Before 012 runs these parts hide themselves.
- **Phone dial-in:** built and **off** by default. Setup (Twilio number, LiveKit SIP trunk and
  dispatch rule, settings, costs) is in `UPDATE-6.9.md`.
