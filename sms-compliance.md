# YuleRSVP SMS compliance reference (A2P 10DLC, Sole Proprietor campaign), v6.3

Source of truth for the Twilio A2P 10DLC Sole Proprietor brand/campaign (web-form checkbox opt-in).
Every message below is copied from the code (`lib/messaging/sms-copy.ts`). The app can send **only
these four messages**: `sendSms()` refuses any other text (`isRegisteredSms`) and any number that
isn't +1. Consent is recorded per phone number, site-wide, when the guest ticks the box and submits
(`sms_subscribers`, version **`sms-v3-2026-12`**, with the exact checkbox wording, time, IP, user
agent, and the card and invitation it came from; every opt-in/opt-out is also logged in
`sms_consent_events`).

> Legal text on /privacy, /terms and /sms-terms is placeholder copy marked for legal review.

## Program summary

| Field | Value |
| --- | --- |
| Brand / sender name | YuleRSVP |
| Operator | Daniel Lamontagne, doing business as YuleRSVP (sole proprietor) |
| Website | https://www.yulersvp.com |
| Support contact | support@yulersvp.com (placeholder; set `SUPPORT_EMAIL`) |
| Use case | Party invitation links and optional reminders for people who opted in on the website |
| Opt-in method | Web form: optional, **unchecked** checkbox plus mobile-number field on the invitation page, right below the RSVP buttons. Not required to RSVP. One-time and site-wide (per phone number, all hosts). |
| Message frequency | Varies per party: typically up to 5 per party (up to 3 invitation texts, a party-day reminder, a Secret Santa notice), plus one confirmation at opt-in |
| Opt-in keyword | None (web form only). YES has no meaning to the app. |
| Opt-out keywords | STOP, STOPALL, UNSUBSCRIBE, CANCEL, END, QUIT (also REVOKE, OPTOUT and plain-language requests like "please stop texting me"); site-wide |
| Resubscribe keywords | START, UNSTOP |
| Help keywords | HELP, INFO |
| Embedded links | Yes: www.yulersvp.com only (the guest's own invitation link). No URL shorteners. |
| Embedded phone numbers | No |
| Age-gated / lending / affiliate content | No |
| Data sharing | "No mobile information will be shared with third parties or affiliates for marketing or promotional purposes. All the above categories exclude text messaging originator opt-in data and consent; this information won't be shared with any third parties." (verbatim on /privacy, /terms and /sms-terms) |
| Destinations | US and Canada (+1) only; numbers are normalized to E.164 |

## URLs

| What | URL |
| --- | --- |
| SMS terms (describes the flow, quotes the checkbox and all four messages) | https://www.yulersvp.com/sms-terms |
| Privacy policy | https://www.yulersvp.com/privacy |
| Terms of service | https://www.yulersvp.com/terms |
| Opt-in page (example) | https://www.yulersvp.com/invite/[token] (each guest's private invitation; screenshots in `screens-v6.3/01-03`) |
| Inbound webhook | https://www.yulersvp.com/api/twilio/inbound (HTTP POST, Twilio-signed) |
| Host screen (private, signed in) | Card page > **Texts** (screenshots in `screens-v6.3/07-14`) |

## Opt-in flow (call to action)

1. The host sends the invitation **by email** (Send invite). The email contains the guest's invite link.
2. On the invitation page, right below the RSVP buttons, the guest sees a box headed
   **Get texts about parties** (marked *Optional*, "Your RSVP doesn't depend on this.") with an
   **unchecked** checkbox, a mobile-number field and a **Join texts** button. The checkbox label is exactly:
   ```
   Join YuleRSVP texts to get party invitations and reminders. Msg & data rates may apply. Reply STOP to cancel. Terms: https://www.yulersvp.com/terms Privacy: https://www.yulersvp.com/privacy
   ```
   (The two URLs are clickable links; the visible text is unchanged.)
3. The guest can RSVP without touching it. **Join texts** stays disabled until the box is ticked and a
   number is entered; the server also refuses an unticked submit.
4. On submit, the number is opted in site-wide and message 1 is sent **once per number** (not again if
   the number is already opted in, from this or any other host's invitation).
5. From then on, any YuleRSVP host who has that number for a guest (the guest gave it on that host's
   invitation, or the host saved the same number in the guest's contact) sees **Opted in** and may send
   messages 2–4. Hosts with guests who haven't opted in are told to email the invitation instead.
6. STOP opts the number out of all YuleRSVP texts, for every host. START resubscribes. The guest can
   also turn texts off on the invitation page or the preferences page (site-wide, same as STOP).

## The registered messages (verbatim, v6.12)

v6.12 matches the app to the samples registered with the campaign (Customer Care use case). Every
text ends with **" Sent via YuleRSVP by <host name>."**: the party host's name (for the opt-in
confirmation, the host of the invitation the guest opted in on; for HELP, the host who last texted
that number). The name is trimmed, at most 40 characters, GSM-7 letters only (accents outside GSM-7
become the plain letter, emoji and symbols are dropped) and becomes **your host** when the host has
no usable name. Straight ASCII apostrophes keep every message GSM-7. `sendSms()` refuses any body
that isn't one of messages 1-4 with a valid host name (`isRegisteredSms`), and
`smoke/sms612.mjs` checks each builder against the registered samples character for character.

**1. Opt-in confirmation** (automatic, once per number, right after the checkbox submit)
```
You're opted in to YuleRSVP texts. You'll receive party invitations and optional reminders. Msg & data rates may apply. Reply STOP to cancel. Reply HELP for help. Sent via YuleRSVP by Daniel LaMontagne.
```

**2. Invitation** (host taps Text from YuleRSVP; opted-in, not-STOPped numbers only)
```
You're invited to a party. Details: https://www.yulersvp.com/invite/your-private-link Reply STOP to opt out. Sent via YuleRSVP by Daniel LaMontagne.
```

**3. Party-day reminder** (host-triggered, party day only, time from the card such as 7pm or 7:30pm; off if the card has no time)
```
Reminder: The party is today at 7pm. Details: https://www.yulersvp.com/invite/your-private-link Reply STOP to opt out. Sent via YuleRSVP by Daniel LaMontagne.
```

**4. Secret Santa notice** (host-triggered, only once that guest has a locked match)
```
Your Secret Santa match is ready! View details: https://www.yulersvp.com/invite/your-private-link Reply STOP to opt out. Sent via YuleRSVP by Daniel LaMontagne.
```

**5. HELP reply** (keyword reply, app mode)
```
YuleRSVP: Reply HELP for help or contact support@yulersvp.com. Reply STOP to cancel. Sent via YuleRSVP by Daniel LaMontagne.
```
(The contact is `SUPPORT_EMAIL`, default support@yulersvp.com.)

### Segments and cost (all GSM-7)

| Message | Registered sample | Real text (24-character token, "Daniel LaMontagne") |
| --- | --- | --- |
| 1 Opt-in confirmation | 202 chars, 2 segments | 2 segments (any name) |
| 2 Invitation | 148 chars, 1 segment | 155 chars, 1 segment (2 with a name over 22 characters) |
| 3 Reminder | 158 chars, 1 segment | 165-168 chars, 2 segments |
| 4 Secret Santa | 160 chars, 1 segment | 167 chars, 2 segments |
| 5 HELP | 124 chars, 1 segment | 1 segment |

The real private link is longer than the sample's "your-private-link", so messages 3 and 4 usually
take 2 segments. A guest who opts in and gets one invitation, a reminder and a Santa notice uses
about 7 segments the first party (2 + 1 + 2 + 2) and 5 each later party. Straight apostrophes
(v6.12) avoid UCS-2, which would roughly double these.

### Rate limits (enforced in the database)

- Opt-in confirmation: once per number on first opt-in (again only after a STOP/opt-out and a new
  checkbox opt-in), at most 3 ever per number; at most 5 opt-in submits per invitation per 24 hours.
- Invitation text: at most 3 per guest per card, at most once every 24 hours, not after the party date.
- Reminder: once per guest, party day only, card must have a start time.
- Secret Santa: once per guest, only with a locked match, not after the party date.
- The daily cron (`/api/cron/gift-reminders`) is email-only and never texts.

## Keyword replies (standard)

`SMS_KEYWORD_REPLIES=app` (default): the webhook answers HELP and START with the texts below.
`SMS_KEYWORD_REPLIES=twilio`: Twilio Advanced Opt-Out answers; the app only records.
Any other inbound text (including YES) gets **no reply** and changes nothing.

**HELP / INFO**
```
YuleRSVP: Reply HELP for help or contact support@yulersvp.com. Reply STOP to cancel. Sent via YuleRSVP by Daniel LaMontagne.
```

**STOP and the standard opt-out keywords**: recorded immediately, site-wide; Twilio Advanced Opt-Out
sends the one confirmation. For plain-language revocations Twilio doesn't recognize, the app (app mode) replies:
```
YuleRSVP: You're unsubscribed and won't get more texts. Reply START to resubscribe.
```

**START / UNSTOP** (resubscribes a number that had opted in with the checkbox)
```
YuleRSVP: You're resubscribed to party texts, up to 5 messages per event. Message and data rates may apply. Reply HELP for help, STOP to opt out.
```

### Twilio console

- **Required:** Messaging Service > Integration > Incoming messages > webhook
  `https://www.yulersvp.com/api/twilio/inbound` (HTTP POST). STOP must reach the app so the
  site-wide opt-out is recorded.
- **YES keyword:** the app no longer needs YES removed. Twilio's Advanced Opt-Out still treats YES
  as a default opt-in keyword and may answer it with Twilio's own opt-in reply. If you already removed
  YES in 6.2, leave it removed; if not, removing it is recommended (not required) so YES gets no reply at all.
- If you customize the STOP/HELP/START replies in Opt-Out Management, set `SMS_KEYWORD_REPLIES=twilio`.
- Update the campaign's opt-in description/screenshot to the checkbox flow if Twilio asks
  (use `screens-v6.3/03-invite-rsvp-and-text-optin-desktop.png`).

## How consent and opt-outs are enforced (database, migration 006)

- `sms_subscribers` (one row per E.164 number) and `sms_consent_events` have RLS on and **no grants** to
  hosts or guests. Nobody reads them through the API.
- `sms_opt_in` is the only way in. It can be called only by the server with the job secret
  (`CRON_SECRET`), after the guest ticks the box on their own invitation. It needs the token, a +1 number,
  the consent version and wording.
- `card_sms_overview` (host) returns, for the host's own guests only, the number the host already has
  (the guest's own submission on that host's invite, or the host's saved contact phone) and a status:
  Not opted in / Opted in / Unsubscribed. It never shows when, where or from whose invitation a number opted in.
- `sms_host_claim` runs before every host text: ownership, site-wide opt-in, STOP list, party date,
  start time, Santa match and the limits above.
- Trigger `invitations_sms_guard` stops hosts (or anyone with the public key) from writing text-consent
  columns on invitations.
- STOP/opt-out lives in `sms_opt_outs` (site-wide) plus `sms_subscribers.opted_out_at`.
- Every send is logged in `sms_sends` (a host can read their own cards' log).
- The guest-row **Text** link on the card page opens the host's own phone (sms: link). It never uses Twilio.

## Campaign description (summary of this flow; compare with what you registered)

> YuleRSVP is a party-invitation website. Hosts send invitations by email. On the invitation page the
> guest may tick an optional, unchecked checkbox ("Join YuleRSVP texts to get party invitations and
> reminders. Msg & data rates may apply. Reply STOP to cancel. Terms: … Privacy: …") and enter a mobile
> number. Opt-in is one-time and covers all YuleRSVP parties. Opted-in guests receive one confirmation,
> then party invitation links and optional reminders that hosts choose to send. Message frequency varies
> per party. No marketing. US and Canada only. Reply STOP to cancel, HELP for help.

## Environment

`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID` (MG…, recommended for 10DLC) or
`TWILIO_FROM_NUMBER`, `CRON_SECRET` (used by the opt-in checkbox, the webhook and the cron; must match
`select private.set_job_secret('cron', …)`), optional `TWILIO_WEBHOOK_URL`, `SMS_KEYWORD_REPLIES`,
`SUPPORT_EMAIL`. No new variables in v6.3.
