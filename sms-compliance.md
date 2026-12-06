# YuleRSVP SMS compliance reference (toll-free verification / A2P 10DLC)

Source of truth for the Twilio toll-free verification (or, for a local number, the A2P 10DLC Brand/Campaign registration). The app works the same with a toll-free number or a Messaging Service that contains it. Every string below is
copied from the code (`lib/messaging/sms-copy.ts`, `lib/messaging/gift-messages.ts`);
if the code changes, regenerate this file. Consent wording version: **`sms-v2-2026-12`**
(stored with each opt-in in `invitations.sms_consent_version`).

> Legal text on /privacy, /terms and /sms-terms is placeholder copy marked for legal review.

## Program summary

| Field | Value |
| --- | --- |
| Brand / sender name | YuleRSVP |
| Operator | Daniel Lamontagne, doing business as YuleRSVP (sole proprietor; confirm entity type before registering) |
| Website | https://www.yulersvp.com |
| Support contact | support@yulersvp.com (placeholder; set `SUPPORT_EMAIL`) |
| Use case | Account notifications / mixed: party-invitation notifications the recipient opted in to: a sign-up confirmation, a party-day reminder, and Secret Santa match and reminder texts |
| Who receives texts | Only invitation recipients who opt in themselves on their invitation page. Hosts cannot opt guests in; numbers hosts save in Contacts are never texted by the platform (the host's "Text" button opens the host's own phone app). |
| Message frequency | Varies; up to 6 messages per event |
| Opt-out keywords | STOP, STOPALL, UNSUBSCRIBE, CANCEL, END, QUIT, REVOKE, OPTOUT (and plain-language requests like "please stop texting me") |
| Opt-in keywords | START, UNSTOP, YES (resubscribe after STOP) |
| Help keywords | HELP, INFO |
| Embedded links | Yes: the recipient's own invitation link on www.yulersvp.com (no URL shorteners) |
| Embedded phone numbers | No |
| Age-gated / lending / affiliate content | No |
| Data sharing | "No mobile information will be shared with third parties or affiliates for marketing or promotional purposes. All the above categories exclude text messaging originator opt-in data and consent; this information won't be shared with any third parties." (verbatim on /privacy) |
| Destinations | US and Canada (+1) only; the opt-in form rejects other numbers |

## URLs for the registration

| What | URL |
| --- | --- |
| Opt-in location (call to action) | `https://www.yulersvp.com/invite/<private token>`: each guest's invitation page, "Want a text reminder?" box below the RSVP form. Provide Twilio a screenshot (`screens-v6.1/sms-opt-in-for-twilio.png`) since the page is private per guest. |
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
Text me about this party: a sign-up confirmation, a party-day reminder, and Secret Santa match and reminder texts if I join. YuleRSVP will send up to 6 messages per event. Consent isn't required to RSVP. Message and data rates may apply. Reply STOP to opt out, HELP for help.
```
(275 characters)

   Rendered as: *"… Reply STOP to opt out, HELP for help. See YuleRSVP SMS Terms and Privacy Policy."*
4. The "Text me reminders" button stays disabled until the box is ticked and a number is entered. RSVPing never requires it.
5. On submit, the server stores the number (E.164), the opt-in time (`sms_opt_in_at`) and the wording version, removes the number from the opt-out list (it was a fresh, explicit opt-in), and sends one confirmation (at most 3 confirmations per invitation, ever).

## Sample messages (verbatim)

**1. Opt-in confirmation**
```
YuleRSVP: You're signed up for texts about Daniel's party: a party-day reminder and, if you join the Secret Santa, your match and a reminder. Up to 6 messages per event. Message and data rates may apply. Reply HELP for help, STOP to opt out.
```
(241 characters)

**2. Party-day reminder, virtual guest**
```
YuleRSVP: Today's the day! The Christmas party starts at 6:00 PM EST. The video room opens 30 min early: https://www.yulersvp.com/invite/Xk2p9QwErTy7uIoPaSdF Reply STOP to opt out.
```
(180 characters)

**3. Party-day reminder, in-person guest**
```
YuleRSVP: Today's the day! The Christmas party starts at 6:00 PM EST. Details: https://www.yulersvp.com/invite/Xk2p9QwErTy7uIoPaSdF Reply STOP to opt out.
```
(154 characters)

**4. Secret Santa match (only guests who joined the Secret Santa)**
```
YuleRSVP: Hi Rose! You're Secret Santa for Ben Carter at the Christmas party. Budget up to $30. Wishlist: Cozy socks, A good mystery novel. Details: https://www.yulersvp.com/invite/Xk2p9QwErTy7uIoPaSdF
Reply STOP to opt out.
```
(224 characters)

With a far-away recipient who shared a mailing address:
```
YuleRSVP: Hi Rose! You're Secret Santa for Ben Carter at the Christmas party. Budget up to $30. Wishlist: Cozy socks, A good mystery novel. They're joining from afar: their mailing address is on your invitation. Details: https://www.yulersvp.com/invite/Xk2p9QwErTy7uIoPaSdF
Reply STOP to opt out.
```
(296 characters)

**5. Secret Santa reminder (a few days before)**
```
YuleRSVP: Reminder: the Christmas party is coming up. Your Secret Santa gift is for Ben Carter. Budget up to $30. Wishlist: Cozy socks, A good mystery novel. Details: https://www.yulersvp.com/invite/Xk2p9QwErTy7uIoPaSdF
Reply STOP to opt out.
```
(242 characters)

## Keyword replies (verbatim)

**HELP / INFO**
```
YuleRSVP: Texts about party invitations you signed up for. Help: https://www.yulersvp.com/sms-terms or support@yulersvp.com. Message and data rates may apply. Reply STOP to opt out.
```
(181 characters)

**STOP and other standard opt-out keywords.** The app records the opt-out and sends no reply of its own (Twilio Advanced Opt-Out sends the one confirmation; keep it on and customize its STOP reply to the text below). For plain-language revocations Twilio doesn't recognize ("please stop texting me"), the app records the opt-out and replies with this same text:
```
YuleRSVP: You're unsubscribed and won't get more texts. Reply START to resubscribe.
```
(83 characters)

**START / UNSTOP**
```
YuleRSVP: You're resubscribed to party texts, up to 6 messages per event. Message and data rates may apply. Reply HELP for help, STOP to opt out.
```
(145 characters)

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

> YuleRSVP is a party-invitation website. Hosts send guests a private invitation link. Guests who choose to opt in on their invitation page receive texts about that one event: a sign-up confirmation, a reminder on the day of the party (with the video-room link for virtual guests), and, if they joined the gift exchange, their Secret Santa match and a reminder. Up to 6 messages per event. No marketing. US and Canada only.

## Toll-free verification: suggested answers

| Form field | Answer |
| --- | --- |
| Business name / website | YuleRSVP (Daniel Lamontagne) · https://www.yulersvp.com |
| Use case category | Notifications / Events (party-invitation reminders), no marketing |
| Monthly volume | Under 1,000 (adjust to your expectation) |
| Opt-in type | Web form (checkbox on the guest's own invitation page) |
| Opt-in image / URL | `screens-v6.1/sms-opt-in-for-twilio.png` (the page is private per guest, so provide the screenshot) |
| Sample messages | Messages 1 to 5 above |
| Privacy policy / Terms | https://www.yulersvp.com/privacy · https://www.yulersvp.com/terms · https://www.yulersvp.com/sms-terms |
| Additional information | Consent is optional and unchecked by default; hosts cannot add guests; STOP/HELP are handled; US and Canada only |

## Environment

`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` (a toll-free number such as `+18885550142`) or `TWILIO_MESSAGING_SERVICE_SID` (a Messaging Service containing it), `CRON_SECRET` (also required by the webhook), optional `TWILIO_WEBHOOK_URL`, `SMS_KEYWORD_REPLIES`, `SUPPORT_EMAIL`.
