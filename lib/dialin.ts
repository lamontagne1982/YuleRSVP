import "server-only";
import { isLiveConfigured } from "@/lib/live-config";

/**
 * v6.9 phone dial-in (off by default). Callers dial the site's Twilio number, enter the
 * party's 7-digit code, and /api/twilio/voice connects them into the party's video room
 * through LiveKit SIP (audio only). Nothing about dial-in shows anywhere until ALL of
 * these are set: DIALIN_ENABLED=true, TWILIO_VOICE_NUMBER, LIVEKIT_SIP_URI,
 * LIVEKIT_SIP_USERNAME, LIVEKIT_SIP_PASSWORD (plus the existing TWILIO_AUTH_TOKEN,
 * CRON_SECRET and LiveKit keys). See UPDATE-6.9.md for the setup.
 */
export type DialinConfig = { number: string; display: string; sipHost: string; sipUser: string; sipPass: string };

function e164(raw: string): string | null {
  const d = raw.replace(/[^0-9+]/g, "");
  if (/^\+1[2-9][0-9]{9}$/.test(d)) return d;
  if (/^1[2-9][0-9]{9}$/.test(d)) return "+" + d;
  if (/^[2-9][0-9]{9}$/.test(d)) return "+1" + d;
  return null;
}

/** "(555) 123-4567" for a +1 number. */
export function displayPhone(n: string): string {
  const d = n.replace(/\D/g, "").slice(-10);
  return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6);
}

/** "sip:abc.sip.livekit.cloud" or "abc.sip.livekit.cloud" -> "abc.sip.livekit.cloud". */
function sipHost(raw: string): string | null {
  const host = raw.trim().replace(/^sips?:/i, "").replace(/^\/\//, "").replace(/[;?/].*$/, "");
  return /^[A-Za-z0-9.-]+(:[0-9]{2,5})?$/.test(host) ? host : null;
}

export function dialinConfig(): DialinConfig | null {
  if ((process.env.DIALIN_ENABLED ?? "").trim() !== "true") return null;
  const number = e164(process.env.TWILIO_VOICE_NUMBER ?? "");
  const host = sipHost(process.env.LIVEKIT_SIP_URI ?? "");
  const sipUser = (process.env.LIVEKIT_SIP_USERNAME ?? "").trim();
  const sipPass = (process.env.LIVEKIT_SIP_PASSWORD ?? "").trim();
  if (!number || !host || !sipUser || !sipPass) return null;
  if (!process.env.TWILIO_AUTH_TOKEN || (process.env.CRON_SECRET ?? "").length < 24 || !isLiveConfigured()) return null;
  return { number, display: displayPhone(number), sipHost: host, sipUser, sipPass };
}

/** What guests and hosts see: the number and the code (null when dial-in is off). */
export function dialinFor(code: string | null | undefined): { number: string; display: string; code: string } | null {
  const cfg = dialinConfig();
  if (!cfg || !code || !/^[1-9][0-9]{6}$/.test(code)) return null;
  return { number: cfg.number, display: cfg.display, code };
}

/** One plain sentence for emails. */
export function dialinSentence(d: { display: string; code: string }): string {
  return "Prefer the phone? Call " + d.display + " and enter " + d.code + ". Audio only, no app or internet needed.";
}
