# YuleRSVP 6.21: two kinds of party, a simpler card page, co-hosts, and a full tour for each kind of party

If you haven't installed 6.20 yet, this zip contains it too.

## What you need to do

1. Install with the command at the bottom. It first saves your current v6.20 as the git tag `v6.20`, so you can always go back.
2. **Run one database update, migration 018** (after 017). In Terminal:

   ```
   cd ~/Documents/yulersvp && pbcopy < migrations/018_v6.21.sql
   ```

   Then open Supabase, SQL Editor, New query, paste, and click Run. It says "Success. No rows returned." If it says "run migrations/017_v6.20.sql first", run 017 and then 018 again. Migration 018 only adds things (new columns, the co-host table, new functions). It never deletes data. Until 018 is run, the site keeps working as v6.20 did, without the new co-host, bring-list and background options.
3. Record the new tour lines (below). Your existing recordings are never deleted or overwritten.

No new environment variables. There is still no service role key anywhere in the app.

## What changed

- **Two kinds of party.** A **Gathering** is in person, and family who can't be there can drop in by video or phone. An **Online Party** brings everyone together on screen. You choose when you make the card, and you can change it later under "Invitation details, countdown and settings". Existing cards become Gatherings, except cards that were already online-only with a video room (or used breakout rooms or shared recipes), which become Online Parties.
- **The card page puts what you check most at the top.** Copy invite link and See what guests see are always one tap away. The replies are one sentence ("5 coming in person, 2 dropping in, 3 can't make it, 18 haven't answered"), and each number shows just those guests. The guest list sits near the top in a scrollable box with search and filter chips. **Mark as coming** records a reply a guest told you in person, by phone or by text. The "New link" button is gone; "Turn off link" is still in settings.
- **Gatherings say "drop in".** Guests choose "Drop in by video or phone", the host list says "Dropping in", and the section is "Drop-in times". Old replies that said online-only on a Gathering show as "Dropping in".
- **Online Parties** lead with the join link and start time, then what to prepare ahead (shared recipes and what to cook ahead, gift exchange shopping, breakout rooms, and a simple "Test your camera and sound" step), then who's joining.
- **Who's bringing what** (optional, off by default, Gatherings). Guests say what they are bringing when they reply.
- **Gift view for the gift exchange.** When a guest learns who they are shopping for, a tidy gift view opens with category tiles and simple filters. Each idea opens a real Amazon search. No products are made up.
- **Co-hosts.** Invite a co-host by email. Co-hosts sign in with their own account and can see replies, copy and share the link, send invitations and reminders, and add or remove guests. Only the person who created the party can delete it or remove a co-host. Co-hosts never see your other parties.
- **Guests** who haven't asked for texts see a simple "Get text reminders" button. Signed-in guests always see "Parties you're invited to".
- **Ramadan and Eid cards.** Ramadan Iftar, Eid al-Fitr and Eid al-Adha designs in emerald and gold.
- **Optional animated backgrounds** per card, off by default: snow, petals, twinkling stars and lanterns, sparkles. They stay still when the device asks for reduced motion.
- **Tours.** Two full-length tours, "A Gathering, start to finish" (/tour/gathering) and "An Online Party, start to finish" (/tour/online-party). /tour/full still opens the tour and asks "What kind of party are you planning?". Every short "Just show me how to…" demo is still there with its own link, grouped by party type on /tour and /demo. Every tour page has "Back to YuleRSVP / Sign in" (or "Back to my cards" when signed in).
- **Tour audio is safe.** Generating audio never deletes or overwrites recordings. `npm run tour:audio:cleanup` is optional, lists recordings no tour uses any more, and only deletes them after you type "yes".

## Recording the new tour lines (on your Mac)

```
cd ~/Documents/yulersvp
npm run tour:audio -- --dry-run     # lists only the new lines
npm run tour:audio                 # makes only the new clips
git add -A public/tour/audio lib/tour/audio-manifest.json && git commit -m "Add tour audio for 6.21" && git push
```

The zip has no audio files and an empty manifest in it, and the install command keeps your own recordings and manifest.

## Texts (Twilio)

- Unchanged. `lib/messaging/sms-copy.ts` is byte-for-byte the same as 6.13. No new kinds of text.

## Install command (Mac Terminal)

Put `yulersvp-v6.21.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.21.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
if git rev-parse -q --verify refs/tags/v6.20 >/dev/null; then
  echo "Tag v6.20 already exists, keeping it."
else
  git tag -a v6.20 -m "YuleRSVP v6.20, before installing v6.21" && git push origin v6.20
fi
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/migrations/018_v6.21.sql" || { echo "This doesn't look like the 6.21 zip"; exit 1; }
test -f "$TMP/public/tour/sparkle-chime.mp3" || { echo "The sparkle chime is missing from the zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules --exclude .next --exclude lib/tour/audio-manifest.json --exclude public/tour/audio "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/).env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.21: Gatherings and Online Parties, simpler card page, co-hosts, tours for each kind of party"
git push
echo "Done. Now run migrations/018_v6.21.sql in the Supabase SQL Editor (see UPDATE-6.21.md), then npm run tour:audio for the new lines."
SH
```

## Go back to v6.20

In Mac Terminal:

```
cd ~/Documents/yulersvp
git fetch --tags
git diff --name-only --diff-filter=A v6.20 HEAD | grep -v '^migrations/' | tr '\n' '\0' | xargs -0 git rm -f --ignore-unmatch
git checkout v6.20 -- .
git commit -m "Go back to YuleRSVP v6.20"
git push
npm install
npm run build
```

The first line removes files that only v6.21 added (except migration files, which are harmless to keep). Your tour recordings stay, because v6.21 never deleted any. You don't need to undo migration 018: it only added things, and v6.20 ignores them. If the backup folder is easier, copy it back instead (`~/Documents/yulersvp-backup-<date>`).
