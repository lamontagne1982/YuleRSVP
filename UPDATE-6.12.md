# YuleRSVP 6.12: a bigger gift catalog, one reminder button, texts that match the registration, Santa's globe, recipes from a link, and a clearer tour

## What you need to do

1. **Run the database update in Supabase, after 014.**
   - In Terminal, in your app folder, run: `pbcopy < migrations/015_v6.12.sql` (this copies the file).
   - In Supabase, open **SQL Editor**, click **New query**, paste, and click **Run**.
   - **015 needs 014.** If it says to run 014 first, run `migrations/014_v6.11.sql` the same way, then 015 again.
   - Safe to run more than once.
2. Install with the command at the bottom (it builds, commits and pushes; Vercel redeploys).
3. Nothing new in `NEXT_PUBLIC_*`. Two optional server settings in Vercel (see "November note" below):
   `NOVEMBER_HOST_EMAIL=on` and `MAILING_ADDRESS`. Leave them out and that email never sends.

## Texts (Twilio): matched to the registration, no new kinds

- The app still sends only the **4 registered texts** (opt-in confirmation, invitation, party-day reminder,
  Secret Santa notice), plus the registered **HELP** reply. Nothing new needs registering.
- v6.12 makes their wording match the samples registered with the campaign **exactly**: each one now ends with
  " Sent via YuleRSVP by <host name>." (the party host's name; "your host" when the host hasn't typed a name),
  the HELP reply is the registered one, and apostrophes are plain ASCII so every text stays GSM-7 (fewer billed
  segments). `lib/messaging/sms-copy.ts` has the builders; `sendSms()` refuses anything else.
  The full text of each, with segment counts, is in `sms-compliance.md`.
- The opt-in checkbox wording and `app/invite/demo/` are unchanged. `app/invite/[token]/sms-opt-in.tsx` is unchanged.
- No gift text, no "tomorrow" text, no November text. Reminders that happen on their own go **by email** (free with Resend).
- On party day the host can send the registered party-day reminder to every opted-in guest in one click
  (still host-triggered, once per guest).

## What the database update (015) does

- **One gift reminder email per guest per party.** New `gift_reminders` table with unique indexes, so a guest
  can get at most one reminder email per party, whoever sends it. If the host already reminded someone (by
  email or by the copied group text), the daily job skips that guest. Enforced in the database (tested).
- `gift_remind_claim`, `gift_remind_group_text`, `gift_remind_status`: the card page's
  **Remind the 4 still shopping** button and its **Copy a message for your group text**.
- **"The party is tomorrow" email**: `party_claim_tomorrow`, once, to guests who said yes or maybe.
- **November note to past hosts** (`host_email_prefs`, `host_november_sends`, `november_claim_hosts`,
  `host_email_unsubscribe`): once a year, November 1–14, to hosts with accounts. Never to guests.
- **Texts signed by the host**: `sms_host_claim` returns the host's name; `sms_host_name` (server job only) gives
  the host name for the opt-in confirmation and the HELP reply.
- **Tour prompt**: `profiles.tour_prompt_done_at`, `tour_prompt_state`, `tour_prompt_done`.
- `yulersvp_v612()` version check.

## What changed in the app

- **Gift catalog** (guests' wish list and "More ideas"): 122 ideas, filters for price, kind, who it's for and age,
  plus sort; six at a time with **Show more**, and **See all** in a big view. Price bands only (never "live"
  prices). Amazon links carry the `yulersvp-20` tag; nothing says hosts earn anything.
- **Shopping**: under the person's wish list, **More ideas in your budget** with the same filters (more than 3
  options, no clutter).
- **One reminder button** on the card page: **Remind the N still shopping** emails each of them once, and
  **Copy a message for your group text** gives a ready message to paste in the family group text (free).
- **Guest row text button**: "Text from YuleRSVP" for opted-in guests, "Text from my phone" otherwise (with the
  confirm prompt). After a guest opts in, the host's card page shows it on the next load.
- **Party day**: "Text the party-day reminder to the N who opted in".
- **Where's Santa?** in the video room is the 3D globe again (Earth, the sleigh, the gift counter), with Santa
  over the **far side of the Earth** from the party's time zone (the middle of the night there). Without WebGL it
  falls back to the flat map. Works on desktop and phone.
- **Recipes**: paste a link to a recipe page (we read its schema.org Recipe data; https only, never private
  addresses), paste the text, or upload a PDF. It's tidied into one action per step, with amounts highlighted and
  timers found, and you can edit everything before sharing. No photo reading.
- **Demo** in the signed-in nav: the full tour and each refresher, with one sentence and its length.
- **First sign-in**: a one-time "Show me the tour" / "No thanks" prompt. Never shown again once answered.

## The tour

- About 7 minutes; 31–34 steps depending on the forks (email + online 33, link + online 34, email + in person 31,
  link + in person 32). 8 refreshers. See TOUR.md.
- Fork buttons go straight into their path (email opens the confirm dialog; the link is copied), each option says
  what's different, a "Your path" pill shows the branch, and the narration says where the paths meet again.
- New: Uncle Joe ticks the (unchanged) text checkbox; the wider catalog; a week-later check-in from the dashboard
  with the one reminder button and the group-text paste; a recipe loaded from a link; the party-day one-click text;
  the real Santa globe.
- Narration no longer gets cut off: steps that move on by themselves wait for the voice to finish.

## November note (optional)

- Off unless both are set in Vercel (server only, not `NEXT_PUBLIC`):
  - `NOVEMBER_HOST_EMAIL=on`
  - `MAILING_ADDRESS` (your postal address, shown in the footer as CAN-SPAM requires)
- Runs inside the existing daily job (`/api/cron/gift-reminders`), November 1–14 only, once per host per year,
  to past hosts with a confirmed email. Each email has a one-click unsubscribe link (`/unsubscribe/host/<token>`)
  and the mailing address. Nothing goes to guests.

## How to see it

1. Card page of a Secret Santa party: **Remind the N still shopping**, then **Copy a message for your group text**.
2. A guest's invitation: **Join** the gift exchange, open **More filters** in the wish list, **Show more**.
3. Video room → **Where's Santa?** (on a phone too).
4. Video room → Share → Recipe: paste a recipe page link and **Load recipe**.
5. Nav → **Demo**.

## Install command (Mac Terminal)

Put `yulersvp-v6.12.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.12.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/migrations/015_v6.12.sql" || { echo "Migration 015 missing from the zip"; exit 1; }
rsync -a --exclude .env.local --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/).env.local$'; then echo "STOP: .env.local is staged"; exit 1; fi
git commit -m "YuleRSVP v6.12: gift catalog filters, one reminder button, texts match the registration, Santa globe, recipe import, clearer tour"
git push
echo "Now run migrations/015_v6.12.sql in Supabase (after 014): pbcopy < migrations/015_v6.12.sql"
SH
```

Then run 015 in Supabase (step 1), after 014.
