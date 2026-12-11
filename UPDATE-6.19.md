# YuleRSVP 6.19: a warmer script, Ava Dragon HD, and a new sparkle chime

If you haven't installed 6.17, 6.17.1 or 6.18 yet, this zip contains them too.

## What you need to do

1. **No database update.** There is no new migration.
2. Install with the command at the bottom. **It already includes the new sparkle chime** (Chime 2, the music box and golden chord), so the new chime plays on the tour's closing sparkle right away.
3. Until you make the recordings, the tour speaks with the browser's own voice (the shipped manifest is empty, so nothing is missing and nothing breaks), using the new script.
4. When you're ready, make the new **Ava Dragon HD** recordings (steps below). This replaces all the old Ava Multilingual clips and removes the old files for you.

## What changed

- **The whole script was rewritten** in a warm, unhurried, plain-spoken way, the way a good storyteller would explain it: full sentences, no clipped fragments, no colons or semicolons, button names introduced in words or quoted, and no tech talk ("a small message" instead of "toast", "a friendly waiting room" instead of "lobby", "asked to receive texts" instead of "opted in", "a small box marked as a phone call" instead of "phone tile").
- **No more "he comes".** "Pick how he comes" is now "Choose how he'd like to join." Nothing in the spoken lines says "he comes", "she comes" or "how people come".
- **Pronouns follow the guest.** Every line about the guest the story follows now uses one helper (`guestPronouns` in `lib/tour/helpers.ts`), so Aunt Linda, Grandma Rose and Maya get "she / her", Uncle Joe, Chris and Sam get "he / him / his", and any other guest gets "they / them / their" with matching verbs. This fixes the old line "Aunt Linda joins... He makes three, so his person is ready."
- **Voice: Ava Dragon HD** (`en-US-Ava:DragonHDLatestNeural`) at a slightly slower pace (`rate -6%`), with "Yule R.S.V.P." spoken as "Yule" (IPA juːl) and then the letters R, S, V, P. The sentence's final period is kept when "Yule R.S.V.P." ends a sentence and dropped inside a sentence, so no period is ever lost or doubled (tested on every line). Captions still show "YuleRSVP".
- **New sparkle chime.** The thin Web Audio jingle is replaced by a recorded chime, `public/tour/sparkle-chime.mp3` (Chime 2, "Music box starlight", 3.8 s). It starts 1.4 s into the closing sparkle, so its peak lands on the logo sparkle at 1.9 s. Sound off or Music off silence it, and leaving the close (Done, Replay, Escape) stops it cleanly. If the file can't play, the old chime plays instead. It lives outside `public/tour/audio/`, so the recordings clean-up never touches it.
- **Every line is recorded again.** Recording names now include a version tag (`ava-hd-1:`), so none of the old Ava Multilingual files match. `npm run tour:audio` makes a fresh Ava Dragon HD recording of every line (even lines whose words didn't change) and removes all the old ones.
- **Lines the tour speaks: 195 distinct lines, 30,368 characters** (more than 6.18's 151 because the guest's name and pronouns change some lines for each guest).

## Making the recordings (on your Mac)

You need an Azure Speech resource and Node 22.6 or newer (`node --version`). Ava Dragon HD is offered in **eastus, westeurope and southeastasia**, so use one of those regions (`eastus` is the default). Check on Azure's pricing page that your tier includes HD voices.

1. In Terminal: `cd ~/Documents/yulersvp`
2. Optional, to hear the opening line first: `npm run tour:audio -- --sample` (it asks for your key, hidden and never saved, and the region, then saves `tour-audio-sample/<name>.mp3`). To see the list without calling Azure: `npm run tour:audio -- --dry-run`.
3. Make all the recordings: `npm run tour:audio`. It goes at a gentle pace for the free tier, about 3 seconds between requests, so all 195 lines take about 10 to 12 minutes. If it is interrupted, run it again and it carries on. At the end it removes every old recording.
4. Put them on the site (this also stages the deletion of the old files):

   ```
   git add -A public/tour/audio lib/tour/audio-manifest.json && git commit -m "Add Ava Dragon HD tour audio" && git push
   ```

You can set `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` and `AZURE_SPEECH_VOICE` as environment variables instead. Don't put the key in a file or paste it into chat.

## Texts (Twilio)

- Unchanged. `lib/messaging/sms-copy.ts` is byte-for-byte the same as 6.13.

## Install command (Mac Terminal)

Put `yulersvp-v6.19.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.19.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/scripts/tour-ssml.mjs" || { echo "This doesn't look like the 6.19 zip"; exit 1; }
test -f "$TMP/public/tour/sparkle-chime.mp3" || { echo "The new sparkle chime is missing from the zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.19: warmer tour script, Ava Dragon HD generator, new sparkle chime"
git push
echo "Done. No database update this time. The new sparkle chime is already live. Then see UPDATE-6.19.md to make the Ava Dragon HD recordings."
SH
```
