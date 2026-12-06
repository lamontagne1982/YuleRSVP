# YuleRSVP update 6.2

Texting now works exactly like the Twilio A2P 10DLC campaign you registered. The host starts it, the guest replies YES, and then only the messages the host chooses go out.

## What changed

**1. New "Texts" section on each card page**
- Each guest gets a row with a status: **Not texted**, **Confirmation sent**, **Confirmed (YES)** or **Unsubscribed**. The same status shows as a chip in the guest list.
- **Text invite:** enter the guest's mobile number (it's prefilled from their contact) and tap. YuleRSVP sends only this:
  `Daniel invited you to a party on YuleRSVP. Reply YES to receive the invitation and any messages or reminders the host chooses to send. Msg & data rates may apply. Reply HELP for help, STOP to cancel. Terms: https://www.yulersvp.com/terms Privacy: https://www.yulersvp.com/privacy`
- **Resend confirmation** sends the same request again, only to guests who haven't replied YES:
  - at most 3 per guest and number;
  - no more than once every 24 hours;
  - never after STOP.

  When a limit applies, the button is greyed out and says why. You can also use **Change number**.
- **When the guest replies YES**, they automatically get:
  `You’re confirmed! Here’s your invitation: https://www.yulersvp.com/invite/<their link> Msg & data rates may apply. Reply STOP to opt out.`
  - If one number is waiting on several invitations, each one is confirmed and gets its own text.
  - A YES from a number we never texted gets nothing.
- **After YES only**, you can choose to send:
  - **Send party-day reminder:** `Reminder: The party is today at 7pm. Details: … Reply STOP to opt out.`
    - The time comes from the card, as 7pm or 7:30pm.
    - It works only on the day of the party, because the text says "today".
    - If the card has no start time, the button is off and tells you to add one.
  - **Send Secret Santa text:** `Your Secret Santa match is ready! View details: … Reply STOP to opt out.` This works only once names are drawn and locked and that guest has a match.
  - Each of these goes out at most once per guest.
- **See exactly what guests receive** shows all four messages with your name filled in.
- If you have no display name, texting is off until you add one. The text starts with your name, and the app never swaps in other wording.

**2. Nothing else is ever texted**
- The guest "Want a text reminder?" checkbox on the invitation page is gone, along with its confirmation text. If a guest's texts are on, the page still offers **Turn off texts**.
- The daily job (`/api/cron/gift-reminders`) is now email-only. The automatic party-day text and the Secret Santa match and reminder texts are gone. Secret Santa emails are unchanged.
- Any inbound text that isn't a keyword now gets no reply. The old "This number can't read replies" text is gone.
- As a safety net, `sendSms()` refuses any text that isn't one of the four registered messages.
- The **Text** link in each guest row still only opens your own Messages app.

**3. Inbound webhook** (`/api/twilio/inbound`, Twilio signature checked)
- **YES** (or Y) confirms the guest and sends the invitation link.
- **STOP** (also STOPALL, UNSUBSCRIBE, CANCEL, END and QUIT) unsubscribes the guest right away.
- **START** resubscribes a guest who had replied YES.
- **HELP** sends the standard help text.

The HELP, START and STOP replies are the same standard texts as before. `SMS_KEYWORD_REPLIES=twilio` works as it did in 6.1.

**4. Legal pages**
- `/sms-terms` now explains the new flow and quotes all four messages.
- The texting section on `/privacy` describes the new flow.
- `/terms` now has a texting summary and the no-sharing sentence.
- All three pages include YuleRSVP, "Msg & data rates may apply" and the no-sharing sentence. None of them mention the old checkbox any more.

## SQL: yes, run one file
In Supabase > SQL Editor, run **`migrations/005_v6.2.sql`**. It's safe to run twice.
```
pbcopy < ~/Documents/yulersvp/migrations/005_v6.2.sql
```
Paste it into a new query and click Run. Until you do, the Texts section shows "run migrations/005_v6.2.sql", and nothing breaks.

The file:
- adds the `sms_sends` log and the `sms_confirm_sent_at` column;
- adds functions that enforce every rule above;
- stops hosts from editing consent fields directly;
- retires the checkbox opt-in. Old checkbox opt-ins don't count as YES.

## Twilio: one setting to change before going live
In the Messaging Service, go to **Opt-Out Management** and remove **YES** from the opt-in keywords. START and UNSTOP stay.

Twilio treats YES as "resubscribe" by default and answers with its own text. That text isn't one of your registered messages, and the guest would get it on top of the invitation.

Also check these in the Messaging Service:
- **Integration > Incoming messages** points at `https://www.yulersvp.com/api/twilio/inbound`. The YES step needs it.
- The Twilio env vars are in Vercel. Then redeploy.

## Cost note
The curly apostrophes in "You’re" and "Here’s" make the invitation text 3 segments instead of 1. The wording is kept exactly as registered. The confirmation request is 2 segments, and the reminder and Secret Santa texts are 1 each. See `sms-compliance.md`.

## Packages / environment variables
- No new packages.
- No new environment variables.

## Install (same as 6.1, new zip name)
```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.2.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
rsync -a --exclude .env.local --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env\.local$'; then echo "STOP: .env.local is staged"; exit 1; fi
git commit -m "YuleRSVP v6.2: host-initiated texting with reply-YES (matches A2P 10DLC campaign)"
git push
SH
```
Then run `migrations/005_v6.2.sql` in Supabase (above).
