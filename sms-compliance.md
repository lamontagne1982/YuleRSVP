# YuleRSVP SMS compliance reference (A2P 10DLC, Sole Proprietor campaign), v6.2

Source of truth for the Twilio A2P 10DLC Sole Proprietor brand/campaign. Every message
below is copied from the code (`lib/messaging/sms-copy.ts`). The app can send **only these
four messages**: `sendSms()` refuses any other text (`isRegisteredSms`). If the code
changes, regenerate this file. Consent is recorded when the guest replies YES
(`invitations.sms_opt_in_at`, version **`sms-v3-yes-2026-12`**).

> Legal text on /privacy, /terms and /sms-terms is placeholder copy marked for legal review.

## Program summary

| Field | Value |
| --- | --- |
| Brand / sender name | YuleRSVP |
| Operator | Daniel Lamontagne, doing business as YuleRSVP (sole proprietor) |
| Website | https://www.yulersvp.com |
| Support contact | support@yulersvp.com (placeholder; set `SUPPORT_EMAIL`) |
| Use case | Party-invitation notifications, started by the host, opt-in by replying YES |
| Who receives texts | A guest whose mobile number the host entered and who chose "Text invite". They get one confirmation request; nothing else unless they reply YES. |
| Message frequency | Varies; up to 6 messages per event (up to 3 confirmation requests, the invitation, a reminder, a Secret Santa notice) |
| Opt-in keyword | YES (also Y), in reply to the confirmation request |
| Opt-out keywords | STOP, STOPALL, UNSUBSCRIBE, CANCEL, END, QUIT (also REVOKE, OPTOUT and plain-language requests like "please stop texting me") |
| Resubscribe keywords | START, UNSTOP |
| Help keywords | HELP, INFO |
| Embedded links | Yes: www.yulersvp.com only (terms, privacy, and the guest's own invitation link). No URL shorteners. |
| Embedded phone numbers | No |
| Age-gated / lending / affiliate content | No |
| Data sharing | "No mobile information will be shared with third parties or affiliates for marketing or promotional purposes. All the above categories exclude text messaging originator opt-in data and consent; this information won't be shared with any third parties." (verbatim on /privacy, /terms and /sms-terms) |
| Destinations | US and Canada (+1) only; numbers are normalized to E.164 |

## URLs

| What | URL |
| --- | --- |
| SMS terms (describes the flow and quotes all four messages) | https://www.yulersvp.com/sms-terms |
| Privacy policy | https://www.yulersvp.com/privacy |
| Terms of service | https://www.yulersvp.com/terms |
| Inbound webhook | https://www.yulersvp.com/api/twilio/inbound (HTTP POST, Twilio-signed) |
| Host screen (private, signed in) | Card page > **Texts** (screenshots in `screens-v6.2/`) |

## Opt-in flow (call to action)

1. The host opens a card, goes to **Texts**, enters the guest's mobile number and taps **Text invite**.
   (The host must have a display name; the message starts with it.)
2. YuleRSVP immediately sends only message 1. Nothing else is sent until the guest replies YES.
3. The guest replies **YES** (case-insensitive; "Y" also works). YuleRSVP records the reply time and
   automatically sends message 2 with their invitation link. If the same number is waiting on more than
   one invitation, each is confirmed and each gets its own message 2. A YES from an unknown or opted-out
   number gets nothing.
4. Later, and only for guests who replied YES, the host may tap **Send party-day reminder** (message 3,
   only on the day of the party, only if the card has a start time) or **Send Secret Santa text**
   (message 4, only once that guest has a locked Secret Santa match). Each at most once per guest.
5. If the guest hasn't replied, the host may **Resend confirmation** (message 1 again): at most 3 per
   guest and number, at most once every 24 hours, never to a number that replied STOP.

## The four messages (verbatim)

**1. Confirmation request** (host taps Text invite or Resend confirmation)
```
[Host Name] invited you to a party on YuleRSVP. Reply YES to receive the invitation and any messages or reminders the host chooses to send. Msg & data rates may apply. Reply HELP for help, STOP to cancel. Terms: https://www.yulersvp.com/terms Privacy: https://www.yulersvp.com/privacy
```
Example: `Daniel invited you to a party on YuleRSVP. Reply YES …` (279 characters, GSM-7, **2 segments**)

**2. Invitation, automatic after YES**
```
You’re confirmed! Here’s your invitation: https://www.yulersvp.com/invite/[token] Msg & data rates may apply. Reply STOP to opt out.
```
(149 characters with a real 24-character token. The curly apostrophes ’ force UCS-2: **3 segments**.)

**3. Party-day reminder, host-triggered** (time from the card, e.g. 7pm or 7:30pm)
```
Reminder: The party is today at 7pm. Details: https://www.yulersvp.com/invite/[token] Reply STOP to opt out.
```
(127–128 characters, GSM-7, **1 segment**)

**4. Secret Santa notice, host-triggered**
```
Your Secret Santa match is ready! View details: https://www.yulersvp.com/invite/[token] Reply STOP to opt out.
```
(127 characters, GSM-7, **1 segment**)

### Segments and cost

| Message | Encoding | Segments |
| --- | --- | --- |
| 1 Confirmation request (host name up to 33 GSM characters) | GSM-7 | 2 (3 if the name is longer; about 5 if the name has a non-GSM character such as an emoji or a curly ’) |
| 2 Invitation | UCS-2 (because of ’) | 3 (would be 1 with straight apostrophes) |
| 3 Reminder | GSM-7 | 1 |
| 4 Secret Santa | GSM-7 | 1 |

A guest who gets everything once uses about 7 segments (about 8–9¢ at roughly 1.2¢ per segment
all-in); with straight apostrophes in message 2 it would be 5. The wording is kept exactly as
registered. Note: if **Smart Encoding** is turned on in the Messaging Service, Twilio itself swaps ’
for ' before sending (1 segment, but the delivered text then shows a straight apostrophe).

## Keyword replies (standard, unchanged from v6.1)

`SMS_KEYWORD_REPLIES=app` (default): the webhook answers HELP and START with the texts below.
`SMS_KEYWORD_REPLIES=twilio`: Twilio Advanced Opt-Out answers; the app only records.
Any other inbound text gets **no reply**.

**HELP / INFO**
```
YuleRSVP: Texts about party invitations you signed up for. Help: https://www.yulersvp.com/sms-terms or support@yulersvp.com. Message and data rates may apply. Reply STOP to opt out.
```

**STOP and the standard opt-out keywords**: recorded immediately; Twilio Advanced Opt-Out sends the one
confirmation. For plain-language revocations Twilio doesn't recognize, the app (app mode) replies:
```
YuleRSVP: You're unsubscribed and won't get more texts. Reply START to resubscribe.
```

**START / UNSTOP**
```
YuleRSVP: You're resubscribed to party texts, up to 6 messages per event. Message and data rates may apply. Reply HELP for help, STOP to opt out.
```

### Required Twilio setting: remove YES from the opt-in keywords

Twilio treats **YES** as a default opt-in keyword and answers it with its own "You have successfully been
re-subscribed…" message. That reply is not one of the registered messages, and the guest would get it on
top of message 2. In the Messaging Service > **Opt-Out Management** (Advanced Opt-Out), remove `YES` from
the Opt-in keywords (START and UNSTOP stay; they can't be removed) before going live. Inbound YES is still
forwarded to the webhook either way.

## How consent and opt-outs are enforced (database, migration 005)

- `sms_host_claim` (host, signed in) runs before every host-triggered text: ownership, +1 E.164,
  STOP list, YES requirement, party date, start time, Santa match, 3-max / 24-hour limits, once-only
  reminder and Santa notice.
- `sms_record_yes` (webhook, job secret) confirms only invitations that were actually sent a
  confirmation request, aren't opted out, and whose party isn't over.
- `sms_opt_outs` is checked across every card. STOP marks every invitation with that number opted out;
  START restores only invitations whose guest had replied YES.
- Hosts can't write the text-consent columns directly (trigger `invitations_sms_guard`).
- Every send is logged in `sms_sends` (host can read their own cards' log).
- The scheduled job (`/api/cron/gift-reminders`) is email-only and never sends texts.
- The guest-row **Text** link on the card page opens the host's own phone (sms: link). It never uses Twilio.

## Campaign description (summary of this flow; compare with what you registered)

> YuleRSVP is a party-invitation website. A host enters a guest's mobile number and chooses to text the
> invitation. YuleRSVP sends one message asking the guest to reply YES. Nothing else is sent unless the
> guest replies YES. After YES, the guest receives their invitation link, and then only the optional
> messages the host chooses to send for that party (a party-day reminder, a Secret Santa notice).
> Up to 6 messages per event. No marketing. US and Canada only.

## Environment

`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID` (MG…, recommended for 10DLC) or
`TWILIO_FROM_NUMBER`, `CRON_SECRET` (also required by the webhook; must match
`select private.set_job_secret('cron', …)`), optional `TWILIO_WEBHOOK_URL`, `SMS_KEYWORD_REPLIES`,
`SUPPORT_EMAIL`. No new variables in v6.2.
