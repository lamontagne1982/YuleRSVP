# YuleRSVP guided tours

A guided, clickable walkthrough of the app that runs entirely in the browser.
Nothing is sent or saved, and there's no real sign-in.

- The whole walkthrough: https://www.yulersvp.com/tour/send-an-invitation ("Plan a party, start to finish", about 9 minutes)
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

## v6.11: one main story

An in-person Christmas party at Jamie's, with a video call for family far away. Uncle Joe lives far away and joins
online. The story follows Uncle Joe on both invite paths.

**At most two forks, both labelled, both rejoin on the very next step:**

1. **Fork 1 of 2 (Invite):** "Share a link in a group chat" (first, and the path Skip ahead takes) or "Send by email".
   Both end on Uncle Joe's invitation.
2. **Fork 2 of 2 (the reply):** "Uncle Joe joins online" (default) or "Uncle Joe comes in person". The choice picks
   his reply on the real reply form; the story carries on with Secret Santa either way. On party day, the in-person
   branch shows his in-person party-day card and then the room from Jamie's party cam; both branches meet again at
   "The gift exchange".

| Chapter | # | Step (id) | What happens | How we get there |
| --- | --- | --- | --- | --- |
| **1. Make the card** | 1 | Start (`start`) | Scene-setter, then **Sign in** | scene-setter (person) |
| | 2 | Sign in | Email and password | page |
| | 3 | Dashboard | **New card** | page |
| | 4 | Pick a design | Click a design | page |
| | 5 | When, where and how (`details`) | Greeting, date, **party format** ("In person, with a video call for family far away" / "Online only"), address, **reply-by date** | stay |
| | 6 | Secret Santa | Limit $30; "You're in it too. As soon as three people join, everyone sees their person." | stay |
| | 7 | Guests | Quick add **Family**, **Create card** | stay |
| **2. Invite** | 8 | Two ways to invite (`choose`) | **Fork 1 of 2** | page |
| *group chat* | 9 | Copy the invite link | **Copy invite link**, and the phone opens | stay |
| | 10 | Paste it in the group chat (`host-chat`) | Messages, "Family" group text: tap, **Paste**, send | window "Messages · Family" |
| | 11 | Uncle Joe taps the link | His phone, same chat | person "Meanwhile, Uncle Joe sees it in the family group text…" |
| | 12 | One quick check | /i/<code>: confirm email, **Continue** | window "Jamie invited you" |
| | 13 | What your guest sees | The envelope (no ring on it; the prompt says "Tap the envelope") | page |
| *email* | 9–11 | Send, Uncle Joe's inbox, the invitation | **Send invites** → confirm; mail; envelope | stay · person · window |
| *both* | 14 | How is Uncle Joe coming? (`joe-reply`) | **Fork 2 of 2** (rings the three replies) | stay |
| | 15 | Send the reply | **Send my reply** | stay |
| **3. Secret Santa** | 16 | Join the gift exchange | "You're not in the gift exchange. You can join any time before …" → **Join** → "You're in!" | stay |
| | 17 | Confirm the address | Prefilled from last year; **Yes, this is right** → **Address confirmed ✓ · Dec 10**; **Change my address** | stay |
| | 18 | Three wishes | Each idea shows **Saved ✓**; "3 ideas saved. Your Secret Santa can see them." | stay |
| **4. Shopping** | 19 | Who am I shopping for? | Unwrap: "You're shopping for Maya" | person "Two days later, Uncle Joe opens his invitation again…" |
| | 20 | Their list, in budget | Budget pill, **Within the budget** (on), **Under $25**, This year / Last year | stay |
| | 21 | Pick a gift | The book light → the store | stay |
| | 22 | Checkout (an example store) | Labelled "Example checkout · a made-up store"; each **Copy** (or **Copy all**) fills the matching field; **Place order** | window "Example store · checkout" |
| | 23 | Shopping done | Back on his invitation: **I bought the gift** → **Shopping done ✓** (Undo) | window "YuleRSVP · Your invitation" |
| **5. Check in** | 24 | How's the shopping going? | "7 days to go. 4 of 9 still need to buy a gift." **Remind people to shop** → send → "Last reminder sent just now" | person "Jamie's card page, a week before the party" |
| | 25 | Your own invitation | **Open my invitation** | stay |
| | 26 | You're in too | The host's own invitation | window "YuleRSVP · Your own invitation" |
| **6. Party day** | 27 | It's party day (host) | Lights, snow, countdown, who's in, glowing **Open the video room**, per-moment headcount, phone line. Music lifts. | person "Party day. Jamie opens the card that morning…" |
| | 28 | Uncle Joe's party day | "It's party day!", "Gift exchange in 25 minutes", "Grandma Rose and 4 others are in (1 by phone)", glowing **Join the party** | person "Meanwhile, Uncle Joe's invitation lights up…" |
| | 29 | The video party (lobby) | Warm lobby: camera, who's in, **Join now** | window "YuleRSVP · Video party" |
| | 30 | Everyone arrives | "Grandma Rose just joined by phone", "Maya just arrived"; Grandma's phone tile | page |
| | 31 | The gift exchange | "🎁 Gift exchange is starting!" with a small burst; music lifts | stay |
| | 32 | Where's Santa? | One tap, everyone sees the map | stay |
| | 33 | Cook together | Big highlighted step; **👍 Ready** / **✋ Need a minute**; Make text bigger, Print recipe | stay |
| | 34 | Everyone ready? (host) | "👍 4 ready · ✋ 1 need a minute · Waiting on Grandma", **Next** | person "Meanwhile, in Jamie's kitchen…" |
| | 35 | All done | "About an hour saved, and nobody was left out." Then **Want to see…** lists every refresher. | page |

**Step counts.** Group chat + online: **35** (Make the card 7, Invite 8, Secret Santa 3, Shopping 5, Check in 3,
Party day 9). Email + online: **33** (Invite 6). Group chat + in person: **33** (Party day 7: host, Joe's in-person
card, the party cam, gift exchange, Santa, host cooking, finish). The subtitle bar counts only the chosen path.

## Refreshers ("Just show me how to…")

Each refresher reuses the main story's steps and screens, starts from a ready-made state (`TourPart.data`),
opens with its own scene-setter that says which kind of party it shows, and ends with **Watch the whole walkthrough**
and **Back to the list**. Defined in `PARTS` in `lib/tour/tours/send-an-invitation.ts`.

| ?part= | Title | Party | Steps | Opens with |
| --- | --- | --- | --- | --- |
| `create-card` | Create a card | In person + video call | 7 | "Jamie sits down at the laptop to make the family Christmas card." |
| `invite` | Send invitations (email or a group-chat link) | In person + video call | 8 (link) / 6 (email) | "Jamie's card is made. Time to invite everyone." |
| `gift-exchange` | Join the gift exchange and make a wish list | In person + video call | 3 | "Uncle Joe tapped the link in the family group text and just replied." |
| `shop` | Find your person and shop | In person + video call | 5 | "Uncle Joe is in the gift exchange. Two days later he opens his invitation to shop." |
| `check-in` | Check in and send reminders | In person + video call | 3 | "Jamie's card page, a week before the party." |
| `video-party` | Join the video party (video or phone) | In person + video call | 6 | "Party day. Uncle Joe lives far away, so he's joining on the video call." |
| `cook-together` | Add a recipe and cook together | In person + video call | 3 | "Jamie is adding Grandma's gingerbread recipe to the card, for the video call." |
| `online-cooking-party` | Host an online cooking party | Online only | 8 | "Jamie is hosting an online cookie night for friends in three cities." |

**Merged (too thin on their own):**
- *Your own invitation* is in **Check in and send reminders** (one step alone).
- *Join by phone* and *Where's Santa* are in **Join the video party** (one step each).
- *Add a recipe (paste or PDF)* and *Cook together (highlight, 👍 ✋, print, bigger text)* are one refresher: adding
  alone was one step, and the recipe only matters once you cook.

The online cooking party has its own steps: Online only on the form → Copy invite link → Messages → Add a recipe
(paste or PDF; window "YuleRSVP · Cookie night") → Uncle Joe's cookie night (one start time, no moments) → lobby →
cook together → the host's counts.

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
`id: "dashboard"`) and edit `narration`. Keep lines short and use the real button names.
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
