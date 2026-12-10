# YuleRSVP 6.10: no waiting for Secret Santa names, a better wish list, the gift address for the giver, and a longer guided tour

This update makes the Secret Santa feel instant and the wish list fun to fill in, shows the person buying a gift
where to send it, and extends the guided tour with a second way to invite people: one link pasted into a group chat.

## What you need to do

1. Run the database update in Supabase first:
   - In Terminal, in your app folder, run: `pbcopy < migrations/013_v6.10.sql` (this copies the file).
     (If you install the zip first, the file is in your app folder afterwards; you can also run this step after installing.)
   - In Supabase, open **SQL Editor**, click **New query**, paste, and click **Run**.
   - It is safe to run more than once. If it says "run migrations/012_v6.9.sql first", run 012 the same way, then 013 again.
   - Until you run it, the site works as before: the instant matching for late joiners and the "address added" pins stay hidden.
2. Install the update with the command at the bottom (it builds, commits and pushes; Vercel redeploys).
3. No new Vercel settings. `AMAZON_WISHLIST=off` still hides every Amazon link and gift idea.

## What the database update (013) does

Nothing is deleted and no tables are added. It changes four functions and adds two small ones:

- **Joining after names are drawn.** Someone who joins the Secret Santa after the draw (any time up to the join-by date)
  is matched on the spot. One existing pair A→B becomes A→new person→B, preferring a giver who hasn't bought their gift yet.
  That one giver gets the usual "your match changed" email. Nobody else's match changes.
- **Replying Coming after the draw**, on a party where everyone who comes is in, slots that person in the same way.
- **Leaving after the draw** is refused with "Names have already been drawn. Ask your host if you need to step out."
- **"Joining closed"** now only means the join-by date has passed (drawing names no longer closes joining).
- **Address flags for the host:** the host can see *whether* each player added a mailing address, never the address itself.
- A tiny version check (`yulersvp_v610`) so the site knows 013 ran.

## 1. No awkward waits for Secret Santa names

- **Draw names now** on the card page sends everyone their person right away (as before), and the confirm now says so:
  "Draw names now? Everyone sees their person right away. Anyone who joins by Dec 12 is matched on the spot."
- If you don't draw, names are still drawn automatically the morning after the join-by date.
- New: a guest who joins later sees **Join the Secret Santa** with "Names are already drawn. Join now and you'll see who
  you're shopping for right away." One tap and their person appears.
- Guests who join before the draw read: "You'll see who you're shopping for right here the moment Jamie draws names,
  by Sunday, December 13 at the latest. We'll email you too."
- Why not draw automatically as soon as three people join? Every later joiner would change somebody's match. Drawing once,
  then slotting in late joiners, changes at most one person's match each time.

## 2. A wish list that's fun to fill in (optional)

- The wish list now says **Your wish list (optional)**, with the party's budget always in view:
  "Secret Santa budget: up to $30".
- 51 gift ideas (15 new: treats, self-care and gadgets), each with its own picture, a typical price, "Best for", and
  **Holiday favorite** / **Fits the budget** tags. Cards lift gently on hover or tap.
- Price chips: **Up to $30** (the party's limit, picked first), **Under $15**, **Under $25**, **$25–50**, **Any price**.
- Departments: Kitchen, Treats, Cozy clothes, Home, Games & toys, Self-care, Gadgets, plus who it's for.
- **See all gift ideas** opens a full-screen gift browser (Done or Escape to close).
- **Add to my list** puts an idea on the list with its picture. **Amazon** opens an Amazon search for that idea with the site tag.
- Pictures are illustrations of the kind of gift, and prices are typical ranges; the browser says so. No made-up prices or ratings.
  No Amazon product data is fetched.

## 3. The giver sees their person's name and address

- After unwrapping, the giver sees **Ship the gift to**: the person's name and mailing address, a **Copy address** button,
  and "Only you can see this." Their wish list shows as the same picture cards, each with **See it on Amazon**.
- The address is optional and typed by the recipient themselves, under: "Only your Secret Santa will see this, so they
  can mail your gift. Your host won't. It's deleted 30 days after the party."
- Who is asked: everyone when gifts go by mail; in a mixed party, only the guests joining online.
- The host sees a small pin next to players who added an address, never the address.
- Tested: the giver sees it; other guests, the host and the public can't; another host can't even see the pins.

## 4. The guided tour (yulersvp.com/tour/send-an-invitation)

- After **Create card** you choose: **Send by email** or **Share a link in a group chat**.
- Group chat path: copy the card's invite link, paste it into the family chat on your phone, then Uncle Joe taps the preview,
  confirms his email on the real invite-link page, and lands on his own invitation.
- Both paths then show the Secret Santa: join with one tap, add a wish from the gift browser (or skip it), draw names,
  and the guest unwraps "You're shopping for Maya" with her mailing address and wish list.
- About 4 minutes. Every step is still one block in `lib/tour/tours/send-an-invitation.ts` (see TOUR.md).

## How to see each change on the live site

1. **Wish list:** open a guest's invitation on a Secret Santa party, reply Coming, join, scroll to **Your wish list**,
   try the price chips and **See all gift ideas**.
2. **Instant match:** on a test party, **Draw names now**, then open another invited guest's link, reply Coming and
   **Join the Secret Santa**. Their person appears right away.
3. **Address:** as a guest joining online on a mixed or by-mail party, add a mailing address. Draw names. Open the
   giver's invitation and unwrap: **Ship the gift to**. On the card page, the player has a pin.
4. **Tour:** yulersvp.com/tour/send-an-invitation, try both choices.

## Install command (Mac Terminal)

Put `yulersvp-v6.10.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.10.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
rsync -a --exclude .env.local --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
rm -f components/tour/device-frame.tsx
rm -f components/tour/screens/design.tsx components/tour/screens/details.tsx components/tour/screens/guests.tsx
rm -f components/tour/screens/preview.tsx components/tour/screens/responses.tsx
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/).env.local$'; then echo "STOP: .env.local is staged"; exit 1; fi
git commit -m "YuleRSVP v6.10: instant Secret Santa matches, gift browser, giver address card, group-chat tour"
git push
SH
```

This works whether or not you installed tour v2 (the zip includes all of it).
