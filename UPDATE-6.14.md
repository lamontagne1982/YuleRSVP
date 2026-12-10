# YuleRSVP 6.14: phone dial-in lets callers in when the host opened the room early, says the date, and speaks with a warmer, clearer voice

If you haven't installed 6.13 yet, this zip contains it too (all of 6.13 plus these changes).

## What you need to do

1. **No database update.** There is no migration 016. If you haven't run 014 and 015 yet, run them (see UPDATE-6.12.md).
2. Install with the command at the bottom.
3. No new settings. The phone line uses the same Twilio and LiveKit keys as before.

## What changed

- **Early opening.** Before, the phone line only used the clock: before the opening time (30 minutes before the
  party) it said "The party room opens at 1:39 PM" and hung up, even if you had opened the room early.
  Now, before the opening time, it asks LiveKit whether anyone is already in the party's video room (for example you,
  the host). If someone is, the caller is connected. If LiveKit doesn't answer within 2 seconds or returns an error,
  it falls back to the clock rule. A locked room and an ended party still turn callers away.
  **You have to be in the room itself** (past the lobby, with your camera/mic preview joined), not just on the lobby page.
- **The "not yet" message now gives the day and date:**
  "This party starts Tuesday, December 15 at 2:09 PM Eastern time. The phone line opens at 1:39 PM. Please call back then."
  The time zone is a plain name ("Eastern time", "Pacific time"), never "New York time".
- **A clearer, warmer voice:** Amazon Polly's neural Joanna (`Polly.Joanna-Neural`) instead of the standard Joanna,
  spoken slightly slower, and "Yule R.S.V.P." is said as "Yule", then the letters R, S, V, P.
- **Web guests are unchanged:** on the web, guests still wait for the scheduled opening time even if the host is in the
  room early (both the lobby button and the guest token check). So for now the phone line is more generous than the web
  when you open early.

## Texts (Twilio)

- Unchanged. Still only the 4 registered texts plus HELP. `lib/messaging/sms-copy.ts` is byte-for-byte the same.
- The Twilio signature check on the voice webhook is unchanged.

## Install command (Mac Terminal)

Put `yulersvp-v6.14.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.14.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/lib/dialin-prompts.ts" || { echo "This doesn't look like the 6.14 zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.14: phone dial-in follows an early room opening, dated not-yet message, neural voice"
git push
echo "Done. No database update needed for 6.14."
SH
```
