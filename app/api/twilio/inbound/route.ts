import { NextResponse, type NextRequest } from "next/server";
import { emailSiteUrl } from "@/lib/email/resend";
import { canText, sendSms, smsConfigured, toE164, validTwilioSignature } from "@/lib/messaging/providers";
import { classifyKeyword, helpSms, invitationSms, isStandardStop, startSms, stopSms, supportContact } from "@/lib/messaging/sms-copy";
import { createJobClient } from "@/lib/supabase/job";

/**
 * Twilio inbound SMS webhook (Messaging Service or number > "A message comes in" > POST).
 * Validates the X-Twilio-Signature, then:
 *   YES / Y   confirms every invitation waiting on this number and sends each one
 *             its invitation link ("You’re confirmed! Here’s your invitation: …").
 *             Unknown or opted-out number: nothing is sent.
 *   STOP …    records the opt-out (always).
 *   START     lifts the opt-out (guests who had replied YES get texts again).
 *   HELP      nothing to record.
 *   anything else: no reply (the campaign lists no other message).
 *
 * SMS_KEYWORD_REPLIES=app (default): this route answers HELP and START with the
 * standard replies (and STOP for plain-language requests Twilio doesn't catch).
 * SMS_KEYWORD_REPLIES=twilio: Twilio Advanced Opt-Out sends those replies; this
 * route only records. In Twilio, remove YES from the opt-in keywords, or Twilio
 * will also answer YES with its own resubscribe message.
 */
function twiml(message: string | null) {
  const body = message
    ? `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${message.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</Message></Response>`
    : `<?xml version="1.0" encoding="UTF-8"?><Response></Response>`;
  return new NextResponse(body, { status: 200, headers: { "Content-Type": "text/xml; charset=utf-8" } });
}

/** The URL Twilio signed: TWILIO_WEBHOOK_URL if set, else the public URL of this request. */
function signedUrl(request: NextRequest): string {
  const configured = process.env.TWILIO_WEBHOOK_URL?.trim();
  if (configured) return configured;
  const proto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  const url = new URL(request.url);
  return `${proto}://${host}${url.pathname}${url.search}`;
}

export async function POST(request: NextRequest) {
  const token = process.env.TWILIO_AUTH_TOKEN;
  const secret = process.env.CRON_SECRET;
  if (!token || !secret || secret.length < 24) {
    return NextResponse.json({ error: "Texting isn't configured" }, { status: 503 });
  }

  const form = await request.formData();
  const params: Record<string, string> = {};
  for (const [key, value] of form.entries()) if (typeof value === "string") params[key] = value;

  if (!validTwilioSignature(token, signedUrl(request), params, request.headers.get("x-twilio-signature"))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
  }

  const from = toE164(params.From ?? "");
  const keyword = classifyKeyword(params.Body ?? "");
  const appReplies = (process.env.SMS_KEYWORD_REPLIES ?? "app") !== "twilio";
  const job = createJobClient();

  if (keyword === "yes") {
    if (from && canText(from)) await confirmYes(job, secret, from);
    return twiml(null);
  }

  if (from && (keyword === "stop" || keyword === "start" || keyword === "help")) {
    const { error } = await job.rpc("sms_record_keyword", { p_secret: secret, p_phone: from, p_action: keyword });
    if (error) {
      console.error("sms_record_keyword", error);
      // Ask Twilio to retry: an opt-out must never be lost.
      if (keyword === "stop") return NextResponse.json({ error: "Could not record opt-out" }, { status: 500 });
    }
  }

  // Standard keywords: Twilio Advanced Opt-Out confirms them. Plain-language
  // revocations ("please stop texting me") aren't seen by Twilio, so we confirm.
  if (keyword === "stop") return twiml(appReplies && !isStandardStop(params.Body ?? "") ? stopSms() : null);
  if (!appReplies) return twiml(null);
  const site = emailSiteUrl();
  const origin = site.ok ? site.url : "https://www.yulersvp.com";
  if (keyword === "help") return twiml(helpSms(origin, supportContact()));
  if (keyword === "start") return twiml(startSms());
  // Any other text: no reply.
  return twiml(null);
}

/** YES: confirm waiting invitations for this number and send one invitation text each. */
async function confirmYes(job: ReturnType<typeof createJobClient>, secret: string, from: string) {
  const { data, error } = await job.rpc("sms_record_yes", { p_secret: secret, p_phone: from });
  if (error) {
    console.error("sms_record_yes", error);
    return;
  }
  const claims = (data ?? []) as { send_id: string; token: string; to_phone: string }[];
  for (const c of claims) {
    const sent = smsConfigured()
      ? await sendSms({ to: c.to_phone, body: invitationSms(c.token) })
      : ({ ok: false, error: "Texting isn't configured" } as const);
    const { error: finishError } = await job.rpc("sms_finish_send", {
      p_send_id: c.send_id,
      p_ok: sent.ok,
      p_provider_id: sent.ok ? sent.id : null,
      p_error: sent.ok ? null : sent.error,
      p_secret: secret,
    });
    if (finishError) console.error("sms_finish_send", finishError);
  }
}
