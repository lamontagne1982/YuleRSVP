import { safeTimeZone } from "@/lib/party-time";
/**
 * v6.14 phone dial-in prompts. Plain text (what the caller hears), shared by the Twilio
 * voice webhook (app/api/twilio/voice/route.ts) and the tour (lib/tour/dialin.ts), so the
 * tour always matches the real phone line word for word.
 * Write the brand as "Yule R.S.V.P." here: the webhook turns it into SSML that says
 * "Yule", then the letters R, S, V, P.
 */
export const DIALIN_VOICE = "Polly.Joanna-Neural";

export const DIALIN_PROMPTS = {
  welcome:
    "Hi, and welcome to Yule R.S.V.P., where family gets together for the holidays. Please enter your seven digit party code, then press pound.",
  noCode: "We didn't hear a code. No problem, please check your invitation and call us again. Goodbye.",
  wrongCode: "Hmm, that code didn't match a party.",
  tryAgain: "Please enter the seven digit code again, then press pound.",
  wrongCodeBye: "Please check the code on your invitation and call us again. Goodbye.",
  connect: (title: string) => "Wonderful, connecting you to " + title + ". Everyone will hear you, so go ahead and say hello!",
  callEnded: "The call has ended. Thanks for joining us. Goodbye.",
  ended: "Thanks for calling. This party has ended. We hope you had a wonderful time. Goodbye.",
  locked: "The host has paused new arrivals for just a moment. Please call back in a few minutes. Goodbye.",
  error: "Sorry, something went wrong on our end. Please try again in a minute. Goodbye.",
  unavailable: "Sorry, phone dial-in isn't available right now. Please use the link in your invitation. Goodbye.",
} as const;

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** "Yule", a short pause, then R, S, V, P spelled one by one. */
const BRAND_SSML = 'Yule<break time="200ms"/> <say-as interpret-as="characters">RSVP</say-as>';

/** SSML body for one prompt: escaped text, the brand spelled out, slightly slower. */
export function promptSsml(text: string): string {
  const body = text
    .split("Yule R.S.V.P.")
    .map(xml)
    .join(BRAND_SSML);
  return '<prosody rate="92%">' + body + "</prosody>";
}

/* ---------- v6.14: the "not yet" message, with the day and date ---------- */

function zoneName(ms: number, zone: string, style: "longGeneric" | "long"): string {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: style }).formatToParts(ms).find((p) => p.type === "timeZoneName")?.value ?? "";
  } catch {
    return "";
  }
}

/**
 * Plain-English time zone for speech: "Eastern time", "Pacific time", "Central European time".
 * Uses the generic name (no Standard/Daylight), falls back to the standard name, then the city.
 */
export function spokenTimeZone(zoneIn: string | null | undefined, atMs: number): string {
  const zone = safeTimeZone(zoneIn);
  if (zone === "UTC") return "UTC";
  for (const style of ["longGeneric", "long"] as const) {
    const name = zoneName(atMs, zone, style);
    if (name && !/^GMT/i.test(name)) return name.replace(/Time/g, "time");
  }
  return (zone.split("/").pop() ?? zone).replace(/_/g, " ") + " time";
}

function part(ms: number, zone: string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-US", { ...opts, timeZone: zone }).format(ms);
}

/** "Tuesday, December 15" (adds ", 2027" only when it's a different year than now). */
export function spokenDayDate(ms: number, zoneIn: string | null | undefined, nowMs = Date.now()): string {
  const zone = safeTimeZone(zoneIn);
  const base = part(ms, zone, { weekday: "long", month: "long", day: "numeric" });
  const year = part(ms, zone, { year: "numeric" });
  return year === part(nowMs, zone, { year: "numeric" }) ? base : base + ", " + year;
}

/** "2:09 PM" */
export function spokenClock(ms: number, zoneIn: string | null | undefined): string {
  return part(ms, safeTimeZone(zoneIn), { hour: "numeric", minute: "2-digit" });
}

function sameDay(a: number, b: number, zone: string): boolean {
  const k = (v: number) => part(v, zone, { year: "numeric", month: "numeric", day: "numeric" });
  return k(a) === k(b);
}

/**
 * "This party starts Tuesday, December 15 at 2:09 PM Eastern time. The phone line opens at
 * 1:39 PM. Please call back then."
 */
export function notYetMessage(startsAt: number, opensAt: number, zoneIn: string | null | undefined, nowMs = Date.now()): string {
  const zone = safeTimeZone(zoneIn);
  const opens = sameDay(opensAt, startsAt, zone) ? spokenClock(opensAt, zone) : spokenDayDate(opensAt, zone, nowMs) + " at " + spokenClock(opensAt, zone);
  return (
    "This party starts " + spokenDayDate(startsAt, zone, nowMs) + " at " + spokenClock(startsAt, zone) + " " + spokenTimeZone(zone, startsAt) +
    ". The phone line opens at " + opens + ". Please call back then."
  );
}

/* ---------- v6.14: let phone callers in when the host opened the room early ---------- */

export type Admission = "connect" | "not_yet" | "ended" | "locked";

/**
 * Decide what a caller with the right code gets. Same order as before, except that before the
 * phone line's opening time we ask whether the room is already live (the host opened it early).
 * roomLive: true = someone is in the LiveKit room, false = nobody, null = couldn't tell (fall back to the time rule).
 * After the party has ended, or while the host has locked the room, callers are never let in.
 */
export async function decideAdmission(opts: {
  now: number;
  opensAt: number;
  endsAt: number;
  locked: boolean;
  roomLive: () => Promise<boolean | null>;
}): Promise<Admission> {
  if (opts.now >= opts.endsAt + 15 * 60_000) return "ended";
  if (opts.locked) return "locked";
  if (opts.now >= opts.opensAt) return "connect";
  let live: boolean | null = null;
  try {
    live = await opts.roomLive();
  } catch {
    live = null;
  }
  return live === true ? "connect" : "not_yet";
}
