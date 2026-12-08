# YuleRSVP update 6.4: one shareable invite link per card

Each card now has **one link you can paste anywhere**: a group chat, a post or a text to many people. Guests confirm their phone number or email, YuleRSVP finds them on the card's existing guest list, and they see their usual invitation page. There's no second guest list and nothing new to manage.

> **Your live site is still on 6.2.** This zip contains everything from 6.3 as well, so you can go straight from 6.2 to 6.4. You must run **two** SQL files, **in this order**: `migrations/006_v6.3.sql` first, then `migrations/007_v6.4.sql`. 007 stops with "run migrations/006_v6.3.sql first" if 006 hasn't been run. Read `UPDATE-6.3.md` for what 6.3 changed (the checkbox text opt-in) and its Twilio step.

## What guests see
1. **The link preview.** In iMessage, WhatsApp, Slack and similar apps, the link shows a festive cream-and-deep-green card image (1200×630, with artwork for the card's occasion). It reads **"Daniel L. invited you"**, then the event name and the date and time, with **yulersvp.com** at the bottom. The preview never includes a guest's name or the address.
2. **Confirm page:** *"Confirm your number or email to view Daniel L.’s invitation."* There's one box, which takes either a phone number or an email. Any phone format works: (555) 201-1111, 555-201-1111, +1 555 201 1111 or 1-555-201-1111. Below it is a big **Continue** button. There's no instruction text.
3. **On the list:** the guest goes straight to their own invitation, the same page an emailed invite opens. It has their name, your name, the details, the RSVP buttons and the optional "Get texts about parties" box. If they already replied, it shows their reply and lets them change it.
4. **Not on the list:** the page says *"We don’t have that number or email on Daniel L.’s guest list."* It offers two buttons:
   - **Try a different number or email**
   - **Ask Daniel to add me:** they type their name, and the number or email they entered is kept. You get a request to approve.
5. **Typo:** "That doesn’t look like a phone number or email." appears under the box, and they stay on the page.
6. **Shared family phone:** if one number belongs to several guests on the card, the guest sees "Which invitation is yours?" with first names and last initials, like "Sam W.", and taps one.

Email invites and texted invites work exactly as before. Their private links still skip the confirm step.

## What you see (card page and dashboard)
- **Invite link** box on the card page:
  - it shows `https://www.yulersvp.com/i/<10 random characters>` and a **Copy invite link** button, with an "Invite link copied" toast;
  - **New link** makes a fresh link, and the old one stops working;
  - **Turn off link** / **Turn on link**.
- **Requests to join** appears on the card page and the dashboard when someone asks to be added. Each request has **Approve** and **Dismiss**:
  - **Approve** adds the person to Contacts, reusing an existing contact with the same email or phone, and puts them on the card as a normal guest. It does **not** sign them up for texts; only the guest can do that, with the checkbox.
  - Once approved, they open the same link again and it finds them. You can also email them as usual.
- **Activity** shows on the card page, and **Recent activity** on the dashboard. Both list everything in one place: emails sent, texts sent, RSVPs, "Someone opened your invite link", "Sam opened their invitation from your invite link", "Sam RSVP'd through your invite link" and add-me requests.

## How matching works
- It checks only **this card's** guests, leaving out guests who erased their details.
- **Email:** case-insensitive and trimmed. Gmail and Googlemail addresses ignore dots and "+tags", so Jane.Doe+party@gmail.com matches janedoe@gmail.com.
- **Phone:** normalized to +1XXXXXXXXXX (other countries as +digits). It's compared with the phone on the guest's contact and with the number the guest gave on their invitation for texts.
- The lookup runs on the server, in a database function, using your existing `CRON_SECRET`. The browser never gets the guest list, and no service-role key is used.

## Security
- The link code is 10 random characters (about 58 bits), unique per card. You can replace it with **New link** or turn it off at any time.
- **Rate limits:**
  - confirm tries: 10 per visitor and 60 per link per 15 minutes. Format errors don't count, and the guest sees a friendly "Too many tries for now. Please wait a few minutes and try again.";
  - add-me requests: 5 per visitor and 30 per link per hour;
  - a repeat request from the same email or phone isn't added twice.
- A "visitor" is a keyed one-way hash of the IP address, using `CRON_SECRET`. Raw IPs aren't stored, and the hashes are deleted after a day.
- A match only redirects to that guest's own invitation. A non-match never reveals any other guest, name or count. Names in requests are stripped of markup and shown as plain text.
- The preview and the image show only your short name ("Daniel L."), the event title, the occasion and the date and time.
- Link previews are public and not blocked by sign-in. `proxy.ts` only guards host pages. The pages are marked `noindex`.

**Remaining risk:**
- Anyone who has the link **and** knows a guest's exact phone number or email can open that guest's invitation and RSVP as them. That's the trade-off of a shareable link. Treat it like the invitation itself: share it with people you'd invite.
- Someone hammering the link from many networks could use up the 60-per-15-minutes allowance and briefly lock out real guests. Turning the link off or making a new one fixes that.
- When a phone number is shared, "Which invitation is yours?" shows those few guests' first names and last initials.

## SQL (in this order)
1. If you haven't run 6.3's file yet (your live site is on 6.2, so you haven't):
   ```
   pbcopy < ~/Documents/yulersvp/migrations/006_v6.3.sql
   ```
   Paste it into Supabase > SQL Editor > New query and click **Run**. You don't need `005_v6.2.sql`; it's now an empty placeholder.
2. Then:
   ```
   pbcopy < ~/Documents/yulersvp/migrations/007_v6.4.sql
   ```
   Paste it into a new query and click **Run**. Every existing card gets its own link.

Both files are safe to run twice. Until 007 is run, the card page's Invite link box says "Run migrations/007_v6.4.sql…", and nothing else changes. For a brand-new database, `schema.sql` already includes everything.

## Environment variables and services
- **No new environment variables and no new packages.**
- The confirm step uses `CRON_SECRET`, and `NEXT_PUBLIC_SITE_URL` gives `https://www.yulersvp.com/i/…` links. You already set both.
- `CRON_SECRET` must also be stored in the database. You did that with `select private.set_job_secret('cron', '…')`.
- The preview fonts (Fraunces and Inter, OFL-licensed) ship in `assets/og/`.
- **Twilio:** nothing new for 6.4. Coming from 6.2, do the 6.3 Twilio check in `UPDATE-6.3.md`: the inbound webhook goes to `https://www.yulersvp.com/api/twilio/inbound`, and removing YES from the opt-in keywords is recommended.

## Install (6.2 → 6.4 in one go, or 6.3 → 6.4)
```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.4.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
rsync -a --exclude .env.local --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env\.local$'; then echo "STOP: .env.local is staged"; exit 1; fi
git commit -m "YuleRSVP v6.3 + v6.4: checkbox text opt-in; one shareable invite link per card"
git push
SH
```
Then, in Supabase, run **006_v6.3.sql** and then **007_v6.4.sql** (above). Pushing deploys to Vercel as before.

**After deploying, check:**
1. Open a card, tap **Copy invite link** and paste it into a text to yourself. The preview should show "Daniel L. invited you". Messages caches previews, so a link you've pasted before may show an older preview.
2. Open the link on your phone and enter the email of a guest on that card. You should land on their invitation.
3. Enter an address that isn't on the list, tap **Ask Daniel to add me**, then **Approve** the request on your dashboard.

The host name in the preview comes from your display name on Account: "Daniel Lee" becomes "Daniel L.". If your display name is a single word, the preview shows just that word.
