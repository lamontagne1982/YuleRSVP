# YuleRSVP 6.22: 39 kinds of party, a grouped party picker, and gifts for the guest of honor

If you haven't installed 6.21 yet, install 6.21 first (its zip and UPDATE-6.21.md), because migration 019 needs migration 018.

## What you need to do

1. Install with the command at the bottom. It first saves your current v6.21 as the git tag `v6.21`, so you can always go back.
2. **Run one database update, migration 019** (after 018). In Terminal:

   ```
   cd ~/Documents/yulersvp && pbcopy < migrations/019_v6.22.sql
   ```

   Then open Supabase, SQL Editor, New query, paste, and click Run. It says "Success. No rows returned." If it says "run migrations/018_v6.21.sql first", run 018 and then 019 again. Migration 019 only adds things: one new column (`cards.honoree_gifts`), a function guests' invitations use to read it, and a safety rule that keeps gifts and confetti off Celebration of Life cards. It never deletes data and it is safe to run twice. Until 019 is run, the site keeps working: the new kinds of party and designs work, and guest-of-honor gift ideas follow each kind's default (on for graduation, baby shower and the other guest-of-honor kinds, off for Birthday).
3. Record the 7 new tour lines (below). Your existing recordings are never deleted or overwritten.

No new environment variables. Gift idea links use the Amazon tag you already have (`yulersvp-20`).

## What changed

- **39 kinds of party** (28 new). "Any occasion" is now **Other event** (same id, so existing cards are unchanged).
  - Holidays: Christmas, Hanukkah, New Year's Eve, Thanksgiving, Easter, Passover, Rosh Hashanah, Halloween, Fourth of July, Memorial Day, Labor Day, Mother's Day, Father's Day, Other holiday.
  - Cultural celebrations: Diwali, Holi, Ramadan, Eid al-Fitr, Eid al-Adha, Kwanzaa, Saint Patrick's Day, Oktoberfest.
  - Life events: Birthday, Graduation, Retirement, Baby shower, Housewarming, Bar or Bat Mitzvah, Baptism, First Communion, Quinceañera, Going-away party, Celebration of Life.
  - Get-togethers: Barbecue, Game night, Block party, Super Bowl party, Family reunion, Other event.
- **"What are you celebrating?"** The New card form opens with four tiles (Holidays, Cultural celebrations, Life events, Get-togethers), each with a small picture and examples. Tap one and its kinds open right below it, each with a preview of its card. On a laptop the four tiles sit in one row; on a phone they stack and only the open one expands.
- **At least 3 designs for every kind** (127 designs in total). Santa is on every Christmas design and the Easter Bunny is on every Easter design. Celebration of Life designs are calm, with no confetti.
- **Gifts fit the kind of party.**
  - Christmas keeps **Secret Santa**. Every other kind calls it a **gift exchange** and it works the same way. Kwanzaa shows a note that zawadi are traditionally handmade or educational.
  - **Gifts for the guest of honor** (new): graduation, retirement, baby shower, housewarming, Bar or Bat Mitzvah, baptism, First Communion, quinceañera, going-away, Mother's Day and Father's Day. The card asks who the party is for ("Who's graduating?"), and guests see **Gifts for <first name>** with six gift idea categories. Each opens an Amazon search with your tag; no products are named and nobody draws names. The host can turn the ideas off. These kinds don't offer a gift exchange or grab bag.
  - **Birthday is unchanged**, plus one optional switch, off by default, to show gift ideas for the birthday person.
  - **Who's bringing what**: barbecue, game night, block party, Super Bowl party, Fourth of July, Memorial Day, Labor Day, Halloween, Passover, Rosh Hashanah, Holi, Saint Patrick's Day and Oktoberfest suggest a bring list instead of gifts. You can still add a gift exchange or a grab bag.
  - The 11 kinds you already had (Christmas, Birthday, New Year's, Hanukkah, Thanksgiving, Family reunion, Easter, Ramadan, Eid al-Fitr, Eid al-Adha and Other event) keep the gift options they had.
  - **Celebration of Life** has no gift features at all, no "Gift exchange" moment, and only None or Petals for the opening effect. The database enforces this too (migration 019).
- **Link previews** (the picture when you paste your invite link) have their own motif for every kind: the bunny for Easter, a crescent moon and lanterns for Ramadan and both Eids, a candle for Celebration of Life, and so on. Before, Easter, Ramadan and the Eids showed the Christmas tree.
- **Email art** for every design (public/email). The Christmas pictures now show Santa too.
- **"Secret Santa" only on Christmas.** On every other kind the app says "gift exchange": the card form (including the locked-names note and the invite type editor), the Start from quick starts (the two Christmas presets, Family Christmas and Family near and far, only show while Christmas is the selected kind), the card page's gift panels, guest moves and their warnings, the budget error, the guest's address note and gift ideas, the gift reminder and gift question emails, and the email preferences page.
- **Join hints** on the card form and card page say "gift exchange" instead of "Secret Santa" for kinds other than Christmas, and leave out gift wording for kinds without a gift exchange.
- **Tours.**
  - The card-making step now starts with the party picker: "First, pick what you're celebrating, like Christmas, a birthday or a graduation. Then click the design you like best."
  - The Secret Santa step says: "You can turn on Secret Santa and set a spending limit. For other holidays, it's called a gift exchange, and it works the same way. You're included too. As soon as three people have joined, everyone can see who they're shopping for, so there's no drawing day to wait for." (Both full tours share this step.)
  - New short demo **Gifts for the guest of honor** at /tour/gifts-for-guest-of-honor, listed on /tour and /demo, with its own preview image: pick Life events, then Graduation, see Ella's name and the gift ideas switch, then Aunt Linda opens her invitation, sees Gifts for Ella and opens an idea.

## Recording the new tour lines (on your Mac)

```
cd ~/Documents/yulersvp
npm run tour:audio -- --dry-run     # lists only the 7 new lines
npm run tour:audio                 # makes only the new clips
git add -A public/tour/audio lib/tour/audio-manifest.json && git commit -m "Add tour audio for 6.22" && git push
```

The 7 lines are 1,253 characters in total (the full list is in new-tour-lines-6.22.txt, in the zip). Two old lines are no longer spoken; `npm run tour:audio:cleanup` can remove their clips if you want (it asks first). The zip has no audio files and an empty manifest in it, and the install command keeps your own recordings and manifest.

## Texts (Twilio)

- Unchanged. No new kinds of text and no wording changes.
- One thing to know: the optional gift match text you can send from Texts on the card page still reads "Your Secret Santa match is ready! ..." for every kind of party, because that wording is the registered Twilio message (lib/messaging/sms-copy.ts is unchanged). The buttons and notes around it in the Texts panel say "Secret Santa text" to match it.

## Install command (Mac Terminal)

Put `yulersvp-v6.22.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.22.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
if git rev-parse -q --verify refs/tags/v6.21 >/dev/null; then
  echo "Tag v6.21 already exists, keeping it."
else
  git tag -a v6.21 -m "YuleRSVP v6.21, before installing v6.22" && git push origin v6.21
fi
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/migrations/019_v6.22.sql" || { echo "This doesn't look like the 6.22 zip"; exit 1; }
test -f "$TMP/public/tour/sparkle-chime.mp3" || { echo "The sparkle chime is missing from the zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules --exclude .next --exclude lib/tour/audio-manifest.json --exclude public/tour/audio "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/).env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.22: 39 kinds of party, grouped party picker, gifts for the guest of honor"
git push
echo "Done. Now run migrations/019_v6.22.sql in the Supabase SQL Editor (see UPDATE-6.22.md), then npm run tour:audio for the new lines."
SH
```

## Go back to v6.21

In Mac Terminal:

```
cd ~/Documents/yulersvp
git fetch --tags
git diff --name-only --diff-filter=A v6.21 HEAD | grep -v '^migrations/' | tr '\n' '\0' | xargs -0 git rm -f --ignore-unmatch
git checkout v6.21 -- .
git commit -m "Go back to YuleRSVP v6.21"
git push
npm install
npm run build
```

The first line removes files that only v6.22 added (except migration files, which are harmless to keep). Your tour recordings stay. You don't need to undo migration 019: it only added things, and v6.21 ignores them. One thing to know: cards made with a new kind of party in 6.22 (for example a graduation card) still open in 6.21, but 6.21 doesn't know those kinds, so they show with the Christmas look until you edit them. If the backup folder is easier, copy it back instead (`~/Documents/yulersvp-backup-<date>`).
