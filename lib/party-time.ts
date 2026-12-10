/**
 * Party instants from a calendar date + wall-clock time in an IANA time zone.
 * Pure functions (no "now"), safe in Server Components. Mirrors the SQL helpers
 * private.party_starts_at / private.party_ends_at in schema.sql:
 *   - no time        → starts at 00:00 local, ends at the next midnight
 *   - time, no end   → ends 4 hours after the start
 *   - end ≤ start    → the end is on the next day
 */

export const DEFAULT_PARTY_HOURS = 4;
/** Default: the virtual gathering opens this many minutes before the start (hosts can change it per card). */
export const LIVE_OPENS_MINUTES = 30;

/** Used when a card has no (or an unknown) time zone, e.g. before migration 002 ran. */
export const DEFAULT_TIME_ZONE = "America/New_York";

/** A usable IANA zone: the given one if valid, otherwise DEFAULT_TIME_ZONE. Never throws. */
export function safeTimeZone(timeZone: string | null | undefined): string {
  return typeof timeZone === "string" && isValidTimeZone(timeZone) ? timeZone : DEFAULT_TIME_ZONE;
}

/** Minutes before the start that the virtual room opens (defaults to 30). v6.16: negative = that many minutes AFTER the start (the room opens before a later moment). */
export function opensMinutes(value: number | null | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value >= -720 && value <= 240 ? value : LIVE_OPENS_MINUTES;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string) {
  let f = formatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatterCache.set(timeZone, f);
  }
  return f;
}

export function isValidTimeZone(timeZone: string | null | undefined): boolean {
  if (typeof timeZone !== "string" || !timeZone || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** Offset (ms) of `timeZone` from UTC at the instant `utcMs`. */
function offsetAt(utcMs: number, timeZone: string): number {
  const parts = partsFormatter(timeZone).formatToParts(utcMs);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
  return asUtc - utcMs;
}

/** Wall-clock time in a zone → UTC epoch ms. */
export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const first = offsetAt(guess, timeZone);
  let result = guess - first;
  const second = offsetAt(result, timeZone);
  if (second !== first) result = guess - second;
  return result;
}

function parseDate(iso: string | null | undefined) {
  if (typeof iso !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  return { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]) };
}

function parseTime(value: string | null | undefined) {
  if (!value) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!m) return null;
  return { h: Number(m[1]), mi: Number(m[2]) };
}

export type PartyWhen = {
  party_date: string;
  party_time: string | null;
  party_end_time?: string | null;
  /** Missing before migration 002; treated as DEFAULT_TIME_ZONE. */
  timezone?: string | null;
};

export type PartyWindow = { startsAt: number; endsAt: number };

export function partyWindow(card: PartyWhen): PartyWindow | null {
  const date = parseDate(card.party_date);
  if (!date) return null;
  const tz = safeTimeZone(card.timezone);
  const start = parseTime(card.party_time);
  const end = parseTime(card.party_end_time);

  const startsAt = zonedTimeToUtc(date.y, date.mo, date.d, start?.h ?? 0, start?.mi ?? 0, tz);

  let endsAt: number;
  if (end) {
    const nextDay = start !== null && end.h * 60 + end.mi <= start.h * 60 + start.mi;
    const endDate = new Date(Date.UTC(date.y, date.mo - 1, date.d + (nextDay ? 1 : 0)));
    endsAt = zonedTimeToUtc(endDate.getUTCFullYear(), endDate.getUTCMonth() + 1, endDate.getUTCDate(), end.h, end.mi, tz);
  } else if (start) {
    endsAt = startsAt + DEFAULT_PARTY_HOURS * 3_600_000;
  } else {
    const next = new Date(Date.UTC(date.y, date.mo - 1, date.d + 1));
    endsAt = zonedTimeToUtc(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), 0, 0, tz);
  }
  return { startsAt, endsAt };
}

/** "EST", "GMT+1"… for the party's zone on the party date. */
export function timeZoneAbbreviation(timeZone: string | null | undefined, atMs: number): string {
  const zone = safeTimeZone(timeZone);
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" }).formatToParts(atMs);
    return parts.find((p) => p.type === "timeZoneName")?.value ?? zone;
  } catch {
    return zone;
  }
}

/** "5:30 PM" (plus "Sat" when it falls on another day than `sameDayAs`) in a given zone. Pure. */
export function formatZonedTime(ms: number, zoneIn: string | null | undefined, sameDayAs?: number): string {
  const timeZone = safeTimeZone(zoneIn);
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(ms);
  if (sameDayAs === undefined) return time;
  const day = (v: number) => new Intl.DateTimeFormat("en-US", { dateStyle: "short", timeZone }).format(v);
  if (day(ms) === day(sameDayAs)) return time;
  return `${new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone }).format(ms)} ${time}`;
}

/** "New York", "Los Angeles" from "America/New_York". */
export function timeZoneCity(timeZone: string | null | undefined): string {
  const zone = safeTimeZone(timeZone);
  if (zone === "UTC") return "UTC";
  const last = zone.split("/").pop() ?? zone;
  return last.replace(/_/g, " ");
}

const COMMON_ZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Phoenix",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/Toronto",
  "America/Vancouver",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Paris",
  "Europe/Berlin",
  "Australia/Sydney",
  "UTC",
];

/** Every IANA zone the runtime knows (common ones first). */
export function listTimeZones(): string[] {
  let all: string[] = [];
  try {
    all = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
  } catch {
    all = [];
  }
  const rest = all.filter((z) => !COMMON_ZONES.includes(z));
  return [...COMMON_ZONES, ...rest];
}
