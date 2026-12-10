# YuleRSVP 6.13: every way into the party, three ways to share a recipe, faces never covered, the Easter Bunny, and a branded tour

## What you need to do

1. **No database update this time.** There is no migration 016. Easter is a new occasion in code only
   (`cards.category` is a text field with a format check, so "easter" fits), and recipe pages made from photos are
   saved through the existing PDF upload. If you haven't run 014 and 015 yet, run them first (see UPDATE-6.12.md).
2. Install with the command at the bottom (it builds, commits and pushes; Vercel redeploys).
3. Nothing new in `NEXT_PUBLIC_*` and no new settings. Phone dial-in uses the settings you already have
   (`TWILIO_VOICE_NUMBER`, `LIVEKIT_SIP_*`). Leave them out and the phone option stays hidden, as before.

## Texts (Twilio): unchanged

- Still only the **4 registered texts** plus the registered HELP reply. No new kinds. `lib/messaging/sms-copy.ts` is
  byte-for-byte the same as 6.12. The tour now shows the real party-day reminder text, and a test checks that it
  passes `isRegisteredSms()`.
- `app/invite/[token]/sms-opt-in.tsx` and `app/invite/demo/` are unchanged.

## What changed in the app

- **Recipes: three plain choices** in Share → Recipe:
  - **Show my recipe page as-is**: upload a PDF, or one or more photos/scans of the pages (reorder with ↑↓, up to
    20). Photos are combined into one PDF in your browser. Everyone sees it in a shared viewer: page flip and
    page count, zoom −/Fit/+, and scrolling. The host drives it and everyone follows (page, zoom and scroll are synced);
    guests see "Following the host".
  - **Turn a recipe link or text into steps**: as in 6.12, with new help text: "Paste the web address of any recipe
    page, like one from your favorite cooking site. Or paste the recipe text, or upload a PDF."
  - **Type it in myself**: title, ingredients, then steps you can add, reorder and delete, with an optional timer per step.
- **Recipe opens by itself** when the cooking moment starts. **Where's Santa?** now shares the same side panel,
  with a tab to switch between 🍲 Recipe and 🛷 Where's Santa?.
- **Faces are never covered.** When the side panel is open, the video tiles move over (desktop and laptop) or
  move above it (phone) instead of sitting under it. The panel is the same width everywhere: min(44vw, 34rem).
- **Trackers by occasion**: Santa is on for Christmas cards. New **Easter** occasion (painted-eggs design,
  spring colors, "basket swap") comes with an **Easter Bunny tracker** (a hopping bunny with a basket on the globe,
  "eggs delivered"). Other occasions have no tracker.
- Dial-in itself is unchanged (it already worked in 6.12): the number and 7-digit code appear on the invitation
  for online guests, in the party-morning email, and in the host's panel.

## The tour

- Opens with a 2–3 second branded card (YuleRSVP, "Invite. Gift. Gather.", with a **Skip** button) and ends with a
  sparkle wordmark and a soft chime on the music track. With "reduce motion" turned on, there's no animation.
- About 7 minutes; 32–38 steps depending on the forks (email + online 37, link + online 38, phone 35–36,
  in person 32–33). 10 refreshers (new: **Join by phone**, **Cook together** (the page-as-is viewer, host flips and
  zooms, guests follow), **Easter Bunny**).
- Every scene starts from a page you've already seen and moves there visibly (nav, page title, card).
- New fork: how Uncle Joe joins: **the email link**, **the text link** (the registered reminder), or **a landline**
  (he dials the number, hears the welcome, keys in the code, and shows up as a phone tile). These only appear for
  online parties or in-person parties with an online backup.
- The recipe scene: an example recipe site in a browser window, copy the address, paste it in YuleRSVP, get a
  tidy preview, with a short "why it's neat".

## How to see it

1. Video room → Share → Recipe: try each of the three choices. With photos, add two and reorder them.
2. In the room, open the shared page and zoom or flip it; a second browser (as a guest) follows.
3. A Christmas party's room: the Recipe / Where's Santa? tabs. Make an Easter card: the Bunny tracker.
4. Nav → **Demo**: the full tour and the new refreshers.

## Install command (Mac Terminal)

Put `yulersvp-v6.13.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.13.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/components/tour/brand.tsx" || { echo "This doesn't look like the 6.13 zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.13: join by email/text/phone in the tour, three recipe choices with a shared page viewer, faces never covered, Easter Bunny tracker, branded tour"
git push
echo "Done. No database update needed for 6.13."
SH
```
