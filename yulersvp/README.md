# YuleRSVP: full app files (update 4)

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

5. SQL: on an existing database run `migrations/002_v4.sql` once in the Supabase
   SQL editor (safe to re-run). A brand-new database can run `schema.sql` instead,
   which is the same end state.

6. Supabase > Authentication > URL Configuration:

   - Site URL: `http://localhost:3000` (and later your production URL)
   - Redirect URLs: `http://localhost:3000/auth/callback` and
     `https://YOUR_DOMAIN/auth/callback`

## proxy.ts vs middleware.ts

`proxy.ts` is for **Next.js 16** (`export async function proxy`). On **Next.js 15
or earlier**, rename it to `middleware.ts` and export `middleware` instead. Leave
`lib/supabase/proxy.ts` alone. The proxy already protects `/dashboard`,
`/contacts` and `/cards/*`, and leaves `/`, `/invite`, `/login` and `/auth` public.

On **Next.js 15** also delete line 6 of `components/santa/globe-scene.tsx`
(`/* eslint-disable react-hooks/immutability */`). That rule only exists in the
React Compiler lint plugin that ships with Next 16, and Next 15's build stops on
unknown rules. Everything else builds unchanged on 15.5 (checked with 15.5.29).

## Pages

| Route | What it does |
| --- | --- |
| `/` | Landing page: hero with a live invitation mockup and snowfall, how it works, designs, features, FAQ, sign-up call to action. Signed-in hosts see "Open dashboard" |
| `/login` | Sign in, create an account (with the name guests see), or get an emailed sign-in link. `/login?mode=signup` opens on Create account |
| `/dashboard` | Totals (invited, coming, maybe, awaiting), a "Get your party ready" checklist for new hosts, your cards |
| `/contacts` | Add contacts (form on the left), searchable list with delete |
| `/cards` | All your cards with reply bars |
| `/cards/new` | Create a card with a **live preview**, and optionally pick guests (searchable) |
| `/cards/[id]` | Card summary (art, greeting, When, Where), countdown, replies chart, gift exchange panel, live room switch, guest list with **Send invite / Resend** (emailed from YuleRSVP) plus Copy · Open · Email · Text per guest, **Email everyone not yet sent**, add or remove guests, Preview as guest, delete card |
| `/cards/[id]/edit` | Edit everything on a card, including time zone, end time, gift exchange and live room |
| `/cards/[id]/live` | Host live room ("Party cam", mute/remove guests, lock the room) |
| `/invite/[token]` | Public guest page: wax-sealed envelope that opens to the real card (or the card directly), live countdown, Accept / Maybe / Decline with a note, grab bag or Secret Santa (opt in, wishlist, reveal), Join live, Track Santa |
| `/invite/[token]/live` | Guest live room: lobby with camera/mic preview, then the party grid |
| `/api/live/token` | Issues LiveKit tokens (guest by invite token, host by session) |
| `/api/cron/gift-reminders` | Daily Vercel Cron: Secret Santa match and reminder emails/texts |
| `/santa` | Christmas Eve Santa tracker: 3D globe, live position, nine reindeer. `?from=/invite/<token>` adds a "Back to your invitation" link |

## Behavior worth knowing

- **Email and Text links** are percent-encoded with `encodeURIComponent`, so spaces
  are `%20`. There are no more `+` signs in Mail. Greeting names are friendly:
  "Aunt Mabel Henderson" becomes "Hi Aunt Mabel!". The Text link uses the
  iOS/macOS Messages form `sms:NUMBER&body=...`.
- **Invites are never sent automatically.** **Send invite** emails one guest from
  YuleRSVP (through Resend) when you click it; **Email everyone not yet sent** does
  the rest after a confirm. Email and Text open your own Mail or Messages app with
  a prefilled note instead. The only automatic messages are Secret Santa matches,
  and only when the host picks "Email and text them" and locks the names.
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
- **Delivery:** "On their invitation" (you share links as usual) or "Email and text
  them": once names are locked, each participant gets their match N days before the
  party (default 14), plus a reminder 3 days before. Each send is recorded in
  `gift_sends`, so it never goes out twice. A channel is skipped if its provider
  isn't configured or the guest has no email or phone.

## Setting up the live party room (LiveKit Cloud)

1. Create a free project at cloud.livekit.io.
2. Go to **Settings > API Keys** and create a key. Copy the WebSocket URL
   (`wss://<project>.livekit.cloud`), the API key and the secret.
3. Set `NEXT_PUBLIC_LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` in
   `.env.local` and in Vercel. Restart or redeploy.
4. Turn on **Live party room** on a card. Guests can join from 30 minutes before the
   start until the end. Hosts can open it any time and join as "Party cam" with
   mute, remove and lock controls.

The UI is fully custom: no LiveKit stylesheet, logos or prefabs. Rooms are named
`yule-<card id>`. Guest tokens can only publish camera and mic, and they expire when
the party ends.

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

- **Send invite** on a guest row emails that guest a branded invitation (card art,
  greeting, When in the card's time zone, Where with a Maps link, Good to know, and
  a big **Open your invitation** button to their private link) with a plain-text
  version. Replies go to the host's sign-in email (reply-to), so guests can answer
  you directly.
- The button is disabled, with a tooltip, when the contact has no email or Resend
  isn't configured. After a send the row shows **Emailed Dec 5, 1:10 AM** (in your
  own time zone) and the button becomes **Resend**, which asks first.
- **Email everyone not yet sent** lists who will get it, then sends through
  Resend's batch endpoint (up to 100 per request, one request at a time).
- **No double sends:** every click gets its own Resend idempotency key
  (`invite/<invitation id>/<click id>`; bulk: `invite-all/<card id>/<click id>/<n>`).
  A double-click or retry returns the first result instead of sending again.
- **Log:** each attempt is written to `invitation_sends` (append-only, RLS: hosts
  see and add only rows for their own guests). A trigger keeps
  `invitations.last_emailed_at` and `email_send_count` up to date. Guests never
  see any of it.

## Setting up texts (Twilio)

1. Create a Twilio account and buy a phone number with SMS.
2. **A2P 10DLC (US):** carriers block app-to-person texts from unregistered 10-digit
   numbers. In Twilio, go to **Messaging > Regulatory Compliance** and register a
   Brand and a Campaign (use case: "Mixed" or "Account notifications"; sample
   message: "You're Secret Santa for Ben. Details: https://..."). Then add the
   number to a **Messaging Service**. Approval can take days to a few weeks, so start
   early. A toll-free number with toll-free verification is the alternative. Each
   text ends with "Reply STOP to opt out", and Twilio handles STOP automatically.
3. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER` (the
   `+1...` number, or the Messaging Service SID `MG...`).
4. Phone numbers in contacts are sent as E.164. US and Canada numbers like
   "(555) 123-4567" are converted automatically. Other countries need a leading `+`.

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
