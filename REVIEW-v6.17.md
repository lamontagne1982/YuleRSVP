# v6.17 review: wording options and decisions

## 1. The "this is a walkthrough" opener (shown on every demo's title page, and its first sentence is on the branded intro card)

| | Wording | Why |
|---|---|---|
| **A (used)** | "Take a little walk through a YuleRSVP party. Tap along. Nothing here is real, and nothing gets sent." | Daniel's own phrasing. Three short sentences. Says what to do (tap along), and answers the two worries (is this real? will it email someone?). |
| B | "Come on in and look around. This is a pretend party, so poke at anything you like. Nothing is real, and nothing gets sent." | Cozier, but "pretend party" can read as childish to a host planning a real one, and "poke at anything" invites clicks the tour blocks. |
| C | "Welcome to a little make-believe party. Tap along at your own pace. No one will get an email, and nothing is saved." | Very reassuring, but "no one will get an email" plants the idea of email before the visitor has thought of it. |

Favorite: **A**. It is the shortest, it uses the same "tap" verb as the badge and the prompts, and "Nothing here is real, and nothing gets sent" is the sentence a nervous visitor needs.

## 2. The persistent badge (a quiet line inside the top bar, under the controls, never over a page or a face)

| | Wording |
|---|---|
| **A (used)** | "Just a walkthrough · tap anything" |
| B | "A pretend party · nothing is sent" |
| C | "A little walkthrough · tap along" |

Favorite: **A**. It repeats the opener's promise in five words and the second half ("tap anything") tells people it is safe to try the buttons. B's "nothing is sent" is useful but a negative to read on every screen. C is sweet but says less.

The badge is its own 22 px row inside the bar, so the bar is 74 px tall at every width (it was 52). Pages start below it, so it cannot cover a face or a caption.

## 3. Form hints

Exact sentence: "This is just the walkthrough, so type anything (or nothing) and tap Continue." On a screen whose button is not called Continue, the last word is that button's name ("tap Sign in", "tap Create card", "tap Join texts", "tap Send my reply", "tap Make the group", "tap Load recipe"). Reason: telling someone to tap a button that is not on the screen is worse than varying one word. The sentence is the same everywhere else.
The store checkout is a copy-and-paste lesson (the boxes are filled by the Copy buttons), so its hint says so instead: "This is just the walkthrough, so nothing here is real. Tap Copy beside a line above to fill its box, then Place order."

## 4. Decisions worth a second look

- **Hero button.** "See how it works" (a link down the page) became "Take a little tour". The top nav still has "How it works" on screens 768 px and wider. If you want both on the hero, say so.
- **Signed-out nav.** The sign-in-side buttons now start with "Take a little tour" (hidden under 640 px, where the hero button is the only link, so the header does not crowd).
- **Signed-in detection** is only a wording hint: the demo looks for the Auth cookie that the app already sets (`sb-…-auth-token`). It makes no request. Signed-in visitors keep Replay / Done; signed-out visitors get Replay / Make your free card, and "Back to the tour" as a quiet third.
- **Old addresses.** /tour/send-an-invitation still opens the whole walkthrough. /tour/send-an-invitation?part=<id> forwards to /tour/<id>.
- **Preview pictures** are built from `lib/tour/public-demos.ts` only (no database, no visitor data). The origin in the tags is NEXT_PUBLIC_SITE_URL (else https://www.yulersvp.com).

## Guest-list filter (added in 6.17)

- **Can the data tell in person from virtual?** Yes. `responses.attend_mode` (in_person | virtual) is stored with an accepted reply, so there is no migration. Older accepted replies with no mode already count as in person everywhere (`attendanceFrom`), and the filter follows that.
- **Words:** In person · By video or phone · Can't make it · Haven't answered · Everyone. "Maybe" appears only when an older reply used it, so the chips always add up to everyone.
- **Everyone** has no number (it would just repeat the total); the others show live counts. A chip with 0 stays visible but quieter, so the row doesn't jump around.
- **Why server-side links, not a client filter:** each chip is a link to ?show=..., so it can be shared and survives a reload, and the page never sends rows the host didn't ask to see on screen. `scroll={false}`, so the page doesn't jump.
- **Tour step:** left out on purpose (see TOUR.md, v6.17).
