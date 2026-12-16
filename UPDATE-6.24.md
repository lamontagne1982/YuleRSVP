# YuleRSVP 6.24: host-made teams, co-host emails, gift tracking, a fuller Online Party tour, and polish

If you haven't installed 6.23 yet, install 6.23 first (its zip and UPDATE-6.23.md), because migration 021 needs migration 020.

## What you need to do

1. Install with the command at the bottom. It first saves your current v6.23 as the git tag `v6.23`, so you can always go back.
2. **Run one database update, migration 021** (after 020). In Terminal:

   ```
   cd ~/Documents/yulersvp && pbcopy < migrations/021_v6.24.sql
   ```

   Then open Supabase, SQL Editor, New query, paste, and click Run. It says "Success. No rows returned." If it says "run migrations/020_v6.23.sql first", run 020 and then 021 again. Migration 021 only adds things: one new table (the teams for each Online Party), new columns with defaults (co-host invitation email status, gift tracking, the invitation message format), new functions and a marker. It never deletes or renames anything, and it is safe to run twice. Until 021 is run, the site keeps working as v6.23 did: Teams, tracking, the co-host email and the formatted message stay hidden.
3. Record the 88 new tour lines (below). Your existing recordings are never deleted or overwritten.

No new environment variables and no new Supabase settings. The co-host email uses the Resend settings you already have (RESEND_API_KEY and EMAIL_FROM), and its confirm link uses the same /auth/callback page as sign-up and password reset.

## What changed

- **Teams for Online Parties, made by the host.** In the video room the host (or a co-host) taps **Teams**, then **Make teams evenly** (and can move anyone). Each team goes to its own video space, and one tap on **Bring everyone back together** returns the whole party to one room. Teams work for any activity. Guests never choose or switch teams themselves, and the old guest-chosen rooms are gone, with all their wording. Yule Know It uses the same teams, so nobody chooses again.
- **Co-host invitation email.** Adding a co-host now emails them a link ("Help host this party"). The page it opens has their email already filled in. Someone without an account adds a name and password, confirms the email with one tap and lands on that party. Someone with an account signs in and lands there. The co-host list shows whether the email went, and **Send the invitation again** resends it (at most once every 10 minutes, 5 a day). Access still comes only from the exact invited email, once it is verified, and only to that one party.
- **Gift tracking.** After buying, the giver can paste a tracking link under the gift on their own invitation (**Track the gift**, then **Save tracking**). Only the giver sees it. The person receiving the gift sees nothing about it, and the giver is never revealed. The host sees counts on the card page (how many gifts are bought and how many are on their way).
- **Bring list.** The host can ask a guest to bring an item from the card page. The guest's invitation says "Your host asked you to bring", and the invitation shows who is bringing what.
- **Formatted invitation message.** The message on the card form has Bold, Italic, Bulleted list and Add a link. The invitation page and the invitation email show the formatting. The greeting stays plain.
- **Reminder emails** look nicer: where, add to calendar, and the dial-in number when there is one. Texts are unchanged.
- **Fixes from the tour review (plan 1.1 to 1.5).** The narration and the buttons always name the same person, See it on Amazon works, the "coming in person / dropping in" counts do something visible, Back from the last step shows the right screen, and the other slips are fixed.
- **Polish (plan section 4).** Your own invitation sits below the guest list. Guest actions on a phone are never cut off (labels stay in full). The groups table stacks on a phone. The replies chip on the sign-in page no longer covers the invitation title. The delete button moved to the corner of each guest row. Filter chips are one sideways row on a phone. Dashboard cards no longer end with the design name. Gatherings say drop in (by video or phone), never virtual, including the edit page. "Gets texts" replaces "opted in". The home page says "the welcome or the gift opening". The footer says "Text message terms" and "private reply links", and its links are tall enough to tap. The Santa countdown says hours, minutes and seconds. The formatting buttons are spelled out.
- **Tours.**
  - The full Online Party tour (/tour/online-party) is now 53 steps: the envelope, the reply, the Secret Santa, Amazon (labelled an example page), checkout, tracking, the host's gift counts, adding a co-host, the co-host's email and sign-up, prep, Plan the game, the party-day email, arriving, teams, a team's own space, bringing everyone back, and the game with the same teams.
  - New short demos: **Invite guests to an Online Party** (/tour/online-invite), **Track a gift you sent** (/tour/track-a-gift) and **Add a co-host** (/tour/add-a-co-host). Updated: online-cooking-party, online-party-page, online-gift-ideas and play-a-game. Each is on /tour and /demo with its own preview image.
  - Captions stay up longer: 300 ms per word plus 1.5 seconds, at least 3.5 seconds. Pause also pauses the caption, and the tour bar (Pause, Back, Sound) stays usable while a caption card shows.
  - Back never goes to a step the run skipped (for example the party-kind question on /tour/online-party).
  - Back always lands on the step you saw just before, and stays there. Steps that normally move on by themselves (the Yule Know It game, the reply steps) now wait on Back until you press Continue the walkthrough or do the step yourself.
  - Back shows a step the way it looked the first time. The invitation comes back open, with the reply buttons, instead of as a closed envelope or an already-sent reply.
  - Screen timers (for example the game stages) are cleared when the step changes or the screen closes, so nothing from a later step fires after Back.
  - The cook-together demo shows the recipe card again (it had shown the Santa screen).
  - The party-day email in the tour says the right time the video room opens (7:00 PM for a 7:30 PM party).
  - Gatherings say "drop in by video or phone" everywhere in the tour and on the card pages, and "Online" is kept for Online Parties.
  - The spotlight appears only once its button is scrolled into view above the caption card, and it keeps the button in view while the screen finishes opening (unless you scroll yourself).
  - The Gathering tour keeps its story, with the fixes above.

## Recording the new tour lines (on your Mac)

```
cd ~/Documents/yulersvp
npm run tour:audio -- --dry-run     # lists only the 88 new lines
npm run tour:audio                 # makes only the new clips
git add -A public/tour/audio lib/tour/audio-manifest.json && git commit -m "Add tour audio for 6.24" && git push
```

The 88 lines are 12,599 characters in total (the full list is in new-tour-lines-6.24.txt, in the zip; the Azure free tier allows 500,000 a month). There are more lines than steps because /tour/full lets the visitor pick which guests to invite, so the guest the tour follows can change. 7 lines from 6.23 are no longer spoken; their recordings stay. The zip has no audio files and an empty manifest in it, and the install command keeps your own recordings and manifest.

## Texts (Twilio)

- Unchanged. No new kinds of text and no wording changes (lib/messaging/sms-copy.ts is byte-for-byte the same). Automatic reminders are email only.

## Install command (Mac Terminal)

Put `yulersvp-v6.24.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.24.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
if git rev-parse -q --verify refs/tags/v6.23 >/dev/null; then
  echo "Tag v6.23 already exists, keeping it."
else
  git tag -a v6.23 -m "YuleRSVP v6.23, before installing v6.24" && git push origin v6.23
fi
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/migrations/021_v6.24.sql" || { echo "This doesn't look like the 6.24 zip"; exit 1; }
test -f "$TMP/public/tour/sparkle-chime.mp3" || { echo "The sparkle chime is missing from the zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules --exclude .next --exclude lib/tour/audio-manifest.json --exclude public/tour/audio "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/).env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.24: host-made teams, co-host emails, gift tracking, a fuller Online Party tour"
git push
echo "Done. Now run migrations/021_v6.24.sql in the Supabase SQL Editor (see UPDATE-6.24.md), then npm run tour:audio for the new lines."
SH
```

## Go back to v6.23

In Mac Terminal:

```
cd ~/Documents/yulersvp
git fetch --tags
git diff --name-only --diff-filter=A v6.23 HEAD | grep -v '^migrations/' | tr '\n' '\0' | xargs -0 git rm -f --ignore-unmatch
git checkout v6.23 -- .
git commit -m "Go back to YuleRSVP v6.23"
git push
npm install
npm run build
```

The first line removes files that only v6.24 added (except migration files, which are harmless to keep). Your tour recordings stay. You don't need to undo migration 021: it only added a table, columns with defaults and functions, and v6.23 never uses them. Saved teams, tracking links and formatted messages stay in the database and come back if you install 6.24 again (in 6.23 a formatted message shows its marks as typed, such as **bold**). If the backup folder is easier, copy it back instead (`~/Documents/yulersvp-backup-<date>`).
