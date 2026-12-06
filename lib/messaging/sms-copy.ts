/**
 * Every text YuleRSVP can send, in one place. These are the exact messages
 * registered with the Twilio A2P 10DLC campaign: do not change the wording.
 * /workspace docs (sms-compliance.md) quote them verbatim.
 *
 * App-sent texts (host-initiated flow):
 *   1. confirmRequestSms  host enters a number and taps "Text invite"
 *   2. invitationSms      automatic, only after the guest replies YES
 *   3. reminderSms        host-triggered, YES guests only, party day only
 *   4. santaSms           host-triggered, YES guests with a Secret Santa match
 * Keyword replies (HELP / START, and STOP for plain-language requests) are
 * the standard replies below, sent by the webhook only when
 * SMS_KEYWORD_REPLIES=app; with "twilio", Twilio Advanced Opt-Out answers.
 */

export const SMS_BRAND = "YuleRSVP";
/** Stored on invitations.sms_consent_version when the guest replies YES. */
export const CONSENT_VERSION = "sms-v3-yes-2026-12";
/** Per guest per event: up to 3 confirmation requests, the invitation, a reminder and a Secret Santa notice. */
export const MAX_MESSAGES_PER_EVENT = 6;
export const MAX_CONFIRM_REQUESTS = 3;

/** Links in texts always use the registered public host (never localhost or a preview URL). */
export const SMS_SITE = "https://www.yulersvp.com";

export function smsInviteLink(token: string): string {
  return `${SMS_SITE}/invite/${encodeURIComponent(token)}`;
}

/** 1. Sent when the host texts the invitation. Nothing else goes out until the guest replies YES. */
export function confirmRequestSms(hostName: string): string {
  return `${hostName} invited you to a party on YuleRSVP. Reply YES to receive the invitation and any messages or reminders the host chooses to send. Msg & data rates may apply. Reply HELP for help, STOP to cancel. Terms: https://www.yulersvp.com/terms Privacy: https://www.yulersvp.com/privacy`;
}

/** 2. Sent automatically when the guest replies YES. */
export function invitationSms(token: string): string {
  return `You\u2019re confirmed! Here\u2019s your invitation: ${smsInviteLink(token)} Msg & data rates may apply. Reply STOP to opt out.`;
}

/** 3. Host-triggered on the day of the party. `time` like "7pm" or "7:30pm" (see smsTime). */
export function reminderSms(time: string, token: string): string {
  return `Reminder: The party is today at ${time}. Details: ${smsInviteLink(token)} Reply STOP to opt out.`;
}

/** 4. Host-triggered once the guest has a Secret Santa match. */
export function santaSms(token: string): string {
  return `Your Secret Santa match is ready! View details: ${smsInviteLink(token)} Reply STOP to opt out.`;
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

/* ---- Standard keyword replies (unchanged from v6.1) ---------------------- */

export function helpSms(siteUrl: string, contact: string): string {
  return `${SMS_BRAND}: Texts about party invitations you signed up for. Help: ${siteUrl}/sms-terms or ${contact}. Message and data rates may apply. Reply STOP to opt out.`;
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

export type Keyword = "stop" | "start" | "help" | "yes" | null;

const STOP = new Set(["STOP", "STOPALL", "STOP ALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "REVOKE", "OPTOUT", "OPT OUT"]);
const START = new Set(["START", "UNSTOP"]);
const YES = new Set(["YES", "Y"]);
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
  if (YES.has(norm)) return "yes";
  if (/\b(STOP|UNSUBSCRIBE|OPT ?OUT|REVOKE|REMOVE ME)\b/.test(norm)) return "stop";
  return null;
}

/* ---- Segments (cost) ------------------------------------------------------ */

const GSM7 =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM7_EXT = "^{}\\[~]|€\f";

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
 * True only for the four registered texts. sendSms() refuses anything else, so
 * no code path can send an unregistered message.
 */
export function isRegisteredSms(body: string): boolean {
  const tail = confirmRequestSms("");
  if (body.endsWith(tail)) {
    const host = body.slice(0, -tail.length);
    return host.trim().length > 0 && host.length <= 60 && !/[\r\n]/.test(host);
  }
  const token = /\/invite\/([A-Za-z0-9_-]{16,200}) /.exec(body)?.[1];
  if (!token) return false;
  if (body === invitationSms(token) || body === santaSms(token)) return true;
  const time = /^Reminder: The party is today at (\d{1,2}(?::\d{2})?(?:am|pm))\. /.exec(body)?.[1];
  return Boolean(time && body === reminderSms(time, token));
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
