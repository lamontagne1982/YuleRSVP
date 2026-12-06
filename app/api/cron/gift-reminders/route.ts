import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { emailConfigured, emailSiteUrl, sendEmail, type SendResult } from "@/lib/email/resend";
import { giftEmailHtml, giftEmailText, giftHost, giftSubject, type DueSend } from "@/lib/messaging/gift-messages";
import { createJobClient } from "@/lib/supabase/job";

export const maxDuration = 60;

function authorized(request: NextRequest, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header);
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/**
 * Daily Vercel Cron: emails Secret Santa matches N days before each party and a
 * reminder 3 days before. Claims are recorded in gift_sends, so a send never
 * repeats, and unsubscribed emails are skipped.
 *
 * EMAIL ONLY (v6.2). This job never sends texts: the registered texting
 * campaign allows only host-triggered texts (see lib/messaging/host-sms.ts).
 * Asking the database for the "email" channel alone means no SMS or party-day
 * rows are ever claimed.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24) {
    return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  }
  if (!authorized(request, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!emailConfigured()) {
    return NextResponse.json({ ok: true, skipped: "No email provider configured", sent: 0 });
  }
  const channels = ["email"];

  // Links in emails must point at the public site, never localhost.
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
    if (item.channel === "email" && item.kind !== "party_day" && item.to_email) {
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
    } else {
      // Never reached with channels = ["email"]; texts are not sent from this job.
      result = { ok: false, error: "Texts are not sent by the scheduled job" };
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
