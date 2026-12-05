import { NextResponse, type NextRequest } from "next/server";
import { emailSiteUrl } from "@/lib/email/resend";
import { toE164, validTwilioSignature } from "@/lib/messaging/providers";
import { classifyKeyword, helpSms, isStandardStop, startSms, stopSms, supportContact, unknownReplySms } from "@/lib/messaging/sms-copy";
import { createJobClient } from "@/lib/supabase/job";

/**
 * Twilio inbound SMS webhook (Messaging Service or number > "A message comes in" > POST).
 * Validates the X-Twilio-Signature, records STOP / START keywords, and answers HELP.
 *
 * SMS_KEYWORD_REPLIES=app (default): this route replies to HELP, START and other texts.
 * SMS_KEYWORD_REPLIES=twilio: Twilio Advanced Opt-Out sends the replies; this route only records.
 * STOP is always recorded here; its confirmation comes from Twilio (carriers block other replies).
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

  if (from && (keyword === "stop" || keyword === "start" || keyword === "help")) {
    const { error } = await createJobClient().rpc("sms_record_keyword", { p_secret: secret, p_phone: from, p_action: keyword });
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
  return twiml(unknownReplySms());
}
