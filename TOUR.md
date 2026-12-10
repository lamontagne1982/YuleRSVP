# YuleRSVP guided tours

A guided, clickable walkthrough of the app that runs entirely in the browser.
Nothing is sent or saved, and there's no real sign-in.

- Live: https://www.yulersvp.com/tour/send-an-invitation
- All tours: https://www.yulersvp.com/tour
- The home page links to it under "How it works" ("Try it yourself: a 3-minute guided tour").

Visitors press **Start the tour (sound on)** (or **Start without sound**). Each step rings
the control to use, shows a short instruction, and speaks one line. Every line also appears
in the subtitle bar at the bottom, so it works with the sound off. The top bar shows whose
screen you're looking at ("You · the organizer" or "Aunt Linda · your guest"), where you
are (the web address, or "Mail · Inbox"), and Back, Start over and Sound on/off.
"Skip ahead" is in the subtitle bar.

## How it looks

- **The real pages, full width.** No browser or phone outline. Each screen is the real
  page layout (the same Tailwind breakpoints), so a 1920 monitor, a 1440 or 1280 laptop and
  a phone each see what that device sees on the real site. Where possible the screens use
  the real components (the new-card form, the sign-in layout, the envelope, the reply bar,
  the real invitation email).
- **The voice keeps talking.** Scrolling, tapping and exploring never stop it. Only Back,
  Skip ahead, Start over, the next step and Sound off do. (`use-narrator.ts` has no scroll
  or visibility handlers; the player calls `stop()` only from those controls.)
- **The ring stays on its control.** Rings live in page coordinates, so they scroll with
  the page like the control does. The page scrolls the target into view once per beat,
  never again while the visitor scrolls.
- **No jump cuts.** Each step says how we got there (`transition`):
  - `page`: a normal page change on the site (a quick fade, like a page load).
  - `stay`: the same page; the ring moves on and the page scrolls to the next part.
  - `window`: the **same person** switches window. The current window steps back and the
    new one slides in with its own title bar (from the right on a laptop, from the bottom on
    a phone). Used for the guest going from the email to the invitation.
  - `person`: we switch to **another person**. Fade to dark, a caption card ("Meanwhile,
    Aunt Linda checks her email…"), fade in on their screen.

## The "Send an invitation" story (12 steps)

| # | Step | What happens | How we get there |
| --- | --- | --- | --- |
| 1 | Home | Click **Sign in** | |
| 2 | Sign in | Email and password, **Sign in** | page |
| 3 | Dashboard | **New card** | page |
| 4 | Pick a design | Click a design | page (/cards/new) |
| 5 | The details | Greeting, date, time, address, special instructions | stay (same form) |
| 6 | Guests | Quick add **Family**, check names, **Create card** | stay (same form) |
| 7 | Send | Card page: Next step **Send invites**, **Send invites to all**, confirm | page |
| 8 | Guest's inbox | Aunt Linda opens the email, **Open your invitation** | person |
| 9 | The invitation | Opens the envelope, picks one of the three choices, **Send my reply** | window |
| 10 | Back home | The organizer's dashboard shows the reply in Recent activity; click the card | person |
| 11 | Who's coming | Replies summary, then the guest list with each reply and note | page |
| 12 | Finish | The logo, "Make your first card" or back to the dashboard | page |

## Design notes: long paths in the real app

The tour follows the real app, including two paths that are longer than they should be:

1. **Sending.** After **Create card** the organizer lands on the card page, then has to find
   **Send invites** in the Next step bar, scroll down to Guests, press **Send invites to all**
   and confirm. That's three clicks and a scroll after a long form. Worth considering: a
   **Create and send** button at the end of the form, or a send panel that opens right after
   the card is created.
2. **Seeing a reply.** The organizer isn't told when a guest replies (there's no "new reply"
   email or notification), so they have to come back on their own: dashboard → the card →
   scroll to Guests. The tour shows this honestly ("Later, back at Jamie's laptop…").
   Recommended: a short "Aunt Linda replied" email with a **See replies** button that opens
   the card at its Guests section.

Also noticed while matching the real pages (not changed here):

- Recent activity may never list replies: its wording table uses `yes / no / maybe`, but
  replies are stored as `accepted / declined`. Worth checking with real data.
- The replies legend always shows a "Maybe 0" row, though guests can no longer pick Maybe.
- The confirm dialog's "From" line shows only the organizer's name.

Left out of the tour screens to keep them simple: the countdown, Virtual room details,
Plan, Add guests, Texts and Activity sections of the card page, and the text-message opt-in
on the invitation.

## Where things live

| What | File |
| --- | --- |
| The step schema (all the fields) | `lib/tour/types.ts` |
| The "Send an invitation" tour (the 12 steps) | `lib/tour/tours/send-an-invitation.ts` |
| Example replies, names and counts | `lib/tour/helpers.ts` |
| List of tours (drives /tour and /tour/<slug>) | `lib/tour/tours/index.ts` |
| The player: top bar, subtitle bar, transitions, voice | `components/tour/tour-player.tsx`, `use-narrator.ts` |
| Rings and the pointing hand | `components/tour/highlight-layer.tsx` |
| The screens | `components/tour/screens/*.tsx` (listed in `screens/index.ts`) |
| Tour styles (rings, transitions, subtitle bar) | `components/tour/tour.css` |
| Pages | `app/tour/page.tsx`, `app/tour/[slug]/page.tsx` |

Screens: `home`, `signIn`, `dashboard` (variants `new`, `replies`, `epilogue`), `newCard`
(the real card form), `cardPage` (variants `created`, `replies`), `mail` (the guest's inbox
with the real invitation email), `guestInvite`, `finish`.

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
  `{ on: "event", target: "envelope-opened" }`, `{ on: "continue", label: "Finish" }`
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
