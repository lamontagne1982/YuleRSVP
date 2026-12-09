# YuleRSVP v6.7: everything left from the plan

Built on v6.6. Install the same way as before: copy these files over your project, then:

1. **No new packages.** (`npm install` is still a good habit after copying.)
2. In Supabase **SQL Editor**, run `migrations/010_v6.7.sql` (after 009). It is safe to run
   more than once. If 009 is missing it stops with "YuleRSVP: run migrations/009_v6.6.sql
   first, then run this file again." `schema.sql` (fresh installs) already includes it.
3. **No new required settings.** `GIFT_V2=true` stays as it is. The shopping-link settings
   below are optional and stay **off** unless you add `AFFILIATE_ENABLED=true`.
4. Redeploy (`npm run build`, then push).

Until 010 runs, the site keeps working exactly like v6.6: every new part hides itself
(no contact groups, rooms, tips, morning email or "Ask to join"), and no page errors.
Nothing changes in `.env.local`. The service role key is still not used anywhere.
The four registered texts and the text opt-in checkbox wording are unchanged
(`lib/messaging/sms-copy.ts` and `app/invite/[token]/sms-opt-in.tsx` are byte-for-byte
the same as v6.5). All new messages are email only.

## 1. Quick starts (new card)

"Start from" at the top of **New card**: Family Christmas, Team holiday party (online),
Office party (in person), Family near and far, Family reunion, Start from scratch. One tap
fills the design, wording, joining, video room and gift settings. Dates are left blank on
purpose. Everything can be changed before saving. The tour ends on the matching one.

## 2. Contact groups

- **Contacts** page: group chips across the top (All, Family, Work friends...), **New group**,
  rename, delete, and a default way to join (In person / Online / Either).
- A group can be marked **a household** (people who live together).
- **Quick add** chips in the guest picker (new card and Add guests): one tap ticks the whole
  group. A "Last party's guests" chip appears when you have hosted before.
- Guests added from a group get that group's default way to join.
- Gift exchange: "You have 2 household groups in your guest list. **Use them here**" turns them
  into "Couples and households" so they don't draw each other.

## 3. Gift exchange additions (with `GIFT_V2=true`)

- **Fix a match** (after names are drawn): **Add someone late** or **Take someone out**.
  Only the people affected get a new match (one or two people), by email. Nobody else changes.
- **Ask to join**: after the join-by date, a guest who didn't join sees "Ask to join". The host
  gets an email and an "Asked to join" box in the gift panel with **Approve** / **Say no**.
  Approving uses the same "add someone late" re-pairing.
- **Activity**: names drawn, matches sent, everyone has a gift, someone added late or taken
  out, and join requests now show in the card's Activity list.

## 4. Party-morning email

New checkbox under the video room: "Email online guests the morning of the party" (on by
default, and turned on for existing cards). On party day, after 6 AM in the party's time
zone, guests joining online and guests who haven't replied get one short email: "Today:
{party}. Join online at {time}". Sent by the daily cron and also when the host or a guest
opens their page; the database makes sure it goes once. The host's Today card shows how many
went out. Never a text.

## 5. Video room

- **Share in the room** row on the card page: add a recipe, photos, slides or a link ahead of
  time.
- **Breakout rooms**: "Set up rooms" on the card page. Suggestions (Kids' room, Cooking room,
  Grandparents' corner, Santa watch) plus a room per family branch from contact groups with 3
  or more guests on the card. Each room: name, open or closed, "Grown-up recommended", and
  who can join (anyone, or only chosen guests). In the room, a **Rooms** button lists the main
  room and each breakout room with how many people are in it, and **Join**. Inside a breakout,
  a bar shows the room and **Back to main room**. The host can **Bring everyone back** (a
  20-second countdown with one "Stay 1 more minute") or **Ask to return** (no timer), open or
  close rooms, and add a room on the spot. The Family reunion quick start creates the
  suggested rooms for you.
- **Santa tracker panel** (Christmas cards): from **Share**, the host shows Santa's sleigh to
  everyone on the same map, or starts a 1- or 5-minute countdown to takeoff. Guests can close
  it for themselves; "Stop sharing" closes it for everyone. Before Christmas Eve it runs a
  practice flight.
- **Cook together**: any shared recipe with steps gets a gold "Cook together" button. Big
  steps, everyone follows the host's step (or goes at their own pace), ingredient ticks,
  shared timers with a chime, and the screen stays awake.

## 6. Smaller Texts section, tips and tour

- **Texts**: only guests who chose texts get a row. Everyone else is summed up in one plain
  line each (not chosen yet, unsubscribed, removed). Wording of the texts is unchanged.
- **Tip cards** for first-time hosts (video room, adding guests, gift exchange, contacts), each
  with "Got it" (remembered on the profile, not a cookie).
- **Tour**: starts with "What are you planning?" (a family holiday, a reunion near and far,
  cooking together, kids and Santa, a gift exchange, or just show me around), at most five
  steps, and ends with a button that opens the matching quick start.

## 7. Reunion occasion

New "Reunion" occasion with the **Family tree** design (card art and email image
`public/email/family-tree.jpg`).

## 8. Home page

New headline "Bring everyone to the table.", sections for cooking together, reunions, Santa
and gift exchanges with small "Coming soon" chips for parts not built yet (recipe from a web
link, assigning people to rooms ahead of time, "Santa is over your city" callouts), new FAQ
answers ("Do my guests need an app?", "Is the video room free?"). **Please check** the
"Is the video room free?" answer ("Yes... at no cost") matches your LiveKit plan.

## 9. Shopping links (built, **off**)

Off unless `AFFILIATE_ENABLED` is exactly `true`. With it off, nothing shows anywhere and the
`/go/...` links just go to the home page.

When on: the person shopping (only them, on the invitation page after the reveal) sees
"Find it on ..." buttons for gift ideas on the wish list, or a few ideas within the spending
limit when there is no wish list. Each is marked "(paid link)", with a disclosure box and
Amazon's required sentence. Links go to a search for the idea, never a product, and carry
nothing about the guest (the only sub-id is the word "wishlist"). Never in emails, texts or
link previews. Amazon links are direct (Amazon forbids redirects); others go through
`/go/<partner>/<idea>`, which only accepts known partners and ideas. Clicks are counted (no
personal data). Terms and Privacy get a "Shopping links" section only when it is on.

Optional settings (each partner shows only when its setting is valid):

| Setting | What it is |
|---|---|
| `AFFILIATE_ENABLED` | `true` to turn shopping links on. Leave unset for off. |
| `AMAZON_ASSOCIATE_TAG` | Your Amazon Associates tag, e.g. `yulersvp-20` |
| `GOLDBELLY_LINK_TEMPLATE` | Your network's link, `https://...` containing `{url}` (and optionally `{subid}`) |
| `UNCOMMON_GOODS_LINK_TEMPLATE` | Same format |
| `ETSY_LINK_TEMPLATE` | Same format |
| `TARGET_LINK_TEMPLATE` | Same format |
| `BOOKSHOP_AFFILIATE_ID` | Your Bookshop.org affiliate id (links to `bookshop.org/search?keywords=...&affiliate=<id>`; please confirm this format with Bookshop) |

Terms and Privacy are built ahead of time, so redeploy after changing these settings (Vercel
needs a redeploy for any setting change anyway).

## Database (010)

New: `contact_groups`, `contact_group_members`, `cards.party_morning_email`,
`profiles.tips_seen`, gift join requests, gift activity, `live_breakouts` (with a guard so
only the card's owner manages rooms, and a narrow function that tells a guest which rooms they
may join), `affiliate_clicks` (partner, idea, day, count; nothing else), and functions for
add late / take out / ask to join / approve. The daily send function now also handles the
party-morning email. All behind row-level security; guests use narrow token functions.
Tested: upgrade from 009, fresh install from `schema.sql`, running it twice, and stopping
cleanly when 009 is missing.

## Not built in v6.7

- "Pass the spoon" in Cook together, and a sleigh-bell sound for the countdown.
- A Santa moment on the guest's invitation on December 24.
- A Rooms list inside the host's People panel, and renaming rooms from inside the video room
  (rename on the card page; add, open and close work in the room).
- The "Coming soon" items on the home page.

## Known limits

- Room head counts come from the video service and can lag a few seconds.
- Shared items (recipes, slides) are per party, so every room sees the same list; what's open
  and the cook step are per room.
- Quick starts leave dates blank; the join-by date then defaults to 7 days before (at the
  party) or 14 (by mail).
- The party-morning email waits until 6 AM in the party's time zone; with the 14:00 UTC cron
  that is at the latest 9 AM Eastern / 6 AM Pacific, or earlier if someone opens a page.
- Shopping click counts can be inflated by anyone hitting the link (counts only, no personal
  data).
