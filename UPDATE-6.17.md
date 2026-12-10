# YuleRSVP 6.17: public demos anyone can open, a gallery, rich link previews for every demo, "just a walkthrough" wording, form hints, and a guest-list filter, and a gift-groups fix

If you haven't installed 6.13, 6.14, 6.15 or 6.16 yet, this zip contains them too.

## What you need to do

1. **No database update.** There is no migration 017. (If you skipped 6.16, run `migrations/016_v6.16.sql` after 015 as the 6.16 note says.)
2. Install with the command at the bottom.
3. No new settings and no new keys. For the link previews to show your real domain, keep `NEXT_PUBLIC_SITE_URL` set (it already is, for emails). If it isn't set, the previews use https://www.yulersvp.com.

## Public demos

- **Anyone can open the interactive demos, signed in or not.** Nothing is saved, sent or read from your account.
- **The gallery:** `/tour`. A card for the whole walkthrough and for each of the 14 short refreshers, with a picture, a warm title, one line and the length.
- **Each demo has its own link** that starts it straight away, with the branded open and the sparkle close:
  - Whole walkthrough: `/tour/full`
  - Refreshers: `/tour/create-card`, `/tour/guest-groups`, `/tour/invite`, `/tour/moment-times`, `/tour/gift-groups`, `/tour/gift-exchange`, `/tour/shop`, `/tour/grab-bag`, `/tour/check-in`, `/tour/video-party`, `/tour/join-by-phone`, `/tour/cook-together`, `/tour/online-cooking-party`, `/tour/easter-bunny`
  - The old `/tour/send-an-invitation` still opens the whole walkthrough, and `/tour/send-an-invitation?part=invite` forwards to `/tour/invite`.
- **Links to it:** the landing page's second button is now **Take a little tour**, and the signed-out header has the same link. Signed-in people still use **Demo** in the menu (unchanged).
- **Share this:** a small button on each demo's title page and ending. It copies the link; on a phone it opens the share sheet.
- **At the end** a signed-out visitor sees **Make your free card** next to **Replay the tour**. Signed-in people keep Replay / Done.

## Link previews

Paste any demo link in Messages, WhatsApp or a social post and it shows its own title, one line and a picture, for example:

- "Join the party by phone · YuleRSVP": "A 1-minute walkthrough: Grandma calls in from her landline and she's right there with everyone."

The pictures use the YuleRSVP look plus a scene for that demo (a flip phone, a plunger with a bow, the Santa globe, and so on). `/tour` has one too.

## "Just a walkthrough"

- Every demo opens with: "Take a little walk through a YuleRSVP party. Tap along. Nothing here is real, and nothing gets sent."
- A quiet line stays in the top bar: "Just a walkthrough · tap anything". It sits above the page, so it never covers a face or the captions.
- Sign-in-like screens (sign in, confirm phone or email, new card, texts, a guest's reply, a new group, the recipe loader) say: "This is just the walkthrough, so type anything (or nothing) and tap <the button>." They accept anything.

## Who's coming: filter your guest list

On a card's page, above the guest list, there are now chips with live counts:

**In person 8 · By video or phone 3 · Can't make it 2 · Haven't answered 4 · Everyone**

- Tap one to see just those guests. "Showing 3 of 17 guests." appears under the chips, and **Everyone** puts the whole list back.
- The choice is in the address (`/cards/<id>?show=in_person`, `virtual`, `declined`, `pending`), so a reload or a bookmark keeps it. Anything else in `?show=` just shows everyone.
- It uses the replies already stored (the reply and how they're coming), so **there is no database change**. An older reply with no "how" counts as in person, as it already did in the list. A "Maybe" chip appears only if an older reply used it.
- It only ever filters the guests on that one card, which you must own to open. Nothing is sent or changed by the chips.
- The chips wrap to two lines on a phone and sit on one line on a laptop or desktop. They show once a card has two or more guests.

## Fix

- In the **Choose who joins what** refresher, the caption box no longer covers the Family rows: after you apply, the guest list moves up so all six guests show on desktop, laptop and phone.

## Texts (Twilio)

- Unchanged. `lib/messaging/sms-copy.ts` is byte-for-byte the same as 6.13.

## Install command (Mac Terminal)

Put `yulersvp-v6.17.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.17.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/lib/tour/public-demos.ts" || { echo "This doesn't look like the 6.17 zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.17: public demo gallery and links, link previews per demo, walkthrough wording, form hints, guest-list filter, gift-groups fix"
git push
echo "Done. No database update this time."
SH
```
