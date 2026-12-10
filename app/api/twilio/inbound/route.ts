import { NextResponse, type NextRequest } from "next/server";
import { toE164, validTwilioSignature } from "@/lib/messaging/providers";
import { publicHostName } from "@/lib/host-name";
import { classifyKeyword, helpSms, isStandardStop, startSms, stopSms, supportContact } from "@/lib/messaging/sms-copy";
import { createJobClient } from "@/lib/supabase/job";

/**
 * Twilio inbound SMS webhook (Messaging Service or number > "A message comes in" > POST).
 * Validates the X-Twilio-Signature, then:
 *   STOP …    opts the number out of ALL YuleRSVP texts, site-wide (always recorded).
 *   START     resubscribes a number that had opted in with the checkbox.
 *   HELP      nothing to record.
 *   anything else (including YES): no reply. Opt-in happens only with the
 *   checkbox on an invitation page.
 *
 * SMS_KEYWORD_REPLIES=app (default): this route answers HELP and START with the
 * standard replies (and STOP for plain-language requests Twilio doesn't catch).
 * SMS_KEYWORD_REPLIES=twilio: Twilio Advanced Opt-Out sends those replies; this
 * route only records.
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
  if (keyword === "help") {
    // v6.12: the registered HELP reply, signed with the host who last texted this number.
    const { data: hostRaw } = from ? await job.rpc("sms_host_name", { p_secret: secret, p_token: null, p_phone: from }) : { data: null };
    return twiml(helpSms(supportContact(), publicHostName(typeof hostRaw === "string" ? hostRaw : null)));
  }
  if (keyword === "start") return twiml(startSms());
  // Any other text: no reply.
  return twiml(null);
}
