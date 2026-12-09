# YuleRSVP 6.8: Amazon gift ideas, a working Text button, and fixes

This update adds Amazon gift ideas to the gift exchange, fixes the Text button on the guest list,
keeps online-only guests out of the in-person grab bag, and fixes two sign-up problems.

## What you need to do

1. Install the update with the command at the bottom (it builds, commits and pushes; Vercel redeploys).
2. In Supabase, open **SQL Editor**, paste all of `migrations/011_v6.8.sql`, and press **Run**.
   - It is safe to run more than once. If it says "run migrations/010_v6.7.sql first", run 010 and then 011 again.
   - Until you run it, the site looks and works exactly as 6.7 did (the new Amazon parts stay hidden).
3. Optional: add your Amazon tracking ID in **Account settings > Amazon gift links** (steps below).

No new settings are required in Vercel. The optional ones are listed further down.

## 1. Amazon gift ideas

**For you (the host)**

- On a party with a grab bag or Secret Santa, there is a new section **Gift ideas on Amazon**, right under the gift exchange.
- Paste a link to any Amazon product (on Amazon: tap Share, then Copy link). The name fills in from the link
  when it can; you can change it. The price is optional and is shown to guests as "About $25 when added. Amazon
  shows today's price", because we never read prices from Amazon.
- Pick a kind of gift if you like: Kitchen, Cozy clothes, Home, Toys & games, or Something else. Any product works.
- Up to 12 ideas per party. Remove any with **Remove**.
- "Need ideas? Browse holiday gifts on Amazon" opens Amazon in those holiday departments. Only you see the
  rates there (about 4.5% kitchen, 4% clothes, 3% home and toys). Guests never see percentages.

**For guests**

- Grab bag guests see **Gift ideas from Daniel** on their invitation: small product cards with **View on Amazon**.
- Secret Santa guests also get **Add to my list** on each card, which puts that gift on their wish list.
- Guests can paste an Amazon link straight into their own wish list ("Something else, or paste an Amazon link").
  It becomes a neat product card, with an optional "Price you saw" field.
- After names are drawn, the person shopping sees their match's Amazon wishes as product cards with View on Amazon.
- When a tracking ID is on the links, one short line shows near them:
  "As an Amazon Associate, Daniel earns from qualifying purchases. Your price is the same."
  No line shows when there is no tracking ID (there is nothing to disclose).
- Product photos: by default each card shows a gift-box picture, never a broken image. See AMAZON_PRODUCT_IMAGES below.
- Amazon links are never put in emails or text messages. The Terms and Privacy pages have a short "Amazon gift links" section.

**Getting your Amazon tracking ID (Amazon Associates)**

1. Sign up free at https://affiliate-program.amazon.com/ with your Amazon account.
2. When it asks for your websites, add `https://www.yulersvp.com`.
3. Copy your tracking ID. It looks like `yourname-20`.
4. On YuleRSVP, go to **Account settings > Amazon gift links**, paste it, and press **Save**.
   (Pasting a whole Amazon link that contains `tag=yourname-20` works too.)
5. Amazon reviews new Associates accounts after the first few qualifying sales (within 180 days), so commissions may take a while to show up.

Every host can add their own ID. Each party's links use its host's ID.

## 2. The Text button

What was broken:

- The **Text** button in each guest's row used a link format that only iPhones understand. On Android phones
  the message text ended up in the phone number box, and on Windows computers it did nothing at all.
- When a text from YuleRSVP failed, you only saw a general error with no reason.
- Sending texts to many guests at once ran one by one in your browser and stopped if you left the page.

What changed:

- For guests marked **Opted in** to YuleRSVP texts, **Text** now sends the approved invitation text from YuleRSVP
  (through Twilio's Messaging Service when it is set), after you confirm. You see "Sending…", then
  "Invitation text sent to •••1234." or a plain reason it didn't go, like "This number replied STOP to YuleRSVP texts…",
  "That number can't get texts…", or "Carriers blocked the text because the site's texting registration isn't approved yet…".
- For everyone else, **Text** opens Messages on your iPhone, iPad, Mac or Android phone with the note filled in.
  On a Windows computer it copies the message and tells you to send it from your phone.
- Bulk sending in the **Texts** section now happens on the server, and the last error shows its reason.
- Texts still only go to guests who opted in. The approved wording of all four texts and the opt-in checkbox did not change.
- Twilio settings with stray spaces or quotes around them (a common copy-paste slip in Vercel) are now cleaned up.

## 3. Online-only guests and the grab bag

- Guests marked **Online only** (and custom invite types without in person) are no longer put in the in-person grab bag.
  They can still join Secret Santa (gifts are shipped).
- The names now read **In person**, **Online only**, and **In person, online as backup**.
- In Invite types, the grab bag switch is turned off for online-only types with a short note why.

## 4. Sign up and sign in (yulersvp.com/login)

- The username suggested from your name was never checked, so a taken username only failed after pressing
  Create account. It is now checked right away, like a typed one.
- When Supabase turned down a password because it appeared in a data leak, or because it needed more kinds of
  characters, the message wrongly said "at least 8 characters". It now says the real reason.
- No other sign-in problem could be confirmed from the code or the live page. If something still goes wrong,
  tell us exactly what you typed (not your password) and what message you saw.

## 5. Invitations and RSVPs

We reviewed email and text invitations and RSVP changes and found nothing broken beyond the Text button above.

## Optional settings (Vercel > Settings > Environment Variables)

| Setting | What it does |
| --- | --- |
| `AMAZON_WISHLIST=off` | Hides all Amazon gift ideas. Leave it unset to keep them on. |
| `AMAZON_TAG_FALLBACK=site` | Hosts without their own ID use the site's `AMAZON_ASSOCIATE_TAG` (the note then says YuleRSVP earns). Leave unset so only hosts' own IDs are used. |
| `AMAZON_ASSOCIATE_TAG` | The site's own tracking ID (from 6.7). Only used for Amazon gift ideas when `AMAZON_TAG_FALLBACK=site`. |
| `AMAZON_PRODUCT_IMAGES=true` | Shows Amazon product photos instead of gift-box pictures. Amazon's rules limit using their images outside their own tools, so only turn this on if your Associates account allows it. |
| `TWILIO_MESSAGING_SERVICE_SID` | Already used since 6.3. When set, texts go through your A2P 10DLC Messaging Service. Make sure it is set in Vercel. |

Redeploy after changing any of these.

## How to see each change on the live site

1. **Amazon, host side:** open a party that has a grab bag or Secret Santa. Scroll to **Gift ideas on Amazon**, paste a product link, press **Add gift idea**.
2. **Your tracking ID:** **Account settings > Amazon gift links**. The party section then says your ID is on the links.
3. **Amazon, guest side:** on the party page, open a guest's invitation link (Copy, then open it in a private window). You'll see **Gift ideas from [your name]**.
4. **Guest wish list:** on a Secret Santa invitation, paste an Amazon link in the wish list box.
5. **Text button:** on your phone, tap **Text** on a guest's row. For an opted-in guest it asks before sending from YuleRSVP.
6. **Online only:** in **Invite types**, the grab bag switch is off for Online only.
7. **Sign up:** on yulersvp.com/login, choose Create account, type a first and last name, and the suggested username shows "Available" or "taken" right away.

## Install command (Mac Terminal)

Put `yulersvp-v6.8.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.8.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
rsync -a --exclude .env.local --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env\.local$'; then echo "STOP: .env.local is staged"; exit 1; fi
git commit -m "YuleRSVP v6.8: Amazon gift ideas, text button fixes, invite types"
git push
SH
```

Then run `migrations/011_v6.8.sql` in the Supabase SQL Editor (step 2 above).
