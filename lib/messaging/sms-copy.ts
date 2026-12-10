/**
 * Every text YuleRSVP can send, in one place. These are the exact messages
 * registered with the Twilio A2P 10DLC campaign (web-form checkbox opt-in):
 * do not change the wording. sms-compliance.md quotes them verbatim.
 *
 * v6.12: matched to the registered samples exactly. Every text ends with
 * " Sent via YuleRSVP by <host name>." (the party host's name; the opt-in welcome
 * uses the host of the invitation the guest opted in on). Plain ASCII apostrophes
 * keep every text GSM-7 (fewer billed segments); see smsSegments.
 *
 * App-sent texts (only to numbers that opted in with the checkbox):
 *   1. optInWelcomeSms  right after the guest ticks the box and submits (once per number)
 *   2. invitationSms    host-triggered
 *   3. reminderSms      host-triggered, party day only, card must have a start time
 *   4. santaSms         host-triggered, guest has a Secret Santa match
 * Keyword replies (HELP / START, and STOP for plain-language requests) are
 * the standard replies below, sent by the webhook only when
 * SMS_KEYWORD_REPLIES=app; with "twilio", Twilio Advanced Opt-Out answers.
 */

export const SMS_BRAND = "YuleRSVP";
/** Stored with each checkbox opt-in (sms_subscribers.consent_version). */
export const CONSENT_VERSION = "sms-v3-2026-12";
/** Exact checkbox label on the invitation page (also stored with each opt-in). */
export const SMS_TERMS_URL = "https://www.yulersvp.com/terms";
export const SMS_PRIVACY_URL = "https://www.yulersvp.com/privacy";
export const CONSENT_LABEL = `Join YuleRSVP texts to get party invitations and reminders. Msg & data rates may apply. Reply STOP to cancel. Terms: ${SMS_TERMS_URL} Privacy: ${SMS_PRIVACY_URL}`;
/** Per guest per party: up to 3 invitation texts, a reminder and a Secret Santa notice. */
export const MAX_MESSAGES_PER_EVENT = 5;
export const MAX_INVITATION_TEXTS = 3;

/** Links in texts always use the registered public host (never localhost or a preview URL). */
export const SMS_SITE = "https://www.yulersvp.com";

export function smsInviteLink(token: string): string {
  return `${SMS_SITE}/invite/${encodeURIComponent(token)}`;
}

/** Used when the host has no usable name. */
export const SMS_HOST_FALLBACK = "your host";
const SMS_HOST_MAX = 40;
/** Letters that don't decompose to a GSM-7 base letter. */
const NAME_TRANSLIT: Record<string, string> = { "Ł": "L", "ł": "l", "Đ": "D", "đ": "d", "ı": "i", "Ħ": "H", "ħ": "h", "ŀ": "l", "Ŀ": "L" };

/**
 * The host's name as it goes in a text: trimmed, at most 40 characters, GSM-7 letters only
 * (accents outside GSM-7 are dropped to their base letter, other symbols removed), with no
 * trailing dot (the text adds its own). Falls back to "your host".
 */
export function smsHostName(raw: string | null | undefined): string {
  let out = "";
  for (const ch0 of (raw ?? "").replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u2010-\u2015]/g, "-")) {
    let ch = ch0;
    if (/\s/.test(ch)) ch = " ";
    else if (!GSM7_NAME.includes(ch)) {
      const base = NAME_TRANSLIT[ch] ?? ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      ch = base.length === 1 && GSM7_NAME.includes(base) ? base : "";
    }
    out += ch;
  }
  out = out.replace(/\s+/g, " ").trim();
  if (out.length > SMS_HOST_MAX) {
    const cut = out.slice(0, SMS_HOST_MAX);
    const sp = cut.lastIndexOf(" ");
    out = (sp >= 20 ? cut.slice(0, sp) : cut).trim();
  }
  out = out.replace(/[\s.,;:!?'-]+$/, "").replace(/^[\s.,;:!?'-]+/, "");
  return /[A-Za-z\u00c0-\u00ff\u0394-\u03a9]/.test(out) ? out : SMS_HOST_FALLBACK;
}

const sentBy = (host: string | null | undefined) => ` Sent via YuleRSVP by ${smsHostName(host)}.`;

/** 1. Sent once per number, right after the guest opts in on the invitation page. */
export function optInWelcomeSms(host: string | null | undefined): string {
  return "You're opted in to YuleRSVP texts. You'll receive party invitations and optional reminders. Msg & data rates may apply. Reply STOP to cancel. Reply HELP for help." + sentBy(host);
}

/** 2. Host-triggered invitation link. */
export function invitationSms(token: string, host: string | null | undefined): string {
  return `You're invited to a party. Details: ${smsInviteLink(token)} Reply STOP to opt out.` + sentBy(host);
}

/** 3. Host-triggered on the day of the party. `time` like "7pm" or "7:30pm" (see smsTime). */
export function reminderSms(time: string, token: string, host: string | null | undefined): string {
  return `Reminder: The party is today at ${time}. Details: ${smsInviteLink(token)} Reply STOP to opt out.` + sentBy(host);
}

/** 4. Host-triggered once the guest has a Secret Santa match. */
export function santaSms(token: string, host: string | null | undefined): string {
  return `Your Secret Santa match is ready! View details: ${smsInviteLink(token)} Reply STOP to opt out.` + sentBy(host);
}

/** "19:00" / "19:00:00" -> "7pm", "19:30" -> "7:30pm", "00:15" -> "12:15am". Null if unparseable. */
export function smsTime(partyTime: string | null | undefined): string | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(partyTime ?? "");
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${min ? `:${String(min).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
}

/* ---- Standard keyword replies -------------------------------------------- */

/** 5. HELP reply, as registered (v6.12). `host`: the host who last texted this number, if known. */
export function helpSms(contact: string, host: string | null | undefined): string {
  return `${SMS_BRAND}: Reply HELP for help or contact ${contact}. Reply STOP to cancel.` + sentBy(host);
}

export function stopSms(): string {
  return `${SMS_BRAND}: You're unsubscribed and won't get more texts. Reply START to resubscribe.`;
}

export function startSms(): string {
  return `${SMS_BRAND}: You're resubscribed to party texts, up to ${MAX_MESSAGES_PER_EVENT} messages per event. Message and data rates may apply. Reply HELP for help, STOP to opt out.`;
}

/** Support contact shown in HELP replies and the legal pages. */
export function supportContact(): string {
  return process.env.SUPPORT_EMAIL?.trim() || "support@yulersvp.com";
}

/* ---- Inbound keywords ----------------------------------------------------- */

export type Keyword = "stop" | "start" | "help" | null;

const STOP = new Set(["STOP", "STOPALL", "STOP ALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "REVOKE", "OPTOUT", "OPT OUT"]);
const START = new Set(["START", "UNSTOP"]);
const HELP = new Set(["HELP", "INFO"]);

const normalize = (body: string) => body.trim().toUpperCase().replace(/[.!?,;:'"\u2018\u2019\u201c\u201d]+/g, "").replace(/\s+/g, " ").trim();

/** True for the standard opt-out keywords that Twilio Advanced Opt-Out already confirms. */
export function isStandardStop(body: string): boolean {
  return STOP.has(normalize(body));
}

/** Classify an inbound text. Also honors plain-language revocations ("please stop texting me"). */
export function classifyKeyword(body: string): Keyword {
  const norm = normalize(body);
  if (STOP.has(norm)) return "stop";
  if (START.has(norm)) return "start";
  if (HELP.has(norm)) return "help";
  if (/\b(STOP|UNSUBSCRIBE|OPT ?OUT|REVOKE|REMOVE ME)\b/.test(norm)) return "stop";
  return null;
}

/* ---- Segments (cost) ------------------------------------------------------ */

const GSM7 =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM7_EXT = "^{}\\[~]|€\f";
/** Characters allowed in a host name in a text: GSM-7 basic set without line breaks or quotes. */
const GSM7_NAME = GSM7.replace(/[\n\r"]/g, "");

/** SMS encoding and segment count (Twilio bills per segment). */
export function smsSegments(body: string): { encoding: "GSM-7" | "UCS-2"; units: number; segments: number } {
  let gsm = true;
  let units = 0;
  for (const ch of body) {
    if (GSM7.includes(ch)) units += 1;
    else if (GSM7_EXT.includes(ch)) units += 2;
    else {
      gsm = false;
      break;
    }
  }
  if (gsm) return { encoding: "GSM-7", units, segments: units <= 160 ? 1 : Math.ceil(units / 153) };
  // UCS-2: characters outside the BMP (emoji) take two units.
  const ucs = [...body].reduce((n, ch) => n + (ch.codePointAt(0)! > 0xffff ? 2 : 1), 0);
  return { encoding: "UCS-2", units: ucs, segments: ucs <= 70 ? 1 : Math.ceil(ucs / 67) };
}

/* ---- Allow-list ----------------------------------------------------------- */

/**
 * True only for the four registered app-sent texts, each ending in
 * " Sent via YuleRSVP by <host name>." with a host name smsHostName() would produce.
 * sendSms() refuses anything else, so no code path can send an unregistered message.
 */
export function isRegisteredSms(body: string): boolean {
  const host = /^[\s\S]* Sent via YuleRSVP by ([^\n]{1,40})\.$/.exec(body)?.[1];
  if (!host || smsHostName(host) !== host) return false;
  if (body === optInWelcomeSms(host)) return true;
  const token = /\/invite\/([A-Za-z0-9_-]{16,200}) /.exec(body)?.[1];
  if (!token) return false;
  if (body === invitationSms(token, host) || body === santaSms(token, host)) return true;
  const time = /^Reminder: The party is today at ((?:1[0-2]|[1-9])(?::[0-5]\d)?(?:am|pm))\. /.exec(body)?.[1];
  return Boolean(time && body === reminderSms(time, token, host));
}

/** US/Canada number to E.164 (+1XXXXXXXXXX), or null. */
export function toUsE164(input: string | null | undefined): string | null {
  const d = (input ?? "").replace(/\D/g, "");
  if (d.length === 10 && /^[2-9]/.test(d)) return `+1${d}`;
  if (d.length === 11 && d.startsWith("1") && /^[2-9]/.test(d.slice(1))) return `+${d}`;
  return null;
}

/** Now (ms) and today's date (YYYY-MM-DD) in the party's time zone: the reminder says "today". */
export function partyClock(timeZone: string | null | undefined): { now: number; today: string } {
  const now = Date.now();
  let today: string;
  try {
    today = new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  }
  return { now, today };
}
