import { buildTimeline, landingFor, takeoffFor, type Timeline } from "./timeline";

export type TrackerMode = "live" | "demo";

export type TrackerParams = {
  mode?: string;
  t?: string;
  speed?: string;
  demoAt?: string;
};

/** One accelerated demo lap of the whole night, in real seconds. */
export const DEMO_LAP_SECONDS = 240;

export type SantaClock = {
  mode: TrackerMode;
  timeline: Timeline;
  /** Santa's simulated time (ms since epoch) at a performance.now() reading. */
  sim: (perfNow: number) => number;
  /** "Wall clock" for countdowns; honours ?t= so the banner can be tested. */
  wall: (perfNow: number) => number;
  /** Next takeoff after the current wall time (for the countdown). */
  nextTakeoff: (wallMs: number) => number;
  /** True when ?mode/?t were used, so the UI can say so. */
  simulated: boolean;
};

function parseTime(value?: string) {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** The Christmas Eve flight a wall time belongs to (this year's, or next year's once it is over). */
function flightYearFor(wallMs: number) {
  const y = new Date(wallMs).getUTCFullYear();
  return wallMs >= landingFor(y) ? y + 1 : y;
}

export function nextTakeoffAfter(wallMs: number) {
  const y = new Date(wallMs).getUTCFullYear();
  return wallMs < takeoffFor(y) ? takeoffFor(y) : takeoffFor(y + 1);
}

/**
 * Build the tracker clock from the page's query params.
 * - Live automatically between 10:00 UTC Dec 24 and 12:00 UTC Dec 25.
 * - `?mode=live&t=2026-12-24T18:00:00Z` simulates the live night from that instant.
 * - `?mode=demo` forces the accelerated demo lap; `&demoAt=0.4` jumps into it.
 * - `&speed=60` fast-forwards live mode (testing only).
 */
export function createClock(params: TrackerParams, perfStart: number, nowMs: number): SantaClock {
  const t = parseTime(params.t);
  const startWall = t ?? nowMs;
  const speed = Math.min(5000, Math.max(0, Number(params.speed) || 1));

  const year = flightYearFor(startWall);
  const timeline = buildTimeline(year);

  const inWindow = startWall >= timeline.takeoff && startWall < timeline.landing;
  const mode: TrackerMode =
    params.mode === "live" ? "live" : params.mode === "demo" ? "demo" : inWindow ? "live" : "demo";

  const wall = (perfNow: number) => startWall + (perfNow - perfStart) * (mode === "live" ? speed : 1);

  if (mode === "live") {
    // A forced live view outside the window still shows the nearest flight.
    const liveYear = new Date(startWall).getUTCFullYear();
    const liveTl = buildTimeline(
      startWall < takeoffFor(liveYear) - 30 * 86_400_000 ? liveYear - 1 : liveYear,
    );
    return {
      mode,
      timeline: liveTl,
      sim: wall,
      wall,
      nextTakeoff: nextTakeoffAfter,
      simulated: t !== null || params.mode === "live",
    };
  }

  const span = timeline.landing - timeline.takeoff;
  const lead = 0.012; // a beat at the North Pole before each lap's takeoff
  const at = Math.min(0.999, Math.max(0, Number(params.demoAt) || 0));
  const sim = (perfNow: number) => {
    const lap = ((perfNow - perfStart) / 1000 / DEMO_LAP_SECONDS + at) % 1;
    return timeline.takeoff + (lap * (1 + lead) - lead) * span;
  };

  return { mode, timeline, sim, wall, nextTakeoff: nextTakeoffAfter, simulated: t !== null };
}

/**
 * v6.7 video room: a clock every screen agrees on. In the live window it is the
 * real night; otherwise the demo lap is anchored to the shared wall clock
 * (now mod 240 s), or to `takeoffAt` (a host's countdown) so the sleigh leaves
 * the North Pole on every screen at the same moment.
 */
export function clockForRoom(nowMs: number, perfNow: number, takeoffAt?: number | null): SantaClock {
  const lapMs = DEMO_LAP_SECONDS * 1000;
  const anchor = typeof takeoffAt === "number" && Number.isFinite(takeoffAt) ? takeoffAt : 0;
  const demoAt = ((((nowMs - anchor) % lapMs) + lapMs) % lapMs) / lapMs;
  return createClock({ demoAt: String(demoAt) }, perfNow, nowMs);
}
