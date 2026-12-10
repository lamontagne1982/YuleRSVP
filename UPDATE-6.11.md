# YuleRSVP 6.11: one reply-by date, instant Secret Santa at 3, shopping made easy, party day, and a tour with chapters and refreshers

## What you need to do

1. **Run the database update in Supabase, after 013.**
   - In Terminal, in your app folder, run: `pbcopy < migrations/014_v6.11.sql` (this copies the file).
   - In Supabase, open **SQL Editor**, click **New query**, paste, and click **Run**.
   - **014 needs 013.** If it says "run migrations/013_v6.10.sql first", run 013 the same way, then 014 again.
   - Safe to run more than once. Until you run it, the site works as before (the new pieces stay hidden).
2. Install with the command at the bottom (it builds, commits and pushes; Vercel redeploys).
3. No new Vercel settings and nothing new in `NEXT_PUBLIC_*`. Texts ("Remind people to shop") use the Twilio
   settings you already have; without them the reminder goes by email only.

## What the database update (014) does

Nothing is deleted. New columns, a few new functions, and updated Secret Santa functions:

- **Reply-by date** (`cards.reply_by`, filled from the old join-by date). One date closes replies and joining the gift
  exchange; it starts as the party date and can't be after it. After it, guests see "Replies closed on …"; you can still
  change replies for them. "Everyone who says yes is in" and "Draw automatically" are gone (the draw is always automatic).
- **You're in your own gift exchange.** Each card gets a "you" contact and your own invitation, accepted and joined.
- **Instant reveal at 3.** As soon as 3 people are in (you included), names are drawn and everyone sees their person.
  Someone joining later slots in, changing only a giver who hasn't looked yet, or else one who hasn't bought; nobody who
  bought is touched. If nobody can be changed, they wait (and 3 waiting people get their own little circle).
- **Address in parts** (name, street, apt, city, state, ZIP, confirmed date). Prefilled only from an earlier party with
  **the same host**, for the guest to confirm. Hosts still never see addresses.
- **Shopping:** "I bought the gift" (`gift_mark_bought`, can be undone, locks the match), last year's wish list
  (same host, same person) for the giver, and wish prices.
- **Host check-in:** `gift_status_for_host` ("7 days to go. 4 of 9 still need to buy a gift.", who's still shopping, when the
  last reminder went). Text reminders (kind `shop`): only guests who opted in to texts, at most 3 texts each, one per 20 hours.
- **Party day and guest accounts:** `get_invite_v611` (reply-by, closed, host, party today) and `my_invitations`
  (a signed-in guest's invitations, matched on a **verified** email only; never hosts' data).
- Version check `yulersvp_v611`.

**Tested** (PGlite, `smoke/pgtest/t611.mjs`): 51/51, including a two-host privacy sweep (35 tables, 88 functions, 264 calls,
nothing changed for the other host) and the guest-account sweep (unverified email and signed-out visitors see nothing).
Migrations 001–014 run twice cleanly; 014 without 013 stops with the message above.

## What changed in the app

1. **Card form:** "What kind of party?" with plain choices: **In person, with a video call for family far away** or
   **Online only** (and "No video call? In person only"). **Reply by** date. Secret Santa says "You're in too. As soon as
   3 people are in, everyone sees their person."
2. **Guest reply:** "I'll be there in person" / "I'll join online" / "Can't make it". Online guests at an in-person party
   pick the moments you set ("Gift exchange, 7:00 PM", "Times may shift a little."). Online-only parties have one start time.
3. **Gift exchange for guests:** "You're not in the gift exchange. You can join any time before <date>." → "You're in! We'll
   show you your person as soon as 2 more people join" (or right away). Address: prefilled, **Yes, this is right** →
   **Address confirmed ✓ · date**, **Change my address** is one tap. Wish list: **Saved ✓** on each idea, "3 ideas saved.
   Your Secret Santa can see them.", a gentle nudge toward 3.
4. **Shopping:** under the reveal: the budget always shown, **Within the budget** (on), **Under $25 / $25–50 / $50+**,
   **This year / Last year**, store links with the site's tag (yulersvp-20) and **Shop anything**, the address in parts with
   a **Copy** per line and **Copy all** ("Copy these into the store's checkout so it arrives at the right door."), then
   **I bought the gift** → **Shopping done ✓** (Undo). Same for the grab bag. The disclosure line is unchanged; nothing
   suggests hosts earn anything.
5. **Host card page:** "Your own invitation" section; the check-in line and **Remind people to shop** (email, plus texts
   where guests opted in, once a day, last sent shown).
6. **Party day:** a festive "It's party day!" panel (lights, light snow; still for reduced motion), a countdown to the next
   moment in the card's time zone, "Grandma Rose and 4 others are in (1 by phone)", a glowing **Join**. Same for you on the
   card page, with per-moment headcounts. Warm lobby (who's in), "Uncle Joe just arrived" / "… just joined by phone"
   notes, **🎉 Start a moment** for the host with a small celebration for everyone. You can join by phone too (the same
   number and code).
7. **Cooking together:** recipes from pasted text or a **PDF** (read in the browser), **Print recipe**, **Make text
   bigger**, the current step highlighted large, **👍 Ready / ✋ Need a minute** with counts for the host.
8. **Optional guest accounts:** a quiet "Keep all your invitations in one place" link after replying; signing up or
   **Sign in** with the same (verified) email shows **Your invitations** (today's party on top). Invitation links work as before.
9. **Guided tour:** one main story with 6 chapters and 2 labelled forks, 8 one-minute refreshers with their own
   addresses, scene-setters everywhere, a sample store checkout, party day, and background music (Web Audio, 3 tracks +
   off). Small **▸ Show me how** links in the app open the right refresher. Details in TOUR.md.

## Decisions worth knowing

- Draw at 3 counting you, because a 2-person circle is just a swap. Late joiners only change someone who hasn't looked.
- Address prefill only from the same host's earlier party, so no host ever learns an address from another host.
- Guest accounts match invitations live by verified email; nothing is linked or stored.
- Party format maps onto the existing in-person / video room switches, so older cards keep working unchanged.

## How to see it

1. New card → pick **In person, with a video call…**, set **Reply by**, turn on Secret Santa, add 2 guests.
2. Open your card → **Your own invitation**. Open two guests' links, reply and **Join**: at 3, everyone sees their person.
3. As a guest: confirm the address, save 3 wishes, unwrap, try the chips, **Copy all**, **I bought the gift**.
4. Card page: the check-in line and **Remind people to shop**.
5. Tour: yulersvp.com/tour → **Watch the whole thing** or any "Just show me how to…".

## Install command (Mac Terminal)

Put `yulersvp-v6.11.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.11.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/migrations/014_v6.11.sql" || { echo "Migration 014 missing from the zip"; exit 1; }
rsync -a --exclude .env.local --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/).env.local$'; then echo "STOP: .env.local is staged"; exit 1; fi
git commit -m "YuleRSVP v6.11: reply-by date, instant Secret Santa at 3, shopping view, party day, tour chapters and refreshers"
git push
echo "Now run migrations/014_v6.11.sql in Supabase (after 013): pbcopy < migrations/014_v6.11.sql"
SH
```

Then run 014 in Supabase (step 1), after 013.
