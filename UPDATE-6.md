# YuleRSVP update 6

Invite types, card categories and birthday cards, opening effects, a bigger and cozier video room, texting that's ready for carrier (A2P 10DLC) review, privacy and legal pages, and a first-run tour.

## What changed

**Invite types (who gets what kind of invitation)**
- Each card has its own **invite types**, edited in "Who's invited to what" on card create and edit. A type can include: **In person** (sees the address), **Virtual room**, **Grab bag** and **Secret Santa**, plus an optional note for that group ("Park on Maple St"). Presets are "In person + virtual backup", "Virtual only" and "Virtual only + Secret Santa". One type is the default.
- Every guest is assigned a type (in the guest list, on create, and on the card page's groups panel, which shows headcounts per type).
- **Virtual-only guests never receive the address.** The server leaves it out of their invitation data, not just the screen. Their page says "Joining by video. The host is also gathering in person; your invitation is for the video room."
- In-person guests see the address and a "Can't travel? Switch to the video room any time" backup.
- Online-only parties show a clean "Where: online" panel, and Secret Santa guests far away can add a **private mailing address** that only their Secret Santa sees.
- Guest RSVP choices match the type. The video room refuses tokens to guests whose type doesn't include it.
- The invite page opens with "Your invitation · {type}" and chips: In person / Virtual / Grab bag / Secret Santa.
- "Preview as" in the card form shows each type's invitation.

**Categories and designs**
- Christmas, Birthday, New Year's, Hanukkah, Thanksgiving/Friendsgiving and General, each with its own colors. There are 24 designs in all, including 6 new Christmas and 6 birthday designs.
- Birthday cards have an honoree name and age. The Santa tracker appears on Christmas cards only.

**Opening effects**
- Snow, sparkles, confetti, gold dust, petals, balloons or none. You can set the intensity, use **Preview opening** in the form, and add an optional chime (off by default). The effects respect "reduce motion".

**Video room (built for 50+)**
- Gallery view with pages (6 on phones, 9 on tablets, 16 on desktops) and a speaker view with a filmstrip. The active speaker is highlighted.
- Raise hand (the host can lower it), reactions, chat with an unread badge, and a People panel with search and per-person mute, lower-hand and spotlight.
- The host can mute everyone, spotlight someone, and lock the room.
- Name tags show the relation or city ("Grandma · Tampa"), set by the server.
- **Party cam:** a laptop or tablet at the party joins as "Party cam" with the rear camera and is shown big.
- The lobby shows when the room opens and closes. adaptiveStream, dynacast and simulcast are on. No third-party branding.

**Logistics**
- Party-day plan on the card page: room hours in the party's time zone, party-cam tips, time zones, and what happens when plans change.
- Guests see "That's 4:00 PM your time (Denver)". A notice appears when a reply doesn't match the guest's type.

**Texting (Twilio, A2P 10DLC)**
- Automated texts go **only** to guests who tick the (unchecked) "Text me about this party" box on their invitation. The consent text, its time and its version are stored.
- STOP / START / HELP are handled at `/api/twilio/inbound` (signature checked).
- Supports `TWILIO_MESSAGING_SERVICE_SID`.
- Host texting still uses your phone (sms: links).
- See `sms-compliance.md` for the campaign registration text.

**Privacy and compliance**
- `/privacy`, `/terms` (13+) and `/sms-terms`, marked "Draft for legal review".
- Sign-up asks for 13+ and agreement.
- Guests get `/optout/<token>` (email unsubscribe, texts off, erase my details). Every email has an unsubscribe link, and opt-outs are checked before sending.
- **Delete account** is in Account.

**Tour:** a 5-step first-run walkthrough (skippable, replay from Account), plus "How this works" tips for guests.

## Packages
No new packages since update 5.

## SQL (Supabase → SQL Editor), in order
1. `migrations/002_v4.sql` (skip if already run)
2. `migrations/003_v5.sql` (skip if already run)
3. `migrations/004_v6.sql`

`004` refuses to run until 002 and 003 are done, and changes nothing when it refuses. It is safe to run again. Existing cards get one default type that matches what they offer today ("In person + virtual backup", "In person" or "Virtual"), and every guest is assigned to it, so nothing changes for current guests. `schema.sql` is the combined end state, for a brand-new database.

## Vercel → Settings → Environment Variables
- `NEXT_PUBLIC_SITE_URL=https://www.yulersvp.com`
- Video: `NEXT_PUBLIC_LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
- Texting: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID` (or `TWILIO_FROM_NUMBER`)
- Optional:
  - `TWILIO_WEBHOOK_URL=https://www.yulersvp.com/api/twilio/inbound`
  - `SMS_KEYWORD_REPLIES=app|twilio`
  - `SUPPORT_EMAIL`

Redeploy after changing these.

## Twilio
In the Messaging Service, under Integration → incoming messages, choose "Send a webhook" and enter `https://www.yulersvp.com/api/twilio/inbound` (POST). Register the A2P campaign using `sms-compliance.md`.
