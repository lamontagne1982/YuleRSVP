# YuleRSVP 6.20: guests can join any way, find their invitation without the link, and see the host's full name

If you haven't installed 6.19 yet, this zip contains it too.

## What you need to do

1. Install with the command at the bottom.
2. **Run one database update, migration 017** (after 016). In Terminal:

   ```
   cd ~/Documents/yulersvp && pbcopy < migrations/017_v6.20.sql
   ```

   Then open Supabase, SQL Editor, New query, paste, and click Run. It says "Success. No rows returned." If it says to run 016 first, run `migrations/016_v6.16.sql` and then 017 again. Until 017 is run, the site keeps working: the link preview uses the short name ("Daniel L."), the home page lookup says it isn't ready yet, and signed-in guests see the older invitations list.
3. Record the 4 new tour lines (below). The other 195 recordings are kept exactly as they are.

No new environment variables. The lookup uses the `CRON_SECRET` and publishable key the site already has, and the phone line uses your existing dial-in settings. There is still no service role key anywhere in the app.

## What changed

- **The link preview (the picture and words a text message shows).** The host's full name now leads: "Daniel Lamontagne invited you to Christmas party". Below it, a dark green band says "JOIN ANY WAY YOU LIKE" with large pills for In person, By video and By phone (only the ways that party really offers). The text under the picture says it too: "Daniel Lamontagne invited you · Join in person, by video, or by phone". If a host saved only a first name, it says "Daniel invited you". Long names and titles are sized down and shortened so nothing overlaps or gets cut off. The full name comes from the first and last name in the host's profile, and anything that looks like an email, a link or a number is never shown.
- **"Find your invitation" on the home page.** A guest types the email address or phone number their invitation went to and taps "Find my invitation". They see only their own invitation: the party, the host's full name, the date and time, a big "Open my invitation" button, and, when phone dial-in is on, the number to call and their seven-digit party code. Several matches show as a list. No match shows warm help. Phone numbers work in any common US form, and emails ignore capitals, spaces, Gmail dots and +tags. The lookup runs on the server, is limited per visitor (8 tries per 15 minutes), per email or phone (5 per hour) and site-wide, only shows parties from yesterday on, and never shows other guests, notes or the address.
- **"Parties you're invited to" for signed-in guests.** The dashboard (and /invitations) shows parties where the account's email (or confirmed phone) is a guest, with the host's full name, the date and time, their reply, their own invitation link and the phone details. It never shows host controls or anyone else's details, and parties you host aren't listed there.
- **Guest list shows each guest's email and phone.** Right under each name, easy to read and copy, with "Texts:" when a guest gave a different number for texts. The filter chips from 6.17 work as before.
- **The tour has a new refresher, "Find your invitation without the link"** (4 steps, at /tour/find-invitation and on /demo). Aunt Linda finds her invitation from the home page, the host sees emails and phones on the guest list, and Sam sees "Parties you're invited to". Not one word of the existing narration changed.
- "Daniel L. invited you" is now "Daniel Lamontagne invited you" on the sign-in page, the card page and the name setting.

## Recording the 4 new lines (on your Mac)

```
cd ~/Documents/yulersvp
npm run tour:audio -- --dry-run     # should say: Already recorded: 195. Still to make: 4.
npm run tour:audio                  # makes only the 4 new clips, about 15 seconds
git add -A public/tour/audio lib/tour/audio-manifest.json && git commit -m "Add tour audio for Find your invitation" && git push
```

The zip has no audio files and an empty manifest in it, and the install command below keeps your own recordings and manifest.

## Texts (Twilio)

- Unchanged. `lib/messaging/sms-copy.ts` is byte-for-byte the same as 6.13. No new kinds of text.

## Install command (Mac Terminal)

Put `yulersvp-v6.20.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.20.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/migrations/017_v6.20.sql" || { echo "This doesn't look like the 6.20 zip"; exit 1; }
test -f "$TMP/public/tour/sparkle-chime.mp3" || { echo "The sparkle chime is missing from the zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules --exclude lib/tour/audio-manifest.json --exclude public/tour/audio "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/).env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.20: join any way link preview, find your invitation, parties you're invited to, guest contacts"
git push
echo "Done. Now run migrations/017_v6.20.sql in the Supabase SQL Editor (see UPDATE-6.20.md), then npm run tour:audio for the 4 new lines."
SH
```
