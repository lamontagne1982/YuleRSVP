# YuleRSVP 6.18: one natural recorded voice for the tour narration

If you haven't installed 6.17 or 6.17.1 yet, this zip contains them too.

## What you need to do

1. **No database update.** There is no new migration.
2. Install with the command at the bottom.
3. Until you make the recordings, the tour sounds exactly as it does now (the browser's own voice). Nothing breaks, and there are no missing files.
4. When you're ready, make the recordings with the steps under "Making the recordings" below.

## What changed

- **Recorded narration.** The tour can speak with pre-recorded MP3s made with Microsoft Azure AI Speech, voice **en-US-AvaMultilingualNeural** (Ava Multilingual). Every visitor on every browser and device then hears the same natural voice.
- **Where things live.**
  - `scripts/generate-tour-audio.mjs` makes the recordings. `npm run tour:audio` runs it.
  - `scripts/tour-lines.mjs` reads the tour code itself and lists every line the tour speaks, on every path and refresher. It can never drift from the tour, because it uses the same narration text the player speaks (with "Yule R.S.V.P." as spoken; captions still show "YuleRSVP").
  - `lib/tour/audio-manifest.json` lists which lines have a recording. It ships as `{}`.
  - `public/tour/audio/<name>.mp3` holds the recordings, named by a short fingerprint of the line's text.
- **Fallback.** If a line has no recording, or its MP3 can't load or play, the browser's own voice says that line instead. Muting, the music dipping under the voice, waiting for the voice before moving on, and the sparkle close all work as before: a recorded line ends when the recording ends.
- **Lines that depend on what the visitor picks.** Some lines name the guest the story follows. If a visitor unticks guests so the story follows someone other than Uncle Joe, those lines are worded for that person. Those versions are recorded too, so there are **151 distinct spoken lines (18,799 characters)**, not just the roughly 49 steps. If a line is ever spoken that has no recording (for example after a tour edit, before you re-run the generator), the browser voice says it.

## Making the recordings (on your Mac)

You need an Azure Speech resource (the free F0 tier is enough) and Node 22.6 or newer (`node --version`).

1. In Terminal, go to the app folder:

   ```
   cd ~/Documents/yulersvp
   ```

2. Optional, to hear one line first:

   ```
   npm run tour:audio -- --sample
   ```

   It asks for your Azure Speech key. The key is typed hidden and is never saved. It then asks for the region (press Enter for `eastus`). It makes only the opening line and saves it as `tour-audio-sample/<name>.mp3`. Open that file and listen.

   To see the list without calling Azure: `npm run tour:audio -- --dry-run`.

3. Make all the recordings:

   ```
   npm run tour:audio
   ```

   It goes at a gentle pace for the free tier (about 3 seconds between requests), so all 151 lines take about 8 minutes. It shows progress like `[12/151] Generating...`. If it is interrupted, run it again: lines already recorded are skipped. If you later change a line in the tour, run it again and only the new line is made; recordings no longer used are removed.

4. Put the recordings on the site:

   ```
   git add public/tour/audio lib/tour/audio-manifest.json && git commit -m "Add Ava Multilingual tour audio" && git push
   ```

You can also set `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` and `AZURE_SPEECH_VOICE` as environment variables instead of being asked. Don't put the key in a file in the project or paste it into chat.

## Texts (Twilio)

- Unchanged. `lib/messaging/sms-copy.ts` is byte-for-byte the same as 6.13.

## Install command (Mac Terminal)

Put `yulersvp-v6.18.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.18.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/scripts/generate-tour-audio.mjs" || { echo "This doesn't look like the 6.18 zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.18: recorded tour narration (Azure Ava Multilingual), generator script"
git push
echo "Done. No database update this time. Then see UPDATE-6.18.md to make the recordings."
SH
```
