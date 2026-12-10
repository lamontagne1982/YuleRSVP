import { safeTimeZone } from "@/lib/party-time";
/**
 * v6.14 phone dial-in prompts. Plain text (what the caller hears), shared by the Twilio
 * voice webhook (app/api/twilio/voice/route.ts) and the tour (lib/tour/dialin.ts), so the
 * tour always matches the real phone line word for word.
 * Write the brand as "Yule R.S.V.P." here: the webhook turns it into SSML that says
 * "Yule", then the letters R, S, V, P.
 */
export const DIALIN_VOICE = "Polly.Joanna-Neural";

/** v6.15: how long the line waits for the code (seconds), and how many tries a caller gets. */
export const GATHER_TIMEOUT_SECONDS = 20;
export const MAX_CODE_TRIES = 3;
export const MAX_SILENCES = 2;

export const DIALIN_PROMPTS = {
  welcome:
    "Hi, and welcome to Yule R.S.V.P., where family gets together for the holidays. Please enter your seven digit party code, then press pound.",
  /** After the first stretch of silence (v6.15): a kind second chance. */
  takeYourTime: "Take your time. Please enter the seven digit party code from your invitation, then press pound.",
  /** After the second silence: a gentle goodbye. */
  quietBye: "I'm not hearing a code, so I'll let you go for now. Whenever you're ready, call us back with the code from your invitation. Goodbye!",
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
export function notYetMessage(
  startsAt: number,
  opensAt: number,
  zoneIn: string | null | undefined,
  nowMs = Date.now(),
  /** v6.16: the line opens relative to a moment: "half an hour before the gift exchange". */
  anchor: { lead: string; phrase: string } | null = null,
): string {
  const zone = safeTimeZone(zoneIn);
  const opens = sameDay(opensAt, startsAt, zone) ? spokenClock(opensAt, zone) : spokenDayDate(opensAt, zone, nowMs) + " at " + spokenClock(opensAt, zone);
  return (
    "This party starts " + spokenDayDate(startsAt, zone, nowMs) + " at " + spokenClock(startsAt, zone) + " " + spokenTimeZone(zone, startsAt) +
    ". The phone line opens at " + opens + (anchor ? ", " + anchor.lead + " before " + anchor.phrase : "") + ". Please call back then."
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


/* ---------- v6.15: the call's retry rules ---------- */

export type IvrAction =
  | { action: "welcome" }
  /** Silence once: ask again, kindly. Same try number (silence never uses up a wrong-code try). */
  | { action: "reprompt"; tryNo: number; silences: number }
  /** Silence twice: a gentle goodbye. */
  | { action: "bye_quiet" }
  /** A 7-digit code to look up. */
  | { action: "lookup"; tryNo: number }
  /** Not a 7-digit code, or not a party: ask again (next try number), or say goodbye after MAX_CODE_TRIES. */
  | { action: "retry"; tryNo: number }
  | { action: "bye_wrong" };

/**
 * What the next request means. Twilio calls the webhook (1) when the call starts (no try),
 * (2) when digits were entered (try = which attempt this was), and (3) when the Gather timed out with
 * nothing entered (quiet=1, silences = how many quiet stretches so far, including this one).
 * Silences and wrong codes are counted separately, so being slow never costs a wrong-code try.
 */
export function nextIvrAction(opts: { tryNo: number; quiet: boolean; silences: number; digits: string }): IvrAction {
  const tryNo = Number.isFinite(opts.tryNo) && opts.tryNo >= 1 ? Math.floor(opts.tryNo) : 0;
  if (opts.quiet) {
    if (opts.silences >= MAX_SILENCES) return { action: "bye_quiet" };
    return { action: "reprompt", tryNo: Math.max(1, tryNo), silences: Math.max(1, opts.silences) };
  }
  if (!tryNo) return { action: "welcome" };
  if (/^[0-9]{7}$/.test(opts.digits)) return { action: "lookup", tryNo };
  return wrongCodeAction(tryNo);
}

/** A wrong code (bad format or no such party) on try number tryNo. */
export function wrongCodeAction(tryNo: number): IvrAction {
  return tryNo < MAX_CODE_TRIES ? { action: "retry", tryNo: tryNo + 1 } : { action: "bye_wrong" };
}
