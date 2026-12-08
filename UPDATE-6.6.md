# YuleRSVP v6.6 (part 1): simpler joining, a "Next step" bar, party-day cards, gift exchange v2

Built on v6.5. Install the same way as before: copy these files over your project, then:

1. **No new packages.** (`npm install` is still a good habit after copying.)
2. In Supabase **SQL Editor**, run `migrations/009_v6.6.sql` (after 008). It is safe to
   run more than once. If 008 is missing it stops with "YuleRSVP: run
   migrations/008_v6.5.sql first, then run this file again." `schema.sql` (fresh installs)
   already includes it.
3. In Vercel, **Settings > Environment Variables**, add `GIFT_V2` = `true` (Production and
   Preview). Turn it on only after step 2. Leave it unset to keep the v6.5 gift exchange.
   `CRON_SECRET` is already set from earlier releases; the daily job uses it.
4. Redeploy (`npm run build`, then push).

Nothing else changes in `.env.local`, and it stays out of git (`.gitignore` has `.env*`).
The service role key is not used anywhere in the app.

## Cookies: no banner needed

YuleRSVP sets **only the essential sign-in cookies** (Supabase's `sb-…-auth-token`, for
hosts who are signed in). There are **no third-party, advertising, analytics or tracking
cookies**, so no cookie banner is needed. v6.6 adds no cookies: "Later" on the name prompt
is saved on the host's profile, and the party-day checklist ticks stay in that browser's
local storage. The screenshot test checks that the only cookie present is the sign-in one.

## 1. One plain choice per guest: In person / Online / Either

- New cards get three built-in choices instead of "invite types". Hosts pick one when they
  add guests ("How can they join?") and can change it next to each name ("Can join:").
  - **In person**: comes to the party, sees the address.
  - **Online**: joins by video, never sees the address.
  - **Either**: can come in person or join online; sees the address. New guests start here.
- The choice only appears when the card has both a place and a video room.
- Edit card has two optional notes instead of the invite-type editor: "Note for guests coming
  in person" (shown to In person and Either) and "Note for guests joining online".
- The card page shows **How your guests can join** with counts for each choice.
- **Existing cards:** 009 converts cards that only used the default type ("simple" cards).
  Cards with custom groups keep the old "Who's invited to what" panel, plus an offer:
  "Use the simpler setup". Each guest gets the closest choice. **Switch back** is available
  for 30 days. The old groups are kept, hidden, during that time.
- Guests see "You're invited to come in person, or join online if plans change." and
  "Joining online" wording, plus "You can change this any time, even on the day."

## 2. "Next step" bar (card page)

One cream bar under the card title with one sentence and one button: add guests, add your
name, send invitations, remind guests who haven't replied, send the drawn names, or fix a gift
exchange problem. The bar also says "Tomorrow! Test your camera and microphone." and gives
gift join-by countdowns. On party day the Today card replaces it.

## 3. Party-day Today cards

- **Host** (card page, party day only): when it starts, who's coming how, a big **Open the room
  now** button, and a short checklist (test camera, reminder texts, gift exchange) whose ticks
  are remembered in that browser.
- **Guest** (invitation page, party day only): online guests get a big **Join the video room**
  button (and when it opens); in-person guests get the time, the address with a Maps link, and
  "Join online instead" if plans change.

## 4. Gift exchange v2 (turn on with `GIFT_V2=true`)

Works for coworkers or family, in person or by mail.

- **Settings (card form):** spending limit (shown to everyone), how gifts change hands (At the
  party / By mail / Some of each), **Join by** date (defaults: 7 days before the party for "at
  the party", 14 for mail; it warns when there's too little time to shop), who's in (guests
  choose, or everyone who says yes), draw automatically (on by default), "Let me look before
  names go out", and wish lists.
- **Join-by date shows** on the invitation page (above the reply buttons), in the invitation
  email (a "Secret Santa" box, the inbox preview line and the line under the button), and in
  the shared link's preview (title text, a gold ribbon on the image, and the link page). It is
  **not** in any text message.
- **Automatic draw:** the morning after the join-by date, by the daily cron
  (`/api/cron/gift-reminders`, 14:00 UTC = 9 AM Eastern) and also when the host or a guest opens
  their page, whichever comes first (the database makes sure it only happens once).
  Everyone gets a private match email right away, unless the host chose to look first.
- **Fast start (beats Elfster's core flow):** "Add people" in the gift panel: tick guests
  already on the card, or type names, one per line (with an email after a comma). Typed people
  are saved to your contacts, added to the card and put straight into the exchange.
- **Exclusions:** "Couples and households": pick two or more people who shouldn't draw each
  other. A live message says "This works" or explains why it can't (one group more than half
  the people). The draw tries random rings, then a guaranteed household-safe layout.
- **One-tap redraw:** while names are held, **Draw again** reshuffles instantly and **Send the
  matches** sends them. After matches go out, **Start over** stays available (with a clear
  warning) for real mistakes.
- **Leave someone out:** "Leave out of the Secret Santa" on a guest row.
- **Anonymous questions:** a Santa can ask their giftee ("What size are you?") and the giftee
  can ask their Santa, on the invitation page. The other person gets an email notice with a link
  to their invitation. The giftee never learns who their Santa is. No new text message.
- **Wish lists:** idea chips grouped by the spending limit (37 ideas in 6 groups) plus an
  "Other" box, up to 15 wishes, saved automatically.
- **Progress after matches go out:** "2 of 4 have their gift ready" and who's still shopping;
  guests tap "I've got my gift" (or "I've mailed my gift") and "It arrived. Thank you!".
- **Emails (email only):** join reminder (from 3 days before the join-by date, once per guest;
  the host can also send "Remind them by email" once a day), the match email, a shopping nudge
  (7 to 3 days before the party), a reminder 2 days before, and a short note to the host after an
  automatic draw (sent, held for review, too few people, or households problem).
- Mailing addresses for mail exchanges are deleted 30 days after the party.
- Cards without a join-by date keep working exactly as before. Their gift panel says "Want
  names drawn automatically? Set a join-by date."
- Affiliate shopping links are **not** built; an `AFFILIATE_ENABLED` hook exists and stays off.

## 5. Name prompt: "Later"

The dashboard's "What should guests call you?" box has **Later**. It hides the box on the
dashboard for 14 days (saved on the profile, not a cookie). Sending or copying an invitation
still asks for the name first, as in v6.5.

## Never changed

- The 4 registered SMS message texts and the text opt-in checkbox wording (byte-for-byte the
  same files as v6.5: `lib/messaging/sms-copy.ts`, `lib/messaging/host-sms.ts`,
  `app/invite/[token]/sms-opt-in.tsx`).
- The v6.4/v6.5 look: no tabs, no compressed dashboards, no new acronyms.

## Deferred (not in part 1)

- Gift events in the card's Activity feed.
- Quick-start presets ("Office swap", "Family by mail").
- Making the Texts section smaller.
- A party-morning email, and a host Today-card item for it.
- "Add someone late" after names are drawn, and "Take someone out" with automatic re-pairing
  (today: **Start over**).
- "Ask to join" requests for people not on the card.
- A join checkbox inside the reply form (the callout above the reply plus the "I'm in" switch
  in the gift section do this job).
- A "Share in the room" row on the Today card.
- Out of scope as asked: contact groups, reunion theme, Santa tracker changes, home page copy,
  tour, breakout rooms, cook-together.

## Files

New: `migrations/009_v6.6.sql`, `UPDATE-6.6.md`, `lib/joining.ts`, `lib/joining-server.ts`,
`lib/gift-v2.ts`, `lib/gift-ideas.ts`, `lib/next-step.ts`, `lib/share-gift.ts`,
`lib/messaging/gift-v2-messages.ts`, `lib/messaging/gift-sends.ts`,
`app/cards/[id]/gift-actions.ts`, `app/invite/[token]/{gift-callout,gift-v2-extras,wish-chips}.tsx`,
`components/{next-step-bar,today-card,joining-panel,gift-host-panel-v2,gift-v2-forms,gift-v2-settings,gift-exclude-button}.tsx`.
Changed: card page, card form, card actions, invite page and gift section, RSVP form, invite
summary, invitation email, link preview (page + image), cron route, gift emails, dashboard,
name prompt, account actions, live room wording, types, `.env.example`, README, `schema.sql`.
