# YuleRSVP 6.16: times for the parts of the party, the room opening before a part, a grab bag gift finder, "Drop in, no pressure", a welcome line, and a friendlier link preview

If you haven't installed 6.13, 6.14 or 6.15 yet, this zip contains them too.

## What you need to do

1. **Database update: migration 016.** Run it once, after 015. See "Database update (migration 016)" below.
2. Install with the command at the bottom.
3. No new settings and no new keys. The phone line uses the same Twilio and LiveKit keys as before.

## Database update (migration 016)

- In Terminal, in your app folder, run: `pbcopy < migrations/016_v6.16.sql` (this copies the file).
- In Supabase, open **SQL Editor**, click **New query**, paste, and click **Run**.
- It needs 015 to be run first. If it says "run migrations/015_v6.12.sql first", run 015 and then run 016 again.
- Safe to run more than once. Nothing is deleted. Existing parties keep their settings; the new columns stay empty until you use them.

What 016 adds:
- **Moment times.** Each part of the party ("moment") can have a time, stored as "about" (the default) or "at".
- **Room opening.** The room can open 30 minutes before the start (the default) or 30 minutes before a moment you pick.
- **"Drop in, no pressure".** A fourth joining choice. Existing cards that use the joining choices get it as an unused choice; no guest is moved.
- **Welcome line.** An optional line near the top of the invitation, off by default.
- **Link preview.** The shared link's preview learns whether the card offers video. It never contains the address.

## Times for the parts of the party (moments)

- On the card page, under **Parts of the party**, each moment has one small time field. Next to it is **About** (the default) or **At**.
  Times use the party's time zone, which is named in the panel.
- If a time falls outside the party, a gentle note says so. Nothing is blocked.
- **Existing cards:** open the card, click **Edit**, and add or change the times there.
- **Guests** see the moments in time order with their times on the invitation, in the picker, in the lobby and in the emails.
  A guest who picked a moment sees "Join around 7:25 PM for the gift exchange."
- There is no calendar file (.ics) in the app, so there is no calendar link.
- **In the room**, a **Schedule** shows **Now** and **Up next**. The host's **Starting now** nudge uses the existing Start-a-moment channel.

## When the room opens

- **Room opens**: "30 minutes before the start" (the default) or "30 minutes before <moment>".
- It applies to the lobby, the guest link, the phone line (the "not yet" message), the invitation and email wording, and the dashboard.
- If the moment you picked loses its time or is removed, the opening goes back to the start, and a note says so.
- The host can still open the room early.

## Grab bag gift finder

- On the invitation's grab bag section: a how-it-works line ("Ship it to yourself, wrap it, and bring it to the party."), six silly categories,
  and a search box. Each opens an Amazon search that is already limited to the card's budget, with the YuleRSVP tag.
- No products are picked for you, and no commission is mentioned to guests.
- Then **I've got my grab bag gift**: the host can see who is ready, and the reminders stop.
- The grab bag is in person only in the app.

## Who joins what: gifts per person or per group

- On the card's guest list there is a **Who joins what** bar with a one-line summary, for example "Grab bag: 4 people · Secret Santa: 4 · Drop in: 2".
- Pick a **contact group** and a **choice**, then **Apply to the group**. For example, put "Extended family" on "Drop in, no pressure" and keep "Family" in the gift exchange.
- Each guest row has its own **Can join** choice and a small gift label, so you can change one person at a time.
- When you add a contact group to a card, the group's default way to join is used. A group can default to **Drop in, no pressure**.
- **Secret Santa safety.** If guests who are in the Secret Santa would be moved out:
  - after the names are out (the draw is locked), the change is refused and nothing changes. The message says to reset the draw first;
  - if a draw exists but isn't locked, the app asks first, because moving them clears the draw.
  The database enforces the locked case too.

## Drop in, no pressure

- A new choice for a guest or a group: joins by video or phone, never sees the address, no grab bag, no Secret Santa.
- It comes with a warm default note: "We'd love to see you, even for a few minutes. Just use your link when it's time. No gift needed, no pressure."
- Cards that use your own custom invite types get the same preset in the invite type editor.

## The welcome line ("meet you where you are")

- On the card form (create or edit), tick **Add a warm welcome line at the top**. It is off until you tick it.
- Leave **Your own words** empty to use the standard wording, matched to each guest:
  - in person, with video: "Come in person if you can. Can't make it? Drop in by video or phone, even for a few minutes. We just want to see you."
  - in person only: "Come in person if you can. We just want to see you."
  - drop in: "Drop in by video or phone, even for a few minutes. No gifts, no pressure, just say hi. We just want to see you."
- "or phone" appears only when the phone line is turned on.

## Link preview

- When you paste the shared link (/i/…) in Messages, the preview now reads, for example:
  "Christmas party · Fri, Dec 25 · 1 PM. Come in person or drop in by video or phone."
- The hint is added only when the card offers video. It is the same for everyone, and the address never appears.
- The preview image gets a small line: "In person · Video · Phone" (only what the card offers).
- If the card is in person only, the old wording stays: "Tap to see your invitation and RSVP."

## The demo

- Three new steps in the main walkthrough: the host sets times for the parts (**moment-times**), Uncle Joe picks his (**moment-picks**), and the room **Schedule** (**room-schedule**).
- New refreshers:
  - **Set times for each part of the party** (`?part=moment-times`, 3 steps)
  - **Shop for a grab bag gift** (`?part=grab-bag`, 5 steps)
  - **Choose who joins what** (`?part=gift-groups`, 3 steps): the organizer puts Extended family on Drop in, no pressure and keeps Family in the gift exchange; the pasted link preview shows the hint; a drop-in guest's invitation.

## Texts (Twilio)

- Unchanged. No new text kinds. `lib/messaging/sms-copy.ts` is byte-for-byte the same as 6.13. The Twilio signature check is unchanged.

## Install command (Mac Terminal)

Put `yulersvp-v6.16.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.16.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/migrations/016_v6.16.sql" || { echo "This doesn't look like the 6.16 zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.16: moment times, room opening before a moment, grab bag finder, Drop in no pressure, welcome line, link preview hint"
git push
echo "Now run migrations/016_v6.16.sql in Supabase (after 015): pbcopy < migrations/016_v6.16.sql"
SH
```
