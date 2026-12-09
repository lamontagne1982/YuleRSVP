# YuleRSVP guided tours

A guided, clickable walkthrough of the app that runs entirely in the browser.
Nothing is sent or saved, and there's no sign-in.

- Live: https://www.yulersvp.com/tour/send-an-invitation
- All tours: https://www.yulersvp.com/tour
- The home page links to it under "How it works" ("Try it yourself: a 2-minute guided tour").

Visitors press **Start the tour (sound on)** (or **Start without sound**). Each step rings
the control to use, shows a short instruction, and speaks one line only after the
visitor finishes the step before. Every line also appears as a caption, so it works
with the sound off. The top bar has Back, Start over and Sound on/off; "Skip ahead"
is in the guide panel.

## Where things live

| What | File |
| --- | --- |
| The step schema (all the fields) | `lib/tour/types.ts` |
| The "Send an invitation" tour (the 10 steps) | `lib/tour/tours/send-an-invitation.ts` |
| List of tours (drives /tour and /tour/<slug>) | `lib/tour/tours/index.ts` |
| The player: rings, pointer, guide panel, voice | `components/tour/tour-player.tsx`, `highlight-layer.tsx`, `use-narrator.ts` |
| Browser and phone frames | `components/tour/device-frame.tsx` |
| The mock screens | `components/tour/screens/*.tsx` (listed in `screens/index.ts`) |
| Tour styles (ring pulse, slide-in) | `components/tour/tour.css` |
| Pages | `app/tour/page.tsx`, `app/tour/[slug]/page.tsx` |

## Change a spoken line

Open `lib/tour/tours/send-an-invitation.ts`, find the step by its `id` (for example
`id: "dashboard"`) and edit `narration`. Write the name as `Yule R.S.V.P.` so the voice says
"Yule" and then the letters. The caption shows "YuleRSVP" automatically. To show
different caption text, add `caption: "..."`.

Other fields on each step:

- `title`: the scene title in the guide panel.
- `prompt`: the short instruction in the gold box (optional).
- `highlight.targets`: which controls get the ring. Each is the `data-tour="..."` id on the
  screen (search the screen file for `data-tour`). Add `pointer: true` for the pointing hand,
  or `sequence: true` to walk the ring through several fields in turn.
- `advanceOn`: what finishes the step. One of:
  `{ on: "click", target: "new-card" }`, `{ on: "submit", target: "details" }`,
  `{ on: "event", target: "envelope-opened" }`, `{ on: "continue", label: "Finish" }`
  (a button in the guide panel), or `{ on: "auto", afterMs: 800 }` (moves on after the line).
- `narrateOn`: when the line plays. Leave it out to play as the step opens. Scene 2 uses
  `{ on: "submit", target: "login" }` so the line plays after the email form is sent.
- `beats`: a later moment in the same step with its own ring and prompt (scene 2 rings the
  email link after the form is sent; scene 6 rings the checkboxes after "Add people").
- `arrivedVia`: the small "You clicked New card" label as the step opens.
- `screen`: which mock screen to show (`id` from `screens/index.ts`), its `url` in the browser
  bar, `side: "guest"` for the "What your guest sees" label, and `frame: "phone"` for a phone
  outline.

The example values (email, place, date, greeting, contacts) are in `initialData` in the
same file. The date is always the next Saturday at least a week away.

## Add a recorded voice

1. Put the file in `public/tour/audio/`, e.g. `public/tour/audio/dashboard.mp3`.
2. On that step add `audioSrc: "/tour/audio/dashboard.mp3"`.

That step then plays the file instead of the browser voice. The caption still shows.
Steps without `audioSrc` keep using the browser voice, so you can record them one at a time.

## Add a new tour

1. Copy `lib/tour/tours/send-an-invitation.ts` to `lib/tour/tours/<your-slug>.ts`, rename the
   export, and set `slug`, `title`, `summary`, `length`, `art` and the steps.
2. Add it to `TOURS` in `lib/tour/tours/index.ts`. It shows up on /tour and at /tour/<your-slug>
   automatically.
3. Need a screen that doesn't exist yet? Make it in `components/tour/screens/` (it receives
   `data`, `update`, `act`, `beat` and `props`; see `screen-props.ts`), give its controls
   `data-tour="..."` ids, call `act({ on: "click", target: "..." })` when they're used, and list
   it in `screens/index.ts`.
4. Side-by-side host and guest: give a step both `screen` (host, left) and `guestScreen`
   (guest, right, with `side: "guest"`). On phones they stack. Rings work in either panel.

Everything a visitor types lives in `TourData` (`lib/tour/types.ts`). Add optional fields there
for new tours, such as a party link or moments to drop in for.

## Checks

```
npx tsc --noEmit
npx eslint app/tour components/tour lib/tour
npm run build
```
