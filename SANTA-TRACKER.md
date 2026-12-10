# Santa Tracker: integration notes

A full-screen Santa tracker at `/santa`. It shows a 3D night globe with Santa's sleigh and all nine
reindeer (Rudolph leads with a glowing nose), a sparkle trail, an aurora, snow and a live HUD.
There's a 2D map fallback, and a reduced-motion mode. Built and tested against Next.js 16.5 (Turbopack,
`cacheComponents: true`), React 19.3, Tailwind v4.

## 1. Copy the files

Copy these into the project root. The paths mirror the app, and nothing existing is overwritten.

```
app/santa/page.tsx                    route (server); validates ?from, wraps the client tracker in <Suspense>
app/santa/santa.css                   tracker-only CSS (glass panels, loader, keyframes)
components/santa/santa-tracker-loader.tsx   client-only entry (next/dynamic, ssr:false)
components/santa/santa-tracker.tsx    shell: header, back link, clock, view switching, insets
components/santa/tracker-hud.tsx      countdown banner, live badge, controls, bottom HUD
components/santa/tracker-loading.tsx  "Harnessing the reindeer…" loading screen (server-safe)
components/santa/globe-scene.tsx      react-three-fiber scene (lazy chunk; three.js lives here)
components/santa/three/sleigh-team.ts low-poly Santa, sleigh, 9 reindeer + gallop animation (code only, no assets)
components/santa/three/effects.ts     atmosphere, stars, aurora, sparkle trail, route arcs
components/santa/flat-map.tsx         2D SVG map fallback (no WebGL / "Map" toggle)
components/santa/sleigh-sprite.tsx    original SVG illustration of the sleigh + team
components/santa/track-santa-link.tsx optional "Track Santa's sleigh" card for the invite page
lib/santa/route.ts                    120 stops: city, country, lat/lng, Dec UTC offset, weight
lib/santa/timeline.ts                 midnight-following schedule + santaAt(time) state
lib/santa/clock.ts                    live/demo clock, ?mode/?t/?speed/?demoAt handling
lib/santa/use-santa.ts                HUD snapshot hook
lib/santa/globe-texture.ts            paints the globe colour + city-lights textures at runtime
lib/santa/world.ts                    Natural Earth 110m countries via world-atlas
lib/santa/return-path.ts              safe ?from= validation
```

It relies on these existing scaffold files, unchanged: `components/logo.tsx` (`Logo`),
`components/snowfall.tsx` (`Snowfall`), plus the theme tokens and `.btn*` and `.snowflake` classes in
`app/globals.css`. There are no public assets, because the globe, models and sprites are all generated in code.

## 2. Install dependencies

```bash
npm install three @react-three/fiber d3-geo topojson-client world-atlas
npm install -D @types/three @types/d3-geo @types/topojson-client
```

These versions were tested: three 0.187, @react-three/fiber 9.8.2 (peer react >=19 <19.4), d3-geo 3.1,
topojson-client 3.1, world-atlas 2.0.2. drei isn't needed.

## 3. Link to it

From the guest invite (`app/invite/[token]/page.tsx` or `invite-card.tsx`), use either option:

```tsx
import { TrackSantaLink } from "@/components/santa/track-santa-link";
// ...
<TrackSantaLink token={token} />           // dark card with the sleigh illustration
// or a plain link:
<Link href={`/santa?from=${encodeURIComponent(`/invite/${token}`)}`}>Track Santa</Link>
```

`?from=` only accepts a same-site relative path. Absolute URLs, `//host`, backslashes, control
characters and `/santa` loops all fall back to `/`. `/invite/...` shows "Back to my invitation",
`/cards/...` shows "Back to my card", and no `from` shows "Back to YuleRSVP".

`/santa` is public. It isn't in the proxy's host-route list, so guests don't need to sign in.

## 4. Query parameters (for testing)

| Param | Effect |
|---|---|
| `mode=live&t=2026-12-24T18:00:00Z` | Simulates Christmas Eve starting at that instant, running in real time |
| `speed=60` | Fast-forwards live mode |
| `mode=demo` | Forces the demo lap (default outside Dec 24 10:00 UTC to Dec 25 12:00 UTC) |
| `demoAt=0.4` | Jumps into the demo lap (0 to 1) |
| `t=<iso>` (demo) | Sets "now" for the countdown banner |
| `view=map` | Starts on the 2D map |
| `cam=close` | Starts in Sleigh cam (close-up) |
| `motion=reduce` | Forces reduced-motion mode |

## 5. How it behaves

- **Live mode** (automatic from Dec 24 10:00 UTC to Dec 25 12:00 UTC): Santa takes off from the North
  Pole at 10:00 UTC and reaches each city about 20 minutes after its local midnight. Cities in the
  same zone are spread across that window in nearest-neighbour order, and he circles each city once while
  delivering. He gets home by 12:00 UTC. The HUD shows "Santa is over / approaching", the next stop with
  ETA and your local arrival time, gifts delivered, distance (miles for US/GB locales, km elsewhere),
  stops and a night progress bar.
- **Demo mode** (rest of the year): a looping 4-minute accelerated flight of the whole night, plus a
  "Santa leaves the North Pole in N days HH:MM:SS" countdown to the next Dec 24 10:00 UTC.
- **Camera**: Follow Santa is on by default. Dragging the globe turns it off, and pinch or scroll zoom keeps
  it on. Sleigh cam eases into a low over-the-shoulder view of the team. A floating "Santa" label
  marks him when zoomed out.
- **Reduced motion**: no galloping, sparkles, snow or camera easing. The canvas only redraws every 2s
  or on user input.
- **No WebGL** (or a WebGL crash, caught by an error boundary): an illustrated 2D map with the same
  route, stops, animated sprite and HUD. On tall screens it zooms into a window that follows Santa.

## 6. Bundle

Next splits everything per route, so nothing ships on other pages.
- The client entry is `ssr:false`, and server HTML is just the loading screen.
- The globe chunk (three.js, R3F, scene) is about 990 KB raw, or about 260 KB gzipped, and loads only when the globe view mounts.
- The map data and d3 chunk is about 140 KB raw, or about 50 KB gzipped, and is shared by the globe textures and the 2D map.

## 7. Screenshots and test scripts

- Screenshots are in `/workspace/yulersvp/screens-santa/`.
- Scripts are in `/workspace/yulersvp/santa-shots/`. `rebuild.sh` copies into `verify-santa`, runs type checks and a build, and restarts on :3200. `shoot.js` takes the screenshots, and `interact.js` runs the no-WebGL and interaction checks.

## v6.13: trackers by occasion, and the Easter Bunny

- `lib/occasions.ts`: each category has `tracker: "santa" | "bunny" | null` (`trackerOf(category)`). Christmas has "santa",
  the new **easter** category has "bunny", and everything else has none, so no tracker tab appears for them.
- `components/santa/three/bunny.ts`: `buildBunny()` follows the same contract as the sleigh team (a group plus `update(t)`):
  a low-poly hopping bunny with a basket of painted eggs. `globe-scene.tsx` and `flat-map.tsx` take `figure="santa" | "bunny"`.
- `room-globe.tsx` takes `tracker`; the bunny says "eggs delivered" and "Filling the egg basket…", and never uses
  the Christmas Eve live mode (`clockFarSide(..., { noLive: true })`). Position is the same far-side-of-the-Earth rule.
- In the video room the tracker shares the side panel with the recipe (tabs), at width `var(--side-w)`; tiles move aside.
