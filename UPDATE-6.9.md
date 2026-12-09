# YuleRSVP 6.9: one Amazon tag, gift ideas, gift status and reminders, set-by-host replies, drop-in moments, phone dial-in

This update makes the site easier for hosts and guests: one Amazon tag for the whole site, a short
list of curated gift ideas, "I've got the gift" with one friendly reminder, marking a guest's reply
yourself, drop-in moments for people who can't stay, a cleaner guest list, a fix for settings
being lost when you edit a card, and a phone dial-in that stays off until you set it up.

## What you need to do

1. Install the update with the command at the bottom (it builds, commits and pushes; Vercel redeploys).
2. Run the database update in Supabase:
   - In Terminal, in your app folder, run: `pbcopy < migrations/012_v6.9.sql` (this copies the file).
   - In Supabase, open **SQL Editor**, click **New query**, paste, and click **Run**.
   - It is safe to run more than once. If it says "run migrations/011_v6.8.sql first", run 011 the same way, then 012 again.
   - Until you run it, the site works as before and the new parts (gift status, reminders, Mark reply,
     drop-in moments, dial-in code) stay hidden.
3. In Vercel > Settings > Environment Variables:
   - Set `AMAZON_ASSOCIATE_TAG` to `yulersvp-20` (this is also the default if it is missing).
   - Delete `AMAZON_TAG_FALLBACK` if you have it. It is no longer used.
   - Then redeploy (Deployments > the newest one > ... > Redeploy).
4. Optional, later: phone dial-in (section 8). Nothing about phones shows anywhere until it is fully set up.

## What the database update (012) does

Nothing is deleted. It adds:

- A "set by host" mark on replies, plus the function behind **Mark reply**. The mark clears when the guest answers themselves.
- Drop-in moments (the host's list, with optional times) and each guest's picks (up to two).
- "I've got my grab bag gift" for grab-bag players (Secret Santa already had "I've got the gift").
- The time of the last friendly reminder, so it can only go once a day.
- A 7-digit phone code for each party (only used if you turn dial-in on).
- A fix to the Secret Santa draw for parties without a join-by date: names are drawn only among people who are
  actually playing (joined, invited to the exchange, replied Coming or Maybe or added by you), never someone who said no.
- The old per-host Amazon tracking ID column is left in place, unused (no destructive changes).

## 1. One Amazon tag for the whole site

- Every Amazon link on YuleRSVP now carries the site's own tag (`AMAZON_ASSOCIATE_TAG`, default `yulersvp-20`):
  your gift picks, the curated ideas, guests' wish lists, and Amazon links guests paste (their tag is replaced).
  Short links (amzn.to) are only followed with a quick header check to find the product; Amazon pages are never read.
- The **Amazon gift links** section in Account settings is gone, and so is the per-host tracking ID.
- `AMAZON_WISHLIST=off` still hides every Amazon link and idea on the site.
- On the card page, **Need ideas? Browse holiday gifts on Amazon** always shows (no rates).

## 2. A cleaner guest list (card page)

- Each guest is one tidy row: name and contact, reply and when, then the buttons on their own line
  (Send invite or Resend, Copy, Open, Text, Mark reply, and the bin). No more buttons on top of each other,
  on an iPhone or a computer.

## 3. Settings no longer lost when editing a card

- What was broken: when saving an edited card hit a problem (for example an end time before the start time),
  the page quietly reset some switches, so Secret Santa, the budget or the way people join could be lost on the next save.
- Fixed: the form keeps everything you typed after any error. Tested: error, fix, save, edit again, and Secret Santa,
  the $40 limit, in person and the video room were all still set.

## 4. The Amazon disclosure

- One line near Amazon links: "As an Amazon Associate, YuleRSVP earns from qualifying purchases. Your price is the same."
- **Terms** and **Privacy** now say the site uses its own Amazon tag, and hosts and guests don't earn from it.
- No percentages appear anywhere on the site.

## 5. Gift ideas, "I've got the gift" and the friendly reminder

**Gift ideas (guests)**

- On Secret Santa and grab bag invitations there is a short list of gift ideas: Kitchen, Cozy clothes, Home, and Toys & games.
- Filters along the top: price (the party's limit first, then Under $15, $15–25, $25–50) and who it's for
  (anyone, family, coworker, kid, teen). Each card shows a typical price range, "Best for", and a "Holiday favorite" tag on season staples.
- **See it on Amazon** opens an Amazon search for that idea. **Add to my list** puts it on the guest's Secret Santa wish list.
- These are editorial ideas with typical price ranges. We never show made-up prices, ratings or review counts.

**I've got the gift (guests)**

- After names are drawn, the person shopping taps **I've got the gift**. Grab-bag players tap **I've got my grab bag gift**.

**Who has their gift (you)**

- On the card page, **Who has their gift** lists each player with **Has it** or **Not yet**. It never shows who is buying for whom.
- **Send a friendly reminder** emails only the people marked Not yet. Email only, never a text. Once a day at most,
  and it shows when the last one went ("Last reminder sent Dec 9, 2:38 PM").

## 6. Guests: less to do

- Nothing on the invitation asks guests to sign up or make an account.
- **Mark reply** (in each guest's row): if someone told you in person or on the phone, pick their answer
  (Coming in person, Joining online, Maybe, Can't come, No reply yet). The row shows a quiet "· set by you".
  They can still change it on their invitation, and then the mark goes away.

## 7. Drop-in moments

- On the card page, **Moments people can drop in for**: The toast, Gift opening, Time with the kids, Just to say hi,
  plus up to three of your own (like "Carols by the piano"), each with an optional time. Tap **Don't offer** to hide one,
  then **Save moments**. You see who is dropping in for each.
- Guests who can't come (or haven't decided) see **Can't stay for the whole party?** on their invitation and pick one or two.
  Their pick saves right away. They use the same invitation link on the day to join the video room.
- On party day, the card page and the video room lobby show **Moments today**, with this tip:
  "Leave a laptop or tablet open in the room so people can drop in, say hi, and leave."
- The guest list shows "Dropping in for gift opening" under that guest.

## 8. Phone dial-in (built, off until you set it up)

Guests without a computer can call a phone number, enter the party's 7-digit code, and join the video room by audio.
They show in the room as "Phone guest ···1234" (last four digits only, never the full number).
A wrong code gets one more try, then a polite goodbye. Calls before the room opens hear when it opens.

When it is on, this line shows in four places: the invitation's moments section (and the video section for online guests),
the video room lobby, the card page, and invitation and party-morning **emails** (never in texts):
"Prefer the phone? Call (555) 555-0199 and enter 4827193. Audio only, no app or internet needed."

**Step 1. A Twilio phone number (twilio.com/console)**

1. Phone Numbers > Manage > **Buy a number**. A US local number with **Voice** is enough.
   (You can also use the number you already text from, if it has Voice.)
2. Open the number. Under **Voice Configuration**, "A call comes in": **Webhook**,
   URL `https://www.yulersvp.com/api/twilio/voice`, method **HTTP POST**. Save.

**Step 2. LiveKit SIP (cloud.livekit.io, your existing project)**

1. Telephony > **SIP trunks** > Create new trunk > **Inbound** > JSON editor. Paste (choose your own long password):

```json
{
  "name": "YuleRSVP dial-in",
  "auth_username": "yule-dialin",
  "auth_password": "PUT-A-LONG-RANDOM-PASSWORD-HERE",
  "headers_to_attributes": { "X-Yule-Caller": "yule.caller" }
}
```

   Leave **numbers** empty: the username and password protect the trunk. Copy the trunk ID it shows (ST_...).
2. Telephony > **Dispatch rules** > Create new dispatch rule > JSON editor. Paste, with your trunk ID:

```json
{
  "rule": { "dispatch_rule_callee": { "randomize": false } },
  "name": "YuleRSVP route by party",
  "trunk_ids": ["ST_your_trunk_id"],
  "hide_phone_number": true
}
```

   This puts each caller in the party's own video room (the room name is in the call address YuleRSVP sends),
   and hides callers' numbers.
3. Settings > Project: copy your **SIP URI** (it looks like `sip:abcd1234.sip.livekit.cloud`).

**Step 3. Vercel settings, then redeploy**

| Setting | Value |
| --- | --- |
| `DIALIN_ENABLED` | `true` |
| `TWILIO_VOICE_NUMBER` | the number from step 1, like `+15551234567` |
| `LIVEKIT_SIP_URI` | the SIP URI from step 2.3 |
| `LIVEKIT_SIP_USERNAME` | `yule-dialin` (same as the trunk) |
| `LIVEKIT_SIP_PASSWORD` | the trunk password |
| `TWILIO_VOICE_WEBHOOK_URL` | optional: `https://www.yulersvp.com/api/twilio/voice` (only if Twilio says the signature fails) |

It also uses settings you already have: `TWILIO_AUTH_TOKEN` (to check that calls really come from Twilio),
`CRON_SECRET` (24+ characters), and your LiveKit settings. If any one is missing, dial-in stays off and nothing shows.
Redeploy after adding them.

**Step 4. A test call**

1. Open a party's card page during its party time (or make a test party starting in a few minutes) and press **Open the room**.
2. The card page shows "Prefer the phone? Call … and enter …". Call that number from your phone and enter the code.
3. You should hear "Connecting you to …", and the room shows **Phone guest ···** with your last four digits.
4. Try a wrong code once: it asks again; a second wrong code says goodbye.

**Rough costs** (checked Dec 9, 2026; prices change, see the links)

- Twilio ([US voice pricing](https://www.twilio.com/en-us/voice/pricing/us)): a local number is $1.15 a month;
  receiving calls on it is $0.0085 a minute; passing the call on to LiveKit (SIP interface) is $0.0040 a minute.
  So about 1.3 cents a minute per caller.
- LiveKit ([pricing](https://livekit.io/pricing)): "Third-party SIP minutes" are 1,000 minutes a month included on the free
  Build plan (5,000 on Ship, then $0.004 a minute).
- Example: 3 relatives calling in for 20 minutes each = 60 minutes ≈ $0.75 on Twilio, plus $1.15 for the number that month;
  free on LiveKit.
- Voice calls don't need A2P 10DLC registration. That registration is for sending texts (SMS/MMS) to US numbers
  ([Twilio: What is A2P 10DLC?](https://help.twilio.com/articles/1260800720410-What-is-A2P-10DLC-)). Your text messages and their wording are unchanged.

## 9. Secret Santa: only people who are playing

- Names are drawn only among people actually in the Secret Santa (never someone who said they can't come or was left out).
- Players add wishes, or tap ideas within the limit. You see who still needs to buy (section 5) and can send one reminder.

## 10. Home page

- The home page now tells the story of a party: you send the card, your sister adds two wishes, an uncle who has his own party
  drops in for the gift opening, a laptop in the room lets people pop in, and you see who still needs to buy.
- A new **Why YuleRSVP** section compares plainly: guests never make an account or download an app (Elfster asks each
  Secret Santa player to sign up, per [Elfster's own how-it-works page](https://www.elfster.com/content/how-to-play-secret-santa-how-it-works));
  other claims are phrased as "some tools", because we could not confirm them for a named company.
- All "Coming soon" labels are gone.

## 11. Whole-site review

| Found | Changed |
| --- | --- |
| Guest rows: buttons stacked over each other on phones | One clean row per guest, buttons on their own line |
| Editing a card could lose Secret Santa and other switches after an error | Form keeps every value after errors |
| Amazon section in Account settings was extra work for hosts | Removed; one site tag |
| Disclosure named the host and some pages showed rates | One site-level line, no percentages anywhere |
| Groups were hard to find | **Your groups** is at the top of Contacts, with **Start a card for Family (4)**, which opens a new card with the whole group ticked |
| Home page listed features, some marked "Coming soon" | Story-first home page, a factual comparison, no "Coming soon" |
| Hosts had no way to record a reply told in person | **Mark reply** with a quiet "set by you" |
| No way to know who still needs to buy | **Who has their gift** + one friendly reminder a day |
| People who can't stay had nothing to pick | Drop-in moments |
| Curated ideas and host picks spilled past the edge on phones | Fixed widths; one column on phones |
| Terms and Privacy described per-host Amazon IDs | Rewritten for the site tag |

## How to see each change on the live site

1. **Guest list:** open any party (Dashboard > your card) and scroll to **Guests**. Try **Mark reply** on a guest.
2. **Edit fix:** **Edit card**, clear the title, press Save (it complains), put the title back, Save, then Edit again: Secret Santa and the limit are still set.
3. **Gift ideas:** open a guest's invitation (Copy their link, open it in a private window) on a party with Secret Santa or a grab bag. Scroll to the gift section.
4. **Who has their gift / reminder:** on the card page after names are drawn, section **Who has their gift**.
5. **Moments:** card page, **Moments people can drop in for**. Then open the invitation of a guest who said Can't come.
6. **Groups:** **Contacts** > **Your groups** > pick a group > **Start a card for …**.
7. **Home page:** yulersvp.com, sections "Everyone takes part, even for five minutes." and "Why YuleRSVP".
8. **Amazon:** Account settings no longer has an Amazon section. Terms > Amazon gift links.
9. **Phone dial-in:** after section 8 setup, the line shows on the card page.

## Settings summary (Vercel)

| Setting | Action |
| --- | --- |
| `AMAZON_ASSOCIATE_TAG=yulersvp-20` | Set (default if missing) |
| `AMAZON_TAG_FALLBACK` | Delete (no longer used) |
| `AMAZON_WISHLIST=off` | Optional: hides all Amazon parts |
| `DIALIN_ENABLED`, `TWILIO_VOICE_NUMBER`, `LIVEKIT_SIP_URI`, `LIVEKIT_SIP_USERNAME`, `LIVEKIT_SIP_PASSWORD` | Optional, for phone dial-in (section 8) |

## Install command (Mac Terminal)

Put `yulersvp-v6.9.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.9.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
rsync -a --exclude .env.local --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/).env.local$'; then echo "STOP: .env.local is staged"; exit 1; fi
git commit -m "YuleRSVP v6.9: site-wide Amazon tag, curated gift ideas, gift status and reminders, manual RSVP, drop-in moments"
git push
SH
```

Then run the database update (step 2 at the top): `pbcopy < migrations/012_v6.9.sql`, paste into the Supabase SQL Editor, click **Run**.
