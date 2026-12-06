# YuleRSVP update 6.1

Host names in emails, a redesigned invitation email, no more Apple Mail pop-ups, the Twilio compliance fixes, and toll-free texting.

## What changed

**1. The host's name, not their email address**
- Invitation emails now say who invited you by name. The name is the profile display name, then the username, then the first word of the sign-up name. If there is none, they say "Someone who loves you". A raw email address is never used.
- From is `"Daniel via YuleRSVP" <invites@yulersvp.com>` (the address still comes from `EMAIL_FROM`). Reply-To is the host's own email, so replies reach them. The name is in the subject and body too: "Daniel invited you to the Christmas party".
- If the host has no display name, the card page shows "Add your name before you send" with a Set my name button, and the send-all dialog repeats it.
- Guests never see an email address where a host name belongs: invite pages, texts and opt-out pages drop any "host name" that looks like an email.
- Secret Santa emails also come from "Daniel via YuleRSVP".

**2. A better invitation email** (`lib/email/invitation-email.ts`, HTML + text)
- Table layout with inline styles, a bulletproof button (Outlook gets a VML one), and a preheader.
  - Dark mode: Apple Mail and Outlook.com switch to a dark card, and other clients get light colors that survive their own dark mode.
- Header art in the category's colors (Christmas, Birthday, New Year's, Hanukkah, Thanksgiving, General).
- Grammar:
  - "Daniel invited you to the Christmas party", "…to Maya's 7th birthday", "…to Friendsgiving".
  - Group names greet as "Hi there," ("The Okafors").
  - "Someone who loves you invited you to…" when the host has no name.
- Then:
  - the host's note;
  - When, with the time zone ("6:00 PM – 10:00 PM EST · New York time");
  - Where with an "Open in Maps" link, or "By video" for virtual guests;
  - Good to know;
  - a big **Open your invitation** button.
- An invite-type line: "You're invited in person. If you can't make the trip, you can join by video instead.", "You're invited to join by video. No travel needed.", and so on. Virtual-only guests still never get the address in the HTML or the text.
- No raw URL appears in the HTML. There's a small "Button not working? Open it here." fallback. The plain-text version still has the full link.
- Copy cleaned up across the Secret Santa emails and texts. They use the party's name ("Your Secret Santa match for the Christmas party"), the "Ho ho ho" is gone, and a fixed "3 days" became "is coming up". The party-day text reads "The Christmas party starts at 6:00 PM EST."

**3. No more Apple Mail**
- The mailto "Email" segment is gone from every guest row (Copy · Open · Text remain). **Send invite** (per guest) and the new **Send invites to all (N)** in a "Ready to send?" panel are the only email path, and they say who the email comes from.

**4. Compliance fixes (Twilio review)**
- `/privacy` now says: "No mobile information will be shared with third parties or affiliates for marketing or promotional purposes. All the above categories exclude text messaging originator opt-in data and consent; this information won't be shared with any third parties." It also states up to 6 messages per event, "Message and data rates may apply", and STOP/HELP.
- `/terms` has a "Text messages and privacy" section pointing to `/sms-terms` and `/privacy`.
- The checkbox, confirmation text and `/sms-terms` now list only the texts that are actually sent: a sign-up confirmation, a party-day reminder, and Secret Santa match and reminder texts. "RSVP confirmations/updates" is gone.
- The consent version is now `sms-v2-2026-12`. New opt-ins store it. Older opt-ins keep `sms-v1-2026-12`.
- `sms-compliance.md` is in sync (wording, samples, character counts), with toll-free verification answers.

**5. Toll-free ready**
- `TWILIO_FROM_NUMBER` can be a toll-free number in any common format (`+18885550142`, `(888) 555-0142`, `1-888-555-0142`), or a Messaging Service (`MG…`) that contains it. The Messaging Service wins if both are set. Nothing in the app assumes 10DLC.
- Texts go only to US and Canadian numbers (+1), which is all a toll-free or 10DLC sender can reach. The opt-in form says so if someone enters another country's number.
- Set the number's incoming-message webhook (or the Messaging Service's) to `https://www.yulersvp.com/api/twilio/inbound`. Don't send until the toll-free verification is approved.

## Packages
None.

## SQL
None. No new migration.

## Environment variables
None new. `TWILIO_FROM_NUMBER` just takes the toll-free number. Redeploy after you change it.
Make sure `NEXT_PUBLIC_SITE_URL` is `https://www.yulersvp.com` so the header art loads in the email.
