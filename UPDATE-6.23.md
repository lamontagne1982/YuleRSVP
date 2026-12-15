# YuleRSVP 6.23: Yule Know It, a party game for Online Parties

If you haven't installed 6.22 yet, install 6.22 first (its zip and UPDATE-6.22.md), because migration 020 needs migration 019.

## What you need to do

1. Install with the command at the bottom. It first saves your current v6.22 as the git tag `v6.22`, so you can always go back.
2. **Run one database update, migration 020** (after 019). In Terminal:

   ```
   cd ~/Documents/yulersvp && pbcopy < migrations/020_v6.23.sql
   ```

   Then open Supabase, SQL Editor, New query, paste, and click Run. It says "Success. No rows returned." If it says "run migrations/019_v6.22.sql first", run 019 and then 020 again. Migration 020 only adds things: five new tables (the games, their players, their answers, the questions with their right answers in the private schema, and each card's game plan), the game functions, and a marker. It never deletes or renames anything, and it is safe to run twice. Until 020 is run, the site keeps working as before. The Start a game sheet says "Yule Know It needs the site's latest database update (migration 020). The rest of the party room works as usual.", and Plan the game stays hidden.
3. Record the 8 new tour lines (below). Your existing recordings are never deleted or overwritten.

No new environment variables. The game uses the Supabase and LiveKit settings you already have.

## What changed

- **Yule Know It**, a trivia game built into the Online Party video room.
  - The host taps **Start a game** in the room's controls. A sheet opens with one gold button, **Start the game for everyone**, and a summary such as "10 Christmas questions · about 8 minutes · everyone plays for themselves".
  - **Change the questions or make teams** opens the choices: which questions, 5, 10 or 15 questions, Easy (great with kids), Family mix or Tricky, 20 seconds, 30 seconds or No rush, and Everyone for themselves or Teams (Make teams splits everyone evenly, and you can move people).
  - Everyone stays on video in a strip at the top while the question card fills the middle. Answers lock in, and you can change yours until the ribbon runs out. The right answer glows gold, everyone who got it gets a little ribbon on their video, and the strip lines up by score between questions. The last question counts double. The winner fills the screen with confetti, and Back to the party returns everyone to the room.
  - Host controls: Pause the game, Skip this question, Show the answer now (No rush), Answer for a phone guest, End the game.
  - **321 original questions in 8 sets**: Christmas 40, Hanukkah 40, Kwanzaa 40, Diwali 40, Lunar New Year 40, Fourth of July 40, Holidays around the world 41, General knowledge 40. Each was written from scratch and checked against its source page, and the source is kept with the question.
  - The questions match the kind of party. Christmas cards start with Christmas questions and use Christmas team names, and so on.
  - **Celebration of Life** uses the gentle Memories mode (the host's own "Do you remember…" questions, no points and no confetti).
  - **Phone guests** can play with their keypad (press 1 to 4), through the same voice connection they already use. The host can name a phone guest and answer for one.
- **The Yule Know It logo** (new file components/game/game-logo.tsx) appears in exactly 4 places: the heading of the Start a game sheet, the card that opens each game ("The game is starting."), the winner screen and the Play a game preview image. Question cards have no logo, and the Memories finale (no winner) has none either. Under the name sits "a game by YuleRSVP" with the real YuleRSVP mark. All three logo options from the mock (a, b and c) are built in. Option a is on now. To switch, change one line in components/game/game-logo.tsx: `export const GAME_LOGO_VARIANT: GameLogoVariant = "a";` to "b" or "c", then run npm run build.
- **Plan the game** on the card page (Online Parties only, in the prep section): pick the questions and how hard, add your own questions (with three suggested wrong answers and a preview of the real card), and choose to play yours first or mix them in.
- **Secret by design**: the right answer stays on the server until time runs out. Nobody, the host included, can see it earlier.
- **Online Parties only.** A Gathering's drop-in video call has no Start a game button, and Plan the game appears only in Online Party prep.
- **Tours.**
  - New short demo **Play a game at your party** at /tour/play-a-game, listed on /tour and /demo with the Online Party demos, with its own preview image.
  - The full Online Party tour has one short new step after the cooking moment: back on Jamie's screen, Start a game, and the first question appears. It reuses the demo's first line, so it needs no extra recording.
  - The Gathering tour is unchanged.

## Recording the new tour lines (on your Mac)

```
cd ~/Documents/yulersvp
npm run tour:audio -- --dry-run     # lists only the 8 new lines
npm run tour:audio                 # makes only the new clips
git add -A public/tour/audio lib/tour/audio-manifest.json && git commit -m "Add tour audio for 6.23" && git push
```

The 8 lines are 751 characters in total (the full list is in new-tour-lines-6.23.txt, in the zip). No old line was removed or changed. The zip has no audio files and an empty manifest in it, and the install command keeps your own recordings and manifest.

## Texts (Twilio)

- Unchanged. No new kinds of text and no wording changes (lib/messaging/sms-copy.ts is byte-for-byte the same).
- Keypad answers use the existing phone-in connection. They need one live test call before you rely on them (see "Not tested here" in the report).

## Install command (Mac Terminal)

Put `yulersvp-v6.23.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.23.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
if git rev-parse -q --verify refs/tags/v6.22 >/dev/null; then
  echo "Tag v6.22 already exists, keeping it."
else
  git tag -a v6.22 -m "YuleRSVP v6.22, before installing v6.23" && git push origin v6.22
fi
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/migrations/020_v6.23.sql" || { echo "This doesn't look like the 6.23 zip"; exit 1; }
test -f "$TMP/public/tour/sparkle-chime.mp3" || { echo "The sparkle chime is missing from the zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules --exclude .next --exclude lib/tour/audio-manifest.json --exclude public/tour/audio "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/).env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.23: Yule Know It, a party game for Online Parties"
git push
echo "Done. Now run migrations/020_v6.23.sql in the Supabase SQL Editor (see UPDATE-6.23.md), then npm run tour:audio for the new lines."
SH
```

## Go back to v6.22

In Mac Terminal:

```
cd ~/Documents/yulersvp
git fetch --tags
git diff --name-only --diff-filter=A v6.22 HEAD | grep -v '^migrations/' | tr '\n' '\0' | xargs -0 git rm -f --ignore-unmatch
git checkout v6.22 -- .
git commit -m "Go back to YuleRSVP v6.22"
git push
npm install
npm run build
```

The first line removes files that only v6.23 added (except migration files, which are harmless to keep). Your tour recordings stay. You don't need to undo migration 020: it only added tables and functions, and v6.22 never uses them. Saved game plans stay in the database and come back if you install 6.23 again. If the backup folder is easier, copy it back instead (`~/Documents/yulersvp-backup-<date>`).
