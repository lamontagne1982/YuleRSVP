import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { emailConfigured, emailSiteUrl, sendEmail, type SendResult } from "@/lib/email/resend";
import { sendSms, smsConfigured, toE164 } from "@/lib/messaging/providers";
import { giftEmailHtml, giftEmailText, giftHost, giftSms, giftSubject, type DueSend } from "@/lib/messaging/gift-messages";
import { partyDaySms } from "@/lib/messaging/sms-copy";
import { formatPartyTime } from "@/lib/format";
import { timeZoneAbbreviation } from "@/lib/party-time";
import { createJobClient } from "@/lib/supabase/job";

export const maxDuration = 60;

function authorized(request: NextRequest, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header);
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/**
 * Daily Vercel Cron: sends Secret Santa matches N days before each party, a
 * reminder 3 days before, and a party-day text to guests who opted in to texts.
 * Claims are recorded in gift_sends, so a send never repeats. The database only
 * returns guest-consented phone numbers that haven't replied STOP, and emails
 * that haven't unsubscribed.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24) {
    return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  }
  if (!authorized(request, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const channels = [emailConfigured() && "email", smsConfigured() && "sms"].filter(Boolean) as string[];
  if (channels.length === 0) {
    return NextResponse.json({ ok: true, skipped: "No email or SMS provider configured", sent: 0 });
  }

  // Links in emails and texts must point at the public site, never localhost.
  const site = emailSiteUrl();
  if (!site.ok) {
    return NextResponse.json({ error: site.error }, { status: 503 });
  }

  const supabase = createJobClient();
  const { data, error } = await supabase.rpc("gift_claim_due_sends", { p_secret: secret, p_channels: channels });
  if (error) {
    console.error("gift_claim_due_sends", error);
    return NextResponse.json({ error: "Could not load due sends" }, { status: 500 });
  }

  const due = (data ?? []) as DueSend[];
  const origin = site.url;
  let sent = 0;
  let failed = 0;

  for (const item of due) {
    const link = `${origin}/invite/${encodeURIComponent(item.token)}`;
    const unsubscribe = `${origin}/optout/${encodeURIComponent(item.token)}`;
    let result: SendResult;
    if (item.kind === "party_day") {
      const to = item.channel === "sms" && item.to_phone ? toE164(item.to_phone) : null;
      const when = item.party_time
        ? `at ${formatPartyTime(item.party_time)} ${timeZoneAbbreviation(item.timezone, Date.now())}`
        : "today";
      result = to
        ? await sendSms({
            to,
            body: partyDaySms({ title: item.title || "The party", when, virtual: item.attend_mode === "virtual", opensMinutes: item.virtual_opens_minutes ?? 30, link }),
          })
        : { ok: false, error: "No consented phone" };
    } else if (item.channel === "email" && item.to_email) {
      result = await sendEmail(
        {
          to: item.to_email,
          subject: giftSubject(item),
          fromName: giftHost(item) ? `${giftHost(item)} via YuleRSVP` : null,
          html: giftEmailHtml(item, link, unsubscribe),
          text: `${giftEmailText(item, link)}\n\nUnsubscribe: ${unsubscribe}`,
          tags: [{ name: "category", value: item.kind === "match" ? "secret_santa_match" : "secret_santa_reminder" }],
          unsubscribeUrl: unsubscribe,
        },
        `gift-${item.send_id}`,
      );
    } else if (item.channel === "sms" && item.to_phone) {
      const to = toE164(item.to_phone);
      result = to ? await sendSms({ to, body: giftSms(item, link) }) : { ok: false, error: "Phone number isn't in international format (+1…)" };
    } else {
      result = { ok: false, error: "No address for this channel" };
    }

    const { error: finishError } = await supabase.rpc("gift_finish_send", {
      p_secret: secret,
      p_send_id: item.send_id,
      p_ok: result.ok,
      p_provider_id: result.ok ? result.id : null,
      p_error: result.ok ? null : result.error,
    });
    if (finishError) console.error("gift_finish_send", finishError);
    if (result.ok) sent++;
    else failed++;
  }

  return NextResponse.json({ ok: true, channels, claimed: due.length, sent, failed });
}
