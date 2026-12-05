# YuleRSVP SMS compliance reference (A2P 10DLC)

Source of truth for the Twilio Brand/Campaign registration. Every string below is
copied from the code (`lib/messaging/sms-copy.ts`, `lib/messaging/gift-messages.ts`);
if the code changes, regenerate this file. Consent wording version: **`sms-v1-2026-12`**
(stored with each opt-in in `invitations.sms_consent_version`).

> Legal text on /privacy, /terms and /sms-terms is placeholder copy marked for legal review.

## Program summary

| Field | Value |
| --- | --- |
| Brand / sender name | YuleRSVP |
| Operator | Daniel Lamontagne, doing business as YuleRSVP (sole proprietor; confirm entity type before registering) |
| Website | https://www.yulersvp.com |
| Support contact | support@yulersvp.com (placeholder; set `SUPPORT_EMAIL`) |
| Use case | Account notifications / mixed: event RSVP confirmations and reminders for party invitations the recipient opted in to |
| Who receives texts | Only invitation recipients who opt in themselves on their invitation page. Hosts cannot opt guests in; numbers hosts save in Contacts are never texted by the platform (the host's "Text" button opens the host's own phone app). |
| Message frequency | Varies; up to 6 messages per event |
| Opt-out keywords | STOP, STOPALL, UNSUBSCRIBE, CANCEL, END, QUIT, REVOKE, OPTOUT (and plain-language requests like "please stop texting me") |
| Opt-in keywords | START, UNSTOP, YES (resubscribe after STOP) |
| Help keywords | HELP, INFO |
| Embedded links | Yes: the recipient's own invitation link on www.yulersvp.com (no URL shorteners) |
| Embedded phone numbers | No |
| Age-gated / lending / affiliate content | No |
| Data sharing | Mobile numbers and opt-in data are not shared with or sold to third parties or affiliates for marketing |

## URLs for the registration

| What | URL |
| --- | --- |
| Opt-in location (call to action) | `https://www.yulersvp.com/invite/<private token>`: each guest's invitation page, "Want a text reminder?" box below the RSVP form. Provide Twilio a screenshot (see `screens-v6/` "sms opt-in" shot) since the page is private per guest. |
| SMS terms | https://www.yulersvp.com/sms-terms |
| Privacy policy | https://www.yulersvp.com/privacy |
| Terms of service | https://www.yulersvp.com/terms |
| Inbound webhook | https://www.yulersvp.com/api/twilio/inbound (HTTP POST, Twilio-signed) |
| Guest preferences | `https://www.yulersvp.com/optout/<private token>` (turn off texts/emails, erase data) |

Use the **www** host everywhere: the bare domain 308-redirects, and Twilio webhooks
must not be redirected.

## Opt-in flow (call to action)

1. The guest opens their private invitation link (sent by the host by email or by the host's own text).
2. Below the RSVP form is an optional box, **"Want a text reminder? (optional)"**, with a mobile-number field and a checkbox that is **unchecked by default**.
3. Checkbox label, verbatim, followed by links to the SMS Terms and Privacy Policy:

```
Text me about this party: RSVP confirmations, a party-day reminder and Secret Santa updates if I join. YuleRSVP will send up to 6 messages per event. Consent isn't required to RSVP. Msg & data rates may apply. Reply STOP to opt out, HELP for help.
```
(247 characters)

   Rendered as: *"… Reply STOP to opt out, HELP for help. See YuleRSVP SMS Terms and Privacy Policy."*
4. The "Text me reminders" button stays disabled until the box is ticked and a number is entered. RSVPing never requires it.
5. On submit, the server stores the number (E.164), the opt-in time (`sms_opt_in_at`) and the wording version, removes the number from the opt-out list (it was a fresh, explicit opt-in), and sends one confirmation (at most 3 confirmations per invitation, ever).

## Sample messages (verbatim)

**1. Opt-in confirmation**
```
YuleRSVP: You're subscribed to texts about Daniel's party: RSVP updates and reminders, up to 6 msgs per event. Msg & data rates may apply. Reply HELP for help, STOP to opt out.
```
(176 characters)

**2. Party-day reminder, virtual guest**
```
YuleRSVP: Today's the day! Christmas party starts at 6:00 PM EST. The video room opens 30 min early: https://www.yulersvp.com/invite/Xk2p9QwErTy7uIoPaSdF Reply STOP to opt out.
```
(176 characters)

**3. Party-day reminder, in-person guest**
```
YuleRSVP: Today's the day! Christmas party starts at 6:00 PM EST. Details: https://www.yulersvp.com/invite/Xk2p9QwErTy7uIoPaSdF Reply STOP to opt out.
```
(150 characters)

**4. Secret Santa match (only guests who joined the Secret Santa)**
```
YuleRSVP: Ho ho ho, Rose! You're Secret Santa for Ben Carter at Daniel's party. Budget up to $30. Wishlist: Cozy socks, A good mystery novel. Details: https://www.yulersvp.com/invite/Xk2p9QwErTy7uIoPaSdF
Reply STOP to opt out.
```
(226 characters)

With a far-away recipient who shared a mailing address:
```
YuleRSVP: Ho ho ho, Rose! You're Secret Santa for Ben Carter at Daniel's party. Budget up to $30. Wishlist: Cozy socks, A good mystery novel. They're joining from afar: their mailing address is on your invitation. Details: https://www.yulersvp.com/invite/Xk2p9QwErTy7uIoPaSdF
Reply STOP to opt out.
```
(298 characters)

**5. Secret Santa reminder (3 days before)**
```
YuleRSVP: Reminder: 3 days until Daniel's party. Your Secret Santa gift is for Ben Carter. Budget up to $30. Wishlist: Cozy socks, A good mystery novel. Details: https://www.yulersvp.com/invite/Xk2p9QwErTy7uIoPaSdF
Reply STOP to opt out.
```
(237 characters)

## Keyword replies (verbatim)

**HELP / INFO**
```
YuleRSVP: Texts about party invitations you signed up for. Help: https://www.yulersvp.com/sms-terms or support@yulersvp.com. Msg & data rates may apply. Reply STOP to opt out.
```
(175 characters)

**STOP and other standard opt-out keywords.** The app records the opt-out and sends no reply of its own (Twilio Advanced Opt-Out sends the one confirmation; keep it on and customize its STOP reply to the text below). For plain-language revocations Twilio doesn't recognize ("please stop texting me"), the app records the opt-out and replies with this same text:
```
YuleRSVP: You're unsubscribed and won't get more texts. Reply START to resubscribe.
```
(83 characters)

**START / UNSTOP**
```
YuleRSVP: You're resubscribed to party texts, up to 6 msgs per event. Msg & data rates may apply. Reply HELP for help, STOP to opt out.
```
(135 characters)

**Anything else**
```
YuleRSVP: This number can't read replies. To RSVP or change your answer, open your invitation link. Reply HELP for help, STOP to opt out.
```
(137 characters)

`SMS_KEYWORD_REPLIES=twilio` makes the app record only and leave all replies to Twilio Advanced Opt-Out (use when you customize the replies in the Twilio console, so guests don't get two answers).

## How opt-outs are enforced

- `sms_opt_outs` (phone, time, source) is checked by the database before any text is claimed for sending (`private.sms_ok`), across every card.
- STOP from a number marks every invitation with that number as opted out; START restores only invitations that had given consent.
- Guests can also turn texts off on their invitation or at `/optout/<token>`, or erase their data (which also opts the number out).
- Automated texts are only sent to `invitations.sms_phone` (the number the guest entered with consent), never to the host-entered contact phone.

## Campaign description (suggested)

> YuleRSVP is a party-invitation website. Hosts send guests a private invitation link. Guests who choose to opt in on their invitation page receive texts about that one event: an opt-in confirmation, a reminder on the day of the party (with the video-room link for virtual guests), and, if they joined the gift exchange, their Secret Santa match and a reminder. Up to 6 messages per event. No marketing.

## Environment

`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID` (preferred) or `TWILIO_FROM_NUMBER`, `CRON_SECRET` (also required by the webhook), optional `TWILIO_WEBHOOK_URL`, `SMS_KEYWORD_REPLIES`, `SUPPORT_EMAIL`.
