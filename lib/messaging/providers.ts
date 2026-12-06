import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import type { SendResult } from "@/lib/email/resend";
import { isRegisteredSms } from "@/lib/messaging/sms-copy";

/**
 * SMS (Twilio). Email lives in lib/email/resend.ts (official Resend SDK).
 * Sender: TWILIO_MESSAGING_SERVICE_SID (MG…, a Messaging Service holding your
 * number) or TWILIO_FROM_NUMBER (a toll-free or local number, or an MG… SID).
 * Nothing here depends on the number type: toll-free verification or A2P 10DLC
 * registration is done in Twilio, not in the app. Texts go to US/Canada numbers (+1).
 * v6.3: the only callers are lib/messaging/host-sms.ts (host-triggered texts) and the
 * opt-in checkbox action (joinTexts, the one welcome text). Every send is claimed
 * first in the database (sms_host_claim / sms_opt_in), which enforces the site-wide
 * opt-in, STOP and rate limits, and sendSms() itself refuses any body that isn't one
 * of the four registered texts, and any number that isn't +1.
 */
export function smsConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      (process.env.TWILIO_MESSAGING_SERVICE_SID || process.env.TWILIO_FROM_NUMBER),
  );
}

/** The sender parameter for the Messages API. */
function senderParam(): [string, string] {
  const service = process.env.TWILIO_MESSAGING_SERVICE_SID?.trim();
  if (service) return ["MessagingServiceSid", service];
  const from = process.env.TWILIO_FROM_NUMBER!.trim();
  if (from.startsWith("MG")) return ["MessagingServiceSid", from];
  // "(888) 555-0142" or "1-888-555-0142" in the env var still works.
  return ["From", toE164(from) ?? from];
}

/**
 * Twilio request signature: base64(HMAC-SHA1(auth token, URL + each POST param
 * name+value sorted by name)). https://www.twilio.com/docs/usage/webhooks/webhooks-security
 */
export function twilioSignature(authToken: string, url: string, params: Record<string, string>): string {
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  return createHmac("sha1", authToken).update(Buffer.from(data, "utf8")).digest("base64");
}

export function validTwilioSignature(authToken: string, url: string, params: Record<string, string>, header: string | null): boolean {
  if (!header) return false;
  const expected = Buffer.from(twilioSignature(authToken, url, params));
  const got = Buffer.from(header);
  return expected.length === got.length && timingSafeEqual(expected, got);
}

async function readError(res: Response): Promise<string> {
  const text = await res.text().catch(() => "");
  try {
    const body = JSON.parse(text) as { message?: string; error?: string };
    return `${res.status} ${body.message ?? body.error ?? text}`.slice(0, 300);
  } catch {
    return `${res.status} ${text}`.slice(0, 300);
  }
}

/** Twilio Messages API (form-encoded, Basic auth). */
export async function sendSms(msg: { to: string; body: string }): Promise<SendResult> {
  if (!isRegisteredSms(msg.body)) {
    console.error("sendSms: refused a text that isn't one of the registered campaign messages");
    return { ok: false, error: "Not a registered message" };
  }
  if (!canText(msg.to)) return { ok: false, error: "Texts go only to US and Canadian numbers (+1)" };
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const base = process.env.TWILIO_API_BASE ?? "https://api.twilio.com";
  const params = new URLSearchParams({ To: msg.to, Body: msg.body });
  // A Messaging Service SID (MG...) or a plain number (toll-free or local) both work.
  const [key, value] = senderParam();
  params.set(key, value);
  try {
    const res = await fetch(`${base}/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return { ok: false, error: await readError(res) };
    const body = (await res.json().catch(() => ({}))) as { sid?: string };
    return { ok: true, id: body.sid ?? null };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Network error" };
  }
}

/** Automated texts go to US and Canadian numbers (+1): toll-free and A2P 10DLC senders are North America only. */
export function canText(e164: string): boolean {
  return /^\+1\d{10}$/.test(e164);
}

/** Best-effort E.164 for US/Canada numbers saved as "(555) 123-4567". Others must already start with +. */
export function toE164(phone: string): string | null {
  const trimmed = phone.trim();
  if (trimmed.startsWith("+")) {
    const digits = trimmed.slice(1).replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}
