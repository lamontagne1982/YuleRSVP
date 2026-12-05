import { NORTH_POLE, RAW_STOPS } from "./route";

/* ---------------------------------------------------------------------------
   Small vector helpers. Unit vectors use the three.js globe convention:
   y is north, lng 0 faces +x, east is -z (matches SphereGeometry UVs).
   --------------------------------------------------------------------------- */
export type Vec3 = [number, number, number];

const DEG = Math.PI / 180;
const EARTH_KM = 6371;
const MIN = 60_000;

export function toVec(lat: number, lng: number): Vec3 {
  const la = lat * DEG;
  const lo = lng * DEG;
  return [Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)];
}

export function toLatLng(v: Vec3): { lat: number; lng: number } {
  const [x, y, z] = normalize(v);
  return {
    lat: Math.asin(Math.max(-1, Math.min(1, y))) / DEG,
    lng: Math.atan2(-z, x) / DEG,
  };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const add = (a: Vec3, b: Vec3, s = 1): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export function normalize(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

/** Angle between two unit vectors, in radians. */
export function arc(a: Vec3, b: Vec3) {
  return Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));
}

/** Spherical linear interpolation between unit vectors. */
export function slerp(a: Vec3, b: Vec3, t: number): Vec3 {
  const omega = arc(a, b);
  if (omega < 1e-6) return a;
  const s = Math.sin(omega);
  const k1 = Math.sin((1 - t) * omega) / s;
  const k2 = Math.sin(t * omega) / s;
  return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
}

/** Unit tangent at `a` pointing along the great circle toward `b`. */
function tangentToward(a: Vec3, b: Vec3): Vec3 {
  const t = add(b, a, -dot(a, b));
  const l = Math.hypot(...t);
  if (l < 1e-9) return normalize(cross(a, [0, 1, 0])) as Vec3;
  return scale(t, 1 / l);
}

/* ---------------------------------------------------------------------------
   Timeline
   --------------------------------------------------------------------------- */
export type Stop = {
  index: number;
  city: string;
  country: string;
  lat: number;
  lng: number;
  vec: Vec3;
  utcOffset: number;
  /** ms since epoch, for the reference year. */
  arrive: number;
  depart: number;
  /** cumulative gifts on arrival */
  gifts: number;
  /** cumulative km flown on arrival */
  km: number;
};

export type Timeline = {
  year: number;
  takeoff: number;
  landing: number;
  stops: Stop[];
  totalGifts: number;
  totalKm: number;
};

export const TOTAL_GIFTS = 7_950_000_000;

/** Santa leaves the North Pole at 10:00 UTC on Dec 24 (midnight at UTC+14). */
export const takeoffFor = (year: number) => Date.UTC(year, 11, 24, 10, 0, 0);
/** ...and is home again by 12:00 UTC on Dec 25. */
export const landingFor = (year: number) => Date.UTC(year, 11, 25, 12, 0, 0);

const POLE_VEC = toVec(90, 0);

/** Order a zone's stops as a nearest-neighbour chain so the path never zig-zags. */
function chain<T extends { vec: Vec3 }>(items: T[], from: Vec3): T[] {
  const left = [...items];
  const out: T[] = [];
  let cur = from;
  while (left.length) {
    let best = 0;
    let bestD = Infinity;
    left.forEach((s, i) => {
      const d = arc(cur, s.vec);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    const [next] = left.splice(best, 1);
    out.push(next);
    cur = next.vec;
  }
  return out;
}

const cache = new Map<number, Timeline>();

export function buildTimeline(year: number): Timeline {
  const hit = cache.get(year);
  if (hit) return hit;

  const midnight = Date.UTC(year, 11, 25, 0, 0, 0);
  const base = RAW_STOPS.map(([city, country, lat, lng, utcOffset, weight]) => ({
    city,
    country,
    lat,
    lng,
    utcOffset,
    weight,
    vec: toVec(lat, lng),
    nominal: midnight - utcOffset * 3_600_000,
  }));

  // Group by local-midnight instant (one group per UTC offset).
  const groups = new Map<number, typeof base>();
  for (const s of base) {
    const g = groups.get(s.nominal) ?? [];
    g.push(s);
    groups.set(s.nominal, g);
  }
  const keys = [...groups.keys()].sort((a, b) => a - b);

  type Placed = (typeof base)[number] & { arrive: number };
  const placed: Placed[] = [];
  let cursor = POLE_VEC;
  keys.forEach((key, gi) => {
    const prevGap = gi > 0 ? key - keys[gi - 1] : Infinity;
    const nextGap = gi < keys.length - 1 ? keys[gi + 1] - key : Infinity;
    const width = Math.min(50 * MIN, 0.9 * Math.min(prevGap, nextGap));
    const ordered = chain(groups.get(key)!, cursor);
    ordered.forEach((s, j) => {
      const spread = ordered.length === 1 ? 0 : width * ((j + 0.5) / ordered.length - 0.5);
      placed.push({ ...s, arrive: key + 20 * MIN + spread });
    });
    cursor = ordered[ordered.length - 1].vec;
  });

  const takeoff = takeoffFor(year);
  const landing = landingFor(year);
  const weightSum = placed.reduce((sum, s) => sum + s.weight, 0);

  let km = arc(POLE_VEC, placed[0].vec) * EARTH_KM;
  let cumWeight = 0;
  const stops: Stop[] = placed.map((s, i) => {
    const next = placed[i + 1];
    const gap = next ? next.arrive - s.arrive : landing - s.arrive;
    const dwell = Math.min(5 * MIN, 0.4 * gap);
    if (i > 0) km += arc(placed[i - 1].vec, s.vec) * EARTH_KM;
    cumWeight += s.weight;
    return {
      index: i,
      city: s.city,
      country: s.country,
      lat: s.lat,
      lng: s.lng,
      vec: s.vec,
      utcOffset: s.utcOffset,
      arrive: s.arrive,
      depart: s.arrive + dwell,
      gifts: Math.round((cumWeight / weightSum) * TOTAL_GIFTS),
      km,
    };
  });
  const totalKm = km + arc(stops[stops.length - 1].vec, POLE_VEC) * EARTH_KM;

  const tl: Timeline = { year, takeoff, landing, stops, totalGifts: TOTAL_GIFTS, totalKm };
  cache.set(year, tl);
  return tl;
}

/* ---------------------------------------------------------------------------
   Santa's state at an instant
   --------------------------------------------------------------------------- */
export type Phase = "preparing" | "flying" | "visiting" | "returning" | "home";

export type SantaState = {
  phase: Phase;
  vec: Vec3;
  lat: number;
  lng: number;
  /** Index of the last stop reached (-1 before the first one). */
  lastIndex: number;
  next: Stop | null;
  /** Where Santa is right now, in words. */
  over: { city: string; country: string };
  /** True when `over` is the stop he is about to land at. */
  approaching: boolean;
  gifts: number;
  km: number;
  stopsVisited: number;
  /** 0..1 through the night. */
  progress: number;
};

const LOOP_RADIUS = 0.012; // ~75 km circle over each city

function firstArrivedIndex(stops: Stop[], t: number) {
  let lo = 0;
  let hi = stops.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (stops[mid].arrive <= t) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function santaAt(tl: Timeline, t: number): SantaState {
  const { stops, takeoff, landing } = tl;
  const progress = clamp01((t - takeoff) / (landing - takeoff));
  const pole = { city: NORTH_POLE.city, country: NORTH_POLE.country };
  const make = (
    vec: Vec3,
    rest: Omit<SantaState, "vec" | "lat" | "lng" | "progress" | "approaching"> & { approaching?: boolean },
  ): SantaState => {
    const { lat, lng } = toLatLng(vec);
    return { vec, lat, lng, progress, approaching: false, ...rest };
  };

  if (t < takeoff) {
    return make(POLE_VEC, {
      phase: "preparing",
      lastIndex: -1,
      next: stops[0],
      over: pole,
      gifts: 0,
      km: 0,
      stopsVisited: 0,
    });
  }
  if (t >= landing) {
    return make(POLE_VEC, {
      phase: "home",
      lastIndex: stops.length - 1,
      next: null,
      over: pole,
      gifts: tl.totalGifts,
      km: tl.totalKm,
      stopsVisited: stops.length,
    });
  }

  const i = firstArrivedIndex(stops, t);

  if (i === -1) {
    // Pole -> first stop.
    const s0 = stops[0];
    const f = clamp01((t - takeoff) / (s0.arrive - takeoff));
    return make(slerp(POLE_VEC, s0.vec, f), {
      phase: "flying",
      lastIndex: -1,
      next: s0,
      over: f < 0.5 ? pole : { city: s0.city, country: s0.country },
      approaching: f >= 0.5,
      gifts: 0,
      km: s0.km * f,
      stopsVisited: 0,
    });
  }

  const cur = stops[i];
  const next = stops[i + 1] ?? null;
  const nextVec = next ? next.vec : POLE_VEC;
  const nextArrive = next ? next.arrive : landing;
  const nextKm = next ? next.km : tl.totalKm;
  const nextGifts = next ? next.gifts : tl.totalGifts;
  const gifts = Math.round(lerp(cur.gifts, nextGifts, clamp01((t - cur.arrive) / (nextArrive - cur.arrive))));
  const here = { city: cur.city, country: cur.country };

  if (t < cur.depart) {
    // Circle the city once while the gifts go down the chimneys.
    const u = (t - cur.arrive) / (cur.depart - cur.arrive);
    const prevVec = i > 0 ? stops[i - 1].vec : POLE_VEC;
    const e1 = scale(tangentToward(cur.vec, prevVec), -1); // direction of travel on arrival
    const e2 = cross(cur.vec, e1);
    const a = 2 * Math.PI * u;
    const v = normalize(add(add(cur.vec, e1, LOOP_RADIUS * Math.sin(a)), e2, LOOP_RADIUS * (1 - Math.cos(a))));
    return make(v, {
      phase: "visiting",
      lastIndex: i,
      next,
      over: here,
      gifts,
      km: cur.km,
      stopsVisited: i + 1,
    });
  }

  const f = clamp01((t - cur.depart) / (nextArrive - cur.depart));
  const v = slerp(cur.vec, nextVec, f);
  // "Over" the closest city on the route (the one he just left, the one ahead, or one he passes).
  let nearest: Stop | null = null;
  let best = Infinity;
  for (const s of stops) {
    const d = arc(v, s.vec);
    if (d < best) {
      best = d;
      nearest = s;
    }
  }
  const nearPole = arc(v, POLE_VEC) < best;
  const over = nearPole || !nearest ? pole : { city: nearest.city, country: nearest.country };
  return make(v, {
    phase: next ? "flying" : "returning",
    approaching: Boolean(next && nearest && nearest.index === next.index && !nearPole),
    lastIndex: i,
    next,
    over,
    gifts,
    km: lerp(cur.km, nextKm, f),
    stopsVisited: i + 1,
  });
}
