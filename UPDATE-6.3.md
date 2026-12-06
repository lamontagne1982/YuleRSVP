# YuleRSVP update 6.3

Texting now matches your new Twilio campaign: **guests opt in themselves with a checkbox on the invitation page, once, for all of YuleRSVP.** The reply-YES flow from 6.2 is gone.

## How it works now
1. You send the invitation **by email**, as always (Send invite). The email has the guest's link.
2. On the invitation page, **right below the RSVP buttons**, the guest sees a box headed **Get texts about parties** (marked *Optional*). It has an **unchecked** checkbox with exactly this wording, a mobile-number field and a **Join texts** button:
   `Join YuleRSVP texts to get party invitations and reminders. Msg & data rates may apply. Reply STOP to cancel. Terms: https://www.yulersvp.com/terms Privacy: https://www.yulersvp.com/privacy`
   - The Terms and Privacy addresses are clickable links. The visible text is unchanged.
   - RSVPing never depends on it. Join texts stays off until the box is ticked and a number is entered.
3. When they join, YuleRSVP records the time, the consent version (`sms-v3-2026-12`), the exact wording, the IP and browser, and the card and invitation it came from. Then it sends **one** text:
   `You’re opted in to YuleRSVP texts. You’ll receive party invitations and optional reminders. Msg & data rates may apply. Reply STOP to cancel. Reply HELP for help.`
   If that number already opted in, on any invitation from any host, nothing is sent again.
4. From then on, **any YuleRSVP host who has that number** can text that guest. The number counts if the guest gave it on that host's invitation, or if the host saved the same number in the guest's contact.
5. **STOP** stops all YuleRSVP texts, from every host. **START** turns them back on. **HELP** gets the standard reply. **YES** means nothing now: no reply and no change.

## Card page > Texts (host)
- Each guest has a badge: **Not opted in**, **Opted in** or **Unsubscribed**. The same badge appears in the guest list.
- Two short notes explain the choice:
  - *Not opted in? Email the invitation.* Their page has the checkbox.
  - *Opted in? Text them directly.* No email is needed; you can text instead.
- The text buttons work **only for Opted in** guests. For everyone else they're greyed out:
  - **Text invitation / Resend invitation text:** `You’re invited to a party. Details: https://www.yulersvp.com/invite/<link> Reply STOP to opt out.`
    - At most 3 per guest per card, no more than once every 24 hours.
  - **Party-day reminder:** `Reminder: The party is today at 7pm. Details: … Reply STOP to opt out.`
    - Uses the card's time, like 7pm or 7:30pm.
    - Works on the party day only. If the card has no time, it's off.
    - Once per guest.
  - **Secret Santa text:** `Your Secret Santa match is ready! View details: … Reply STOP to opt out.`
    - Only once that guest has a locked match. Once per guest.
  - **Text the invitation to N opted-in guests** sends to every opted-in guest you haven't texted yet for this party.
- Hosts never see or set anyone's opt-in. They only see the badge for numbers on their own guest list. The database enforces this: the site-wide opt-in table is not readable by hosts at all.
- The **Text** link in each guest row still only opens your own Messages app.

## What was removed
- The 6.2 confirmation request (`… invited you to a party on YuleRSVP. Reply YES …`) and the `You’re confirmed! …` text. They're deleted from the code, and `sendSms()` refuses them.
- The YES handling: `confirmYes` in the webhook and the `sms_record_yes` database function.
- The host "enter a guest's number and Text invite" form, and the "Confirmation sent / Confirmed (YES)" statuses.
- All "reply YES" wording on `/privacy`, `/terms`, `/sms-terms`, the preferences page and the README.

## Only four texts can ever be sent
These are the opt-in confirmation, the invitation, the reminder and the Secret Santa text. `sendSms()` refuses any other wording, and any number that isn't +1 (US/Canada). The daily cron still sends **email only**. Segment counts and the rest are in `sms-compliance.md`.

## Legal pages
- `/sms-terms` describes the checkbox flow, quotes the checkbox and all four texts, and gives the frequency ("varies per party") and STOP/START/HELP.
- `/privacy` and `/terms` describe the same flow.
- All three include YuleRSVP, "Msg & data rates may apply" and the no-sharing sentence.

## Phones and tablets
I checked at 390px and 820px wide. I fixed one overflow on the card page: the "Who's invited to what" table made the whole page scroll sideways on phones. It now scrolls inside its own box.

## SQL: run one file, `migrations/006_v6.3.sql`
```
pbcopy < ~/Documents/yulersvp/migrations/006_v6.3.sql
```
Paste it into Supabase > SQL Editor > New query and click Run.
- **It works whether or not you ran `005_v6.2.sql`.** It needs `004_v6.sql`. If 004 is missing, it stops with a message and changes nothing. It's safe to run twice.
- **You don't need 005 any more.** `migrations/005_v6.2.sql` is now an empty placeholder. If you already ran the original, 006 removes its YES pieces.
- Older opt-ins don't count under the new campaign, so those guests show **Not opted in** until they tick the new box. That covers the 6.1 checkbox and 6.2 YES replies. Their numbers are kept.
- Until you run it, the Texts section says "run migrations/006_v6.3.sql". Nothing else breaks.
- `schema.sql` (for fresh installs) now includes it.

## Twilio console
- **Still required:** the Messaging Service's **Incoming messages** webhook must point at `https://www.yulersvp.com/api/twilio/inbound` (HTTP POST). STOP and START depend on it.
- **YES:** the app no longer needs YES removed from the opt-in keywords. If you already removed it for 6.2, leave it removed. If not, removing it is still recommended, because otherwise Twilio may answer YES with its own opt-in text.
- If Twilio asks for an opt-in screenshot, use `screens-v6.3/03-invite-rsvp-and-text-optin-desktop.png`.
- One edge case: if someone replied STOP and later ticks the box again, Twilio keeps blocking that number until they text START. The page tells them so.

## Environment variables
- No new environment variables, and no new packages.
- The checkbox uses `CRON_SECRET`, which you already set for the cron and webhook. If it isn't set, the box tells guests texts aren't available yet, and RSVPs still work.

## Install (same as before, new zip name)
```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.3.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
rsync -a --exclude .env.local --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env\.local$'; then echo "STOP: .env.local is staged"; exit 1; fi
git commit -m "YuleRSVP v6.3: one-time site-wide checkbox opt-in for texts (matches new A2P 10DLC campaign)"
git push
SH
```
Then run `migrations/006_v6.3.sql` in Supabase (above). Pushing deploys to Vercel as before.
