/**
 * Every text YuleRSVP sends, in one place. /workspace docs (sms-compliance.md)
 * quote these exactly; change CONSENT_VERSION whenever the opt-in wording changes.
 */

import { inSentence } from "@/lib/grammar";

const sentenceCase = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export const SMS_BRAND = "YuleRSVP";
export const CONSENT_VERSION = "sms-v2-2026-12";
/** Max automated texts per event: sign-up confirmation, party-day reminder, Secret Santa match + reminder (the only texts the app sends). */
export const MAX_MESSAGES_PER_EVENT = 6;

/** The opt-in checkbox label (unchecked by default). Links are rendered next to it. */
export function consentLabel(): string {
  return `Text me about this party: a sign-up confirmation, a party-day reminder, and Secret Santa match and reminder texts if I join. ${SMS_BRAND} will send up to ${MAX_MESSAGES_PER_EVENT} messages per event. Consent isn't required to RSVP. Message and data rates may apply. Reply STOP to opt out, HELP for help.`;
}

export function confirmationSms(hostName: string | null): string {
  const party = hostName ? `${hostName}'s party` : "your party invitation";
  return `${SMS_BRAND}: You're signed up for texts about ${party}: a party-day reminder and, if you join the Secret Santa, your match and a reminder. Up to ${MAX_MESSAGES_PER_EVENT} messages per event. Message and data rates may apply. Reply HELP for help, STOP to opt out.`;
}

export function partyDaySms(input: { title: string; when: string; virtual: boolean; opensMinutes: number; link: string }): string {
  const room = input.virtual
    ? ` The video room opens ${input.opensMinutes > 0 ? `${input.opensMinutes} min early` : "at the start"}: ${input.link}`
    : ` Details: ${input.link}`;
  return `${SMS_BRAND}: Today's the day! ${sentenceCase(inSentence(input.title))} starts ${input.when}.${room} Reply STOP to opt out.`;
}

export function helpSms(siteUrl: string, contact: string): string {
  return `${SMS_BRAND}: Texts about party invitations you signed up for. Help: ${siteUrl}/sms-terms or ${contact}. Message and data rates may apply. Reply STOP to opt out.`;
}

export function stopSms(): string {
  return `${SMS_BRAND}: You're unsubscribed and won't get more texts. Reply START to resubscribe.`;
}

export function startSms(): string {
  return `${SMS_BRAND}: You're resubscribed to party texts, up to ${MAX_MESSAGES_PER_EVENT} messages per event. Message and data rates may apply. Reply HELP for help, STOP to opt out.`;
}

export function unknownReplySms(): string {
  return `${SMS_BRAND}: This number can't read replies. To RSVP or change your answer, open your invitation link. Reply HELP for help, STOP to opt out.`;
}

/** Support contact shown in HELP replies and the legal pages. */
export function supportContact(): string {
  return process.env.SUPPORT_EMAIL?.trim() || "support@yulersvp.com";
}

export type Keyword = "stop" | "start" | "help" | null;

const STOP = new Set(["STOP", "STOPALL", "STOP ALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "REVOKE", "OPTOUT", "OPT OUT"]);
const START = new Set(["START", "UNSTOP", "YES"]);
const HELP = new Set(["HELP", "INFO"]);

/** Classify an inbound text. Also honors plain-language revocations ("please stop texting me"). */
/** True for the standard opt-out keywords that Twilio Advanced Opt-Out already confirms. */
export function isStandardStop(body: string): boolean {
  return STOP.has(body.trim().toUpperCase().replace(/[.!?,;:'"]+/g, "").replace(/\s+/g, " "));
}

export function classifyKeyword(body: string): Keyword {
  const norm = body.trim().toUpperCase().replace(/[.!?,;:'"]+/g, "").replace(/\s+/g, " ");
  if (STOP.has(norm)) return "stop";
  if (START.has(norm)) return "start";
  if (HELP.has(norm)) return "help";
  if (/\b(STOP|UNSUBSCRIBE|OPT ?OUT|REVOKE|REMOVE ME)\b/.test(norm)) return "stop";
  return null;
}
