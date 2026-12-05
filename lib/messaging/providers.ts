import "server-only";

import type { SendResult } from "@/lib/email/resend";

/** SMS (Twilio). Email lives in lib/email/resend.ts (official Resend SDK). */
export function smsConfigured(): boolean {
  return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER);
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
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const base = process.env.TWILIO_API_BASE ?? "https://api.twilio.com";
  const from = process.env.TWILIO_FROM_NUMBER!;
  const params = new URLSearchParams({ To: msg.to, Body: msg.body });
  // A Messaging Service SID (MG...) is recommended for A2P 10DLC; a plain number also works.
  params.set(from.startsWith("MG") ? "MessagingServiceSid" : "From", from);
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
