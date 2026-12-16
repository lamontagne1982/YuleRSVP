# YuleRSVP guided tours

A guided, clickable walkthrough of the app that runs entirely in the browser.
Nothing is sent or saved, and there's no real sign-in.

- The whole walkthrough: https://www.yulersvp.com/tour/send-an-invitation ("Plan a party, start to finish", about 7 minutes)
- A refresher: https://www.yulersvp.com/tour/send-an-invitation?part=shop (each part has its own address, listed below)
- All tours and refreshers: https://www.yulersvp.com/tour ("Watch the whole thing" and "Just show me how to…")
- In the app, small **▸ Show me how** links open the matching refresher in a new tab (see "Show me how links").

Visitors press **Start the tour (sound on)** (or **Start without sound**). Each step rings the control to use, shows a
short instruction, and speaks one line. Every line also appears in the subtitle bar, so it works with the sound off.
The top bar shows whose screen you're looking at ("You · the organizer" or "Uncle Joe · your guest"), where you are,
a **Chapters** menu, the **music** menu, and Back, Start over and Sound on/off. "Skip ahead" is in the subtitle bar.

## How it looks

- **The real pages, full width,** at the real breakpoints (1920 monitor, 1440/1280 laptop, phone). Where possible the
  screens use the real components: the card form (with the party format chooser and the reply-by date), the envelope,
  the reply bar, the invitation email, and in v6.11 the shared `GiftAddressConfirm`, `GiftShopView`, `ShipDetails`, `BoughtToggle`, `PartyLights`, `WhosIn` and `MomentCelebration` components.
- **The voice keeps talking** while the visitor scrolls or taps. Only Back, Skip ahead, Start over, the next step and Sound off stop it.
- **The ring stays on its control.** Rings live in page coordinates and scroll with the page. No teleporting: a ring
  only moves to a control on the same screen (`stay`) or after a transition.
- **No jump cuts.** Each step says how we got there (`transition`):
  - `page`: a normal page change on the site (a quick fade, like a page load).
  - `stay`: the same page; the ring moves on and the page scrolls to the next part.
  - `window`: the **same person** switches window: to their email, their phone, a store, or the video call.
    The current window steps back, the new one slides in with its own title bar ("Messages · Family", "Example store ·
    checkout", "YuleRSVP · Video party").
  - `person`: we switch to **another person**. Fade to dark, a caption card, fade in on their screen.
- **Every run opens with a scene-setter.** The whole walkthrough and every refresher start with a caption card that
  says who we're watching and what kind of party it is (the small line under the name), e.g. "Uncle Joe tapped the link
  in the family group text and just replied." · "An in-person party, with a video call for family far away".

## v6.12: one main story (about 7 minutes)

One in-person Christmas party where Uncle Joe joins online, with two forks. **31–34 steps**:
link + Joe online 34, email + Joe online 33, link + in person 32, email + in person 31.

**Forks (v6.12).** Each fork button goes straight into its path and says what's different:
- Fork 1, "Share a link in a group chat" (*One link for everyone. You paste it in your family group text.*) copies the
  link and opens Messages; "Send by email" (*Each guest gets their own private link by email.*) opens the
  check-who-gets-it dialog directly.
- Fork 2, "Uncle Joe joins online" / "comes in person" (each says what you'll see later) sends his reply at once.
- The subtitle bar shows **Your path: …** on every forked step; where they meet again it says "(rejoins here)" and
  the voice says it plainly ("Both ways end up here", "Online or in person, the next part is the same").

| Chapter | # | Step (id) | What happens | How we get there |
| --- | --- | --- | --- | --- |
| **1. Make the card** | 1–7 | start, sign-in, dashboard, design, details, gift, guests | As in v6.11 | scene-setter, then page/stay |
| **2. Invite** | 8 | Two ways to invite (`choose`) | **Fork 1 of 2**, options with a "what's different" line | page |
| *link* | 9 | Paste it in the group chat (`host-chat`) | Link already copied by the fork button; tap, **Paste**, send | window "Messages · Family" |
| | 10 | Uncle Joe taps the link | His phone, same chat | person |
| | 11 | One quick check | /i/<code>: **Continue** | window |
| *email* | 9–10 | Send (`send`), Uncle Joe's inbox | Confirm dialog already open → **Send**; the email | stay · person |
| *both* | 11/12 | What your guest sees | "Both ways end up here." Envelope | page / window |
| | 12/13 | How is Uncle Joe coming? (`joe-reply`) | **Fork 2 of 2**; the pick sends the reply | stay |
| | 13/14 | Texts, if he wants them (`texts`) | The unchanged opt-in box: tick, **Join texts** → "Texts about parties are on". Voice: next time the host can text him the invitation and a party-day reminder (no other texts promised) | stay |
| **3. Secret Santa** | +1 | Join the gift exchange | One tap; "Online or in person, the next part is the same." | stay |
| | +2 | Confirm the address | **Yes, this is right** | stay |
| | +3 | Three wishes (`wish`) | The real catalog: price chips, **More filters** (kind, who it's for, age, sort), 6 at a time, **Show more**; **Add to my list** ×3 | stay |
| **4. Shopping** | +4 | Who am I shopping for? | Unwrap | person "Two days later…" |
| | +5 | Their list, and more ideas (`shop-list`) | Maya's wishes in budget, then **More ideas in your budget** with the same filters; tap one → store | stay |
| | +6 | Checkout (an example store) | Labelled example, **Copy all**, **Place order** | window |
| | +7 | Shopping done | **I bought the gift** | window |
| **5. Check in** | +8 | A week later (`check-dash`) | Dashboard: the card says "4 still need a gift"; click the card | person "A week before the party, Jamie signs in…" |
| | +9 | Remind the ones still shopping (`check-in`) | Card page (nav, "Your cards › Christmas party"): **Remind the 4 still shopping** (email once each) → **Copy a message for your group text** | page |
| | +10 | Paste it in the group text (`group-text`) | Same family thread (last week's invite above): **Paste**, send | window "Messages · Family" |
| | +11 | Add a recipe from a link (`recipe`) | **Load recipe** → tidy preview: one action per step, amounts highlighted, timers; **Share the recipe** | window "YuleRSVP · Christmas party" |
| **6. Party day** | +12 | It's party day (host) | Card page from the dashboard (title shown): countdown, who's in, **Text the party-day reminder to the 2 who opted in** | person "Party day. Jamie signs in and opens the card from the dashboard…" |
| | +13 | Uncle Joe's party day | online: **Join the party** / in person: time and address | person |
| | +14 | The video party (lobby, online only) | **Join now** | window |
| | +15 | Everyone arrives | Phone arrival note (waits for the voice) | page / person |
| | +16 | The gift exchange | Celebration (waits for the voice) | stay |
| | +17 | Where's Santa? | The real 3D globe; Santa over the far side of the world from the party | stay |
| | +18 | Cook together (online only) | Big step with amounts marked; **Ready** | stay |
| | +19 | Everyone ready? (host) | **Next** | person |
| | +20 | All done | **Want to see…** | page |

**Narration cut-off (fixed).** Steps that move on by themselves (arrivals, the celebration) used to fire about 5.6 s
after the screen appeared while the voice only started after the transition, so the line was cut. Now an
event-driven step waits for the line to finish (`waitForVoice`, default for event steps without a prompt), then
moves on half a second later. The walker (`smoke/shots/tour612.js`) fakes speech that lasts as long as the words
take and fails on any line cut off.

## Refreshers ("Just show me how to…")

Listed on **/demo** (nav → Demo) with one sentence and the length, and at the end of the tour.

| ?part= | Title | Steps | Length |
| --- | --- | --- | --- |
| `create-card` | Create a card | 7 | About 1 minute |
| `invite` | Send invitations (email or a group-chat link) | 7 (link) / 6 (email) | About 1 minute |
| `gift-exchange` | Join the gift exchange and make a wish list | 3 | Under a minute |
| `shop` | Find your person and shop | 4 | About 1 minute |
| `check-in` | Check in and remind the ones still shopping | 3 | Under a minute |
| `video-party` | Join the video party (video or phone) | 6 | About 1 minute |
| `cook-together` | Add a recipe and cook together | 3 | Under a minute |
| `online-cooking-party` | Host an online cooking party | 8 | About 2 minutes |

Lengths come from `lib/tour/length.ts` (2.6 spoken words a second plus 4 s per step).

## Show me how links (in the real app)

Small grey "▸ Show me how" links (`components/show-me-how.tsx`), opening in a new tab:
new card page header (create-card), card form "What kind of party?" (online-cooking-party), the card page's Invite link
panel (invite), the guest's Secret Santa box (gift-exchange, or shop once matched), the host's "Who has their gift"
panel (check-in), the guest's party-day panel when joining online (video-party), and the recipe tab of Share (cook-together).

## Background music

`components/tour/music.ts`. Made live with the **Web Audio API**: no recordings, nothing to license (three
original loops on common chord progressions; no existing melodies). Menu in the top bar: **Fireside** (soft pad, the
default), **Snowfall** (music box), **Sleigh bells** (bell plucks and a soft shaker), **Music off**.

- Low volume (gain 0.11), on by default, starts on the first tap (**Start the tour**), as browsers require.
- Independent of the voice: **Sound off** stops the narration only; **Music off** stops the music only.
- Dips to about a third while a line is spoken, back up after; lifts for party-day and the gift exchange (`music: "lift"` on a step).
- Remembered for the visit (sessionStorage `yt-music`), including between refreshers.

## Transition review (v6.11 pass)

Checked every step on the main story (both forks) and all 8 refreshers at 1920, 1440, 1280 and 390 wide:

- Every run and every refresher opens on a scene-setter, never a bare screen.
- Same person moving to their phone, a store, back from the store, their own invitation (host), or the video call:
  window switch with a title bar. Another person: fade with a caption (Uncle Joe's inbox and phone, "Two days later…",
  "Jamie's card page, a week before the party", party day, "Meanwhile, in Jamie's kitchen…").
- Into and out of the sample store and the video call: window switches both ways ("Example store · checkout" →
  "YuleRSVP · Your invitation"; "YuleRSVP · Video party").
- Rings sit on real controls and move only within a screen (stay) or after a transition. The envelope has no ring.

**Awkward branches found, and what we did:**
1. *Joe in person had nothing to do on the video call.* The in-person branch now shows his in-person party-day card
   ("See you at 6:00 PM", the address, "you can still join online"), then fades to Jamie's party cam, and rejoins at the
   gift exchange. His Ready/Need a minute step is skipped; the host's counts step plays for both.
2. *Email path used to follow Aunt Linda, then the Secret Santa followed someone else.* The story now follows Uncle Joe
   on both paths.
3. *The old draw-names steps* no longer fit (instant reveal at 3). Replaced by "he makes three, so his person is ready".
4. *The room step after the lobby* first replayed nothing because the room stays on screen between steps; the room's
   timed moments (arrivals, celebration) now restart per step.
5. *Shop links inside the tour* were swallowed by the tour's link guard; the shop cards carry `data-tour` so the
   sample store opens.

## Where things live

| What | File |
| --- | --- |
| The step schema (all the fields) | `lib/tour/types.ts` |
| The main story, its chapters, forks and refreshers (`PARTS`) | `lib/tour/tours/send-an-invitation.ts` |
| v6.11 screens (gift exchange, store, check-in, party day, lobby, room, recipe) | `components/tour/screens/v611.tsx` |
| Background music | `components/tour/music.ts` |
| Example replies, names and counts | `lib/tour/helpers.ts` |
| List of tours (drives /tour and /tour/<slug>) | `lib/tour/tours/index.ts` |
| The player: top bar, subtitle bar, transitions, voice | `components/tour/tour-player.tsx`, `use-narrator.ts` |
| Rings and the pointing hand | `components/tour/highlight-layer.tsx` |
| The screens | `components/tour/screens/*.tsx` (listed in `screens/index.ts`) |
| Tour styles (rings, transitions, subtitle bar) | `components/tour/tour.css` |
| Pages | `app/tour/page.tsx`, `app/tour/[slug]/page.tsx` |

Screens: `home`, `signIn`, `dashboard` (variants `new`, `replies`, `epilogue`), `newCard`
(the real card form, with the real Secret Santa settings), `cardPage` (variants `created`,
`replies`; includes copies of the Secret Santa panel and the Invite link panel, in
`screens/gift-panel.tsx`), `mail` (the guest's inbox with the real invitation email),
`messages` (a phone's group chat; `props.as` is `host` or `friend`), `shareConfirm` (a copy of
/i/<code>), `guestInvite` (`props.as: "santa"` for the reveal; the gift box is
`screens/guest-gift.tsx` and uses the real gift cards and gift browser from
`components/gift-catalog.tsx`), `finish`.

## Change a spoken line

Open `lib/tour/tours/send-an-invitation.ts`, find the step by its `id` (for example
`id: "dashboard"`) and edit `narration`. Keep lines short and use the real button names. (v6.19: plain, warm sentences, no colons or
semicolons, no "he comes" wording; for the guest the story follows use `guestPronouns(d)` from
`lib/tour/helpers.ts` so Aunt Linda gets "she" and Uncle Joe gets "he".)
Write the name as `Yule R.S.V.P.` so the voice says "Yule" and then the letters; the
subtitle shows "YuleRSVP" automatically. To show different subtitle text, add
`caption: "..."`. A line can be a function of what the visitor typed (see steps 8 and 10).

Other fields on each step:

- `title`: the scene title in the subtitle bar.
- `screen`: `{ id, props, side, place }`. `id` is a screen from `screens/index.ts`, `props`
  its settings (e.g. `{ variant: "replies" }`), `side: "guest"` for the guest chip, `place`
  the address in the top bar (`"mail"` for the inbox).
- `when`: optional `(data) => boolean`; the step is skipped when it returns false.
- `transition`: `{ kind: "page" }` (default), `{ kind: "stay" }`, `{ kind: "window", title }`
  or `{ kind: "person", caption }` (see How it looks).
- `prompt`: the short gold instruction (optional).
- `highlight.targets`: which controls get the ring. Each is a `data-tour="..."` id on the
  screen, a CSS selector (`"textarea[name=greeting]"`, useful on real components), or
  `"frame >> selector"` for something inside an iframe (the email). Add `pointer: true` for
  the hand, or `sequence: true` to walk the ring through several fields in turn
  (`sequenceMs`, default 1500).
- `advanceOn`: what finishes the step. One of
  `{ on: "click", target: "new-card" }`, `{ on: "submit", target: "create-card" }`,
  `{ on: "event", target: "envelope-opened" }`, `{ on: "continue", label: "Finish" }`,
  `{ on: "choice", options }` (buttons in the subtitle bar)
  (a button in the subtitle bar) or `{ on: "auto", afterMs: 800 }`.
- `beats`: later moments in the same step, each with its own ring and prompt (step 7 rings
  Send invites, then Send invites to all, then the confirm button).
- `arrivedVia`: the small "You clicked New card" label as the step opens.

The example values (email, password, greeting, address, contacts) are in `initialData` in
the same file. The date is always the next Saturday at least a week away.

## Add a recorded voice

1. Put the file in `public/tour/audio/`, e.g. `public/tour/audio/dashboard.mp3`.
2. On that step add `audioSrc: "/tour/audio/dashboard.mp3"`.

That step then plays the file instead of the browser voice. The subtitle still shows.

## Add a new tour

1. Copy `lib/tour/tours/send-an-invitation.ts` to `lib/tour/tours/<your-slug>.ts`, rename the
   export, and set `slug`, `title`, `summary`, `length`, `art` and the steps.
2. Add it to `TOURS` in `lib/tour/tours/index.ts`. It shows up on /tour and at /tour/<your-slug>.
3. Need a screen that doesn't exist yet? Make it in `components/tour/screens/` (it receives
   `data`, `update`, `act`, `beat` and `props`; see `screen-props.ts`). Copy the real page's
   markup or reuse its components, give controls `data-tour="..."` ids, call
   `act({ on: "click", target: "..." })` when they're used, list it in `screens/index.ts` and
   give it a background in `SCREEN_BG`. Links inside screens never navigate; add
   `data-tour-exit` to one that should leave the tour.

## Checks

```
npx tsc --noEmit
npx eslint app/tour components/tour lib/tour
npm run build
```

A browser walk of both paths at 1920, 1440, 1280 and 390 wide lives outside the repo
(`smoke/shots/tour610.js` in the build workspace).

## v6.13 changes

- **Branded open and close** (`components/tour/brand.tsx`): a 2.4 s intro card (wordmark plus "Invite. Gift. Gather.",
  **Skip**) before step 1 and on Start over; a 3.6 s sparkle wordmark at the end with a Web Audio chime (`sparkle()` in
  `music.ts`, on the music bus, so Music off silences it; it waits for the voice to finish). `prefers-reduced-motion` shows both without animation.
- **Fork 3: how Joe joins** (`join-way`): the email link, the registered text link, or a landline. Shown only when the party is
  online or in person with an online backup. Text and phone wording come from `lib/messaging/sms-copy.ts` and `lib/tour/dialin.ts`
  (the IVR prompts are copied from `app/api/twilio/voice/route.ts`). The phone path ends with a phone tile in the room.
- **Recipe scene**: `recipe-site` (an example site, "Hearth & Crumb", in a browser window, copy the address) and then `recipe`
  (the three choices, paste, tidy preview, "why it's neat").
- **One side panel**: the recipe opens by itself at the cooking moment; Where's Santa? is a tab in the same panel. Tiles reflow
  beside it (desktop/laptop) or above it (phone); the walker checks no tile overlaps the panel or the caption box.
- Every scene opens on a familiar page (dashboard, card page, inbox, phone) and moves there visibly.
- Lengths: email + online 37 steps, link + online 38, phone 35/36, in person 32/33; about 7 minutes.
- Refreshers (10): create-card 7, invite 8, gift-exchange 3, shop 4, check-in 3, video-party 7, **join-by-phone 3**
  (`?part=join-by-phone`, Grandma Rose dials in), **cook-together 4** (`?part=cook-together`, the page-as-is viewer:
  the host flips and zooms, guests follow), online-cooking-party 9, **easter-bunny 2** (`?part=easter-bunny`).

## v6.15 changes

- **Phone scene** (`phone-dial`, `PhoneDialScreen` in `screens/v613.tsx`): a classic candy-bar cell phone sized in container units (same look at every width),
  earpiece with sound arcs and ripples, the voice's line in a speech bubble revealed word by word, keys that press, digits on the LCD, then "You're in".
  The IVR lines come from `lib/dialin-prompts.ts` (`DIALIN_PROMPTS`), so the tour and the real call cannot drift apart.
- **Phone callers speak** (`cook-host`): Grandma Rose can't tap, so her tile pulses and a bubble says "I'm ready, let's go to the group!"; phone tiles never have buttons.
- **Branded close** (`brand.tsx`, `OUTRO` timings): wand sweep and glitter reveal, the recorded chime (`public/tour/sparkle-chime.mp3`, v6.19; `sparkle()` in `music.ts`, with the old Web Audio chime as a fallback) starting at 1.4 s so its peak lands on the 1.9 s sparkle, "Invite. Gift. Gather." held, then Replay / Done after about 7 s.
  Starts after the narration finishes (`phase === "done"` effect in `tour-player.tsx`).
- **Refresher 11: Guest groups** (`?part=guest-groups`, 11 steps, screen `groups` = `GroupsScreen` in `screens/v615.tsx`): dashboard > Contacts (the host-shell menu is clickable: `data-tour=nav-contacts`),
  New group, name, tick people, add someone new, make, bulk add (select, Add to group…), open the group, Remove from Family, All, Delete with confirm, Undo.
  `props.stage` sets where the screen starts, so Back and Skip ahead land in the right state. The copy mirrors `components/contact-groups.tsx`.
- On a 390-wide screen, fork choices show only their label (the narration already says what each is), so three choices fit.
- Lengths: phone path 36 (phone scene 31, Grandma 34), text 38, email 37, in person 33. Refreshers (11): create-card 7, **guest-groups 11**, invite 7, gift-exchange 3,
  shop 4, check-in 3, video-party 8, join-by-phone 3, cook-together 4, online-cooking-party 9, easter-bunny 2.


## v6.16 changes

- **Three new main steps** (after the recipe, before the gift exchange in the room):
  - `moment-times`: the host's card page, **Parts of the party**. Each part has a time with **About** (default) or **At**, and **Room opens** can be 30 minutes before the start or before a part (the room opens at 7:00 PM, 30 minutes before the gift exchange).
  - `moment-picks`: Uncle Joe's invitation. The parts are in time order ("Gift exchange, about 7:30 PM"), and picking one shows "Join around 7:25 PM for the gift exchange."
  - `room-schedule`: the **Schedule** in the room shows **Now** and **Up next**.
- **Refreshers (14):**
  - `moment-times` "Set times for each part of the party" (3 steps)
  - `grab-bag` "Shop for a grab bag gift" (5 steps): the silly categories, an example Amazon results page, a search, and "I've got my grab bag gift".
  - `gift-groups` "Choose who joins what" (3 steps, `components/tour/screens/v616.tsx`):
    1. `gift-groups-pick`: the host's guest list with the **Who joins what** bar. Pick **Extended family**, pick **Drop in, no pressure**, **Apply to the group**. The summary changes to "Grab bag: 4 people · Secret Santa: 4 · Drop in: 2"; the two Extended family rows say No gifts and Family stays in the gift exchange.
    2. `gift-groups-preview`: the pasted link in Messages. The preview adds "Come in person or drop in by video or phone." and a small "In person · Video · Phone" line, and never shows the address.
    3. `gift-groups-guest`: Sam Patel's drop-in invitation, with the real welcome line, the warm note, no address and no gifts.
  - The other refreshers are unchanged: create-card, guest-groups, invite, gift-exchange, shop, check-in, video-party, join-by-phone, cook-together, online-cooking-party, easter-bunny.
- The Messages screen takes `props.previewHint` to show the new preview wording.
- The refresher is not added to the main walkthrough, so the main story stays short.


## v6.17 changes: public demos

- **Public addresses.** Every demo has its own link that needs no sign-in and makes no database call:
  - `/tour`: the gallery (a card for the whole walkthrough and for each of the 14 refreshers, with a scene picture, a warm title, one line and the length).
  - `/tour/full`: the whole walkthrough. `/tour/<refresher id>`: a refresher (create-card, guest-groups, invite, moment-times, gift-groups, gift-exchange, shop, grab-bag, check-in, video-party, join-by-phone, cook-together, online-cooking-party, easter-bunny).
  - Old addresses keep working: `/tour/send-an-invitation` is the whole walkthrough; `/tour/send-an-invitation?part=<id>` forwards to `/tour/<id>` (a redirect in `next.config.ts`).
  - All of it comes from `lib/tour/public-demos.ts` (titles, one-liners, scene, length). To add a refresher, add its row there.
  - `proxy.ts` skips `/tour` and everything under it (no session refresh, so no Supabase call). `components/tour/use-signed-in.ts` only looks for the Auth cookie, to choose the ending's wording.
  - The in-app **Demo** nav item and `/demo` are unchanged.
- **Where it is linked.** The landing hero's second button is **Take a little tour**; the signed-out header has the same link (640 px and wider).
- **Link previews.** Each address has its own og:title ("Join the party by phone · YuleRSVP"), og:description ("A 1-minute walkthrough: …"), `twitter:card = summary_large_image`, and a 1200 x 630 picture from `app/tour/[slug]/opengraph-image.tsx` (the gallery has `app/tour/opengraph-image.tsx`).
  The scenes (flip phone, plunger gift, Santa globe, …) are plain SVG in `lib/tour/og-art.tsx`; helpers there are called as functions, because satori accepts only plain elements inside an `<svg>`. The picture code reads nothing but `public-demos.ts`, and uses no emoji (satori would fetch one from the network).
  The origin in the tags is `NEXT_PUBLIC_SITE_URL` (else https://www.yulersvp.com).
- **It says it's a walkthrough.**
  - Opener on every title page: "Take a little walk through a YuleRSVP party. Tap along. Nothing here is real, and nothing gets sent." Its first sentence is the line under the logo on the branded intro.
  - Badge: "Just a walkthrough · tap anything", a 22 px row inside the bar. The bar is now 74 px (`BAR_PX` in `tour-player.tsx`); screens that filled the page height now use `calc(100dvh - var(--yt-top, 52px))`.
  - Wording options: REVIEW-v6.17.md.
- **Form hints.** `WalkHint` (`screens/parts.tsx`): "This is just the walkthrough, so type anything (or nothing) and tap <button>." on sign-in, the phone-or-email confirm, the new-card form, the text opt-in, the guest's reply, the new-group panel and the recipe loader; the store checkout has its own copy-and-paste version.
  Those screens now accept anything: sign-in with empty boxes, the confirm with nothing typed, a new card with no guest ticked (the example guests carry on), the text opt-in with no number.
- **Ending.** Signed out: **Replay the tour** and **Make your free card** (to `/login?mode=signup`), plus **Share this** and a quiet **Back to the tour**. Signed in: Replay / Done as before. The end panel offers the same.
- **Share this** (`components/tour/share-demo.tsx`): copies the demo's own link ("Link copied"); on a touch screen with the Web Share API it opens the share sheet instead. It is on the title page, the ending and the end panel.
- **Gift-groups fix.** After **Apply to the group** the bar collapses to its summary and the guest list scrolls up under the tour bar, so all six rows (Family and Extended family) sit between the bar and the caption box at 1920, 1440 and 390. Rows are one line shorter; Family is listed first.
- **Walker.** `smoke/shots/tour617.js` (public addresses, opener, badge, hints, free-card ending, gift-groups rows, no Supabase request), `gallery617.js` (gallery at three sizes, landing hero, Share, every address), `og617.js` (every route's tags and picture), `v617-entry.ts` (unit, 77 checks). `SIGNED_IN=1` walks the signed-in ending.
- **Guest-list filter (not a tour step).** The host's card page has filter chips (`components/guest-filter.tsx`, logic in `lib/guest-filter.ts`, ?show= in the address). The walkthrough's host card page shows the guest list only before replies, and later steps change person (guest, host, guest), so a step about filtering would break the "Your path" thread. It can become a short refresher later; the walkthrough's card page would need the same chips (`screens/card-page.tsx`).

## v6.19: recorded narration and chime

- Voice: Azure **Ava Dragon HD** (`en-US-Ava:DragonHDLatestNeural`) at a relaxed pace (`<prosody rate="-6%">`).
  `scripts/tour-ssml.mjs` builds the SSML: "Yule R.S.V.P." becomes `<phoneme alphabet="ipa" ph="juːl">Yule</phoneme> <say-as interpret-as="characters">RSVP</say-as>`,
  keeping the sentence period only when it ends a sentence.
- Recordings are named by a hash of `AUDIO_TAG` (`"ava-hd-1:"`, in `lib/tour/audio.ts` and `scripts/tour-ssml.mjs`) plus the line. Change the tag to make every line again.
- `npm run tour:audio` makes them, writes `lib/tour/audio-manifest.json` and removes recordings no longer used.
- The sparkle chime (`public/tour/sparkle-chime.mp3`) is outside `public/tour/audio/` so that clean-up never touches it.

## v6.20: Find your invitation without the link

- New refresher `find-invitation` (`/tour/find-invitation`, also listed on `/demo`), 4 steps, inserted before gift-exchange in the list:
  find-home (Aunt Linda types her phone number into "Find my invitation" on the home page), find-result (her invitation, the host's full name, Open my invitation, and the phone number with the party code), find-host (the host's guest list shows each guest's email and phone under their name, with the filter chips), find-account (Sam signs in and sees "Parties you're invited to", with no host controls).
- Screens: `components/tour/screens/v620.tsx` (findInvite, guestContacts, invitedParties). The tour's host has the surname Morgan so the full name shows.
- Narration: 4 new lines. All 195 v6.19 lines are unchanged, so `npm run tour:audio` records only the 4 new ones. The dry run now lists the lines it still has to make.
- The link preview in the Messages screen (the hint variant) shows the In person / By video / By phone pills and the full-name title, matching the real preview.

## v6.24: a fuller Online Party tour, teams, tracking and co-hosts

- `/tour/online-party` is 53 steps (`ONLINE_STORY` in `lib/tour/tours/send-an-invitation.ts`): envelope, reply, Secret Santa, Amazon (each Amazon screen is labelled an example page), checkout, the giver adds tracking, the host's gift counts, adding a co-host, the co-host's email and prefilled sign-up, prep, recipe, Plan the game, the party-day email, arriving, host-made teams, a team's own video space, bringing everyone back, and Yule Know It with the same teams.
- New refreshers: `online-invite`, `track-a-gift`, `add-a-co-host` (listed on `/tour` and `/demo`, each with its own 1200x630 preview image). Updated: `online-cooking-party`, `online-party-page`, `online-gift-ideas`, `play-a-game`.
- The guest the tour follows comes from `featuredGuest` (Uncle Joe, then Aunt Linda, then the first guest the visitor picked), and every name on screen and in the narration follows it.
- Captions: `captionHoldMs` in `lib/tour/caption.ts` holds each caption 300 ms per word plus 1,500 ms, at least 3,500 ms. Pause also pauses the caption.
- The spotlight scrolls the target's own scrolling panel first, so it is never off screen or under the caption.
- Narration: 88 new lines (new-tour-lines-6.24.txt). The 216 lines reused from v6.23 are word for word the same, so `npm run tour:audio` records only the new ones.
