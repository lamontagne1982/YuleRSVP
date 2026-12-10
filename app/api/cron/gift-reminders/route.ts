import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runGiftSends } from "@/lib/messaging/gift-sends";
import { runNovemberHostEmails } from "@/lib/messaging/november";

export const maxDuration = 60;

function authorized(request: NextRequest, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header);
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/**
 * Daily Vercel Cron (14:00 UTC, about 9 AM Eastern):
 *   1. v6.6: draws names for gift exchanges whose join-by date has passed
 *      (page loads also draw, so this job is a backstop) and tells hosts.
 *   2. Emails matches, join-by reminders, the one gift reminder per guest and
 *      (v6.12) "the party is tomorrow" emails that are due.
 *   3. v6.12: the yearly November note to past hosts, only with NOVEMBER_HOST_EMAIL=on.
 * Claims are recorded in gift_sends, so a send never repeats, and unsubscribed
 * emails are skipped.
 *
 * EMAIL ONLY (v6.2). This job never sends texts: the registered texting
 * campaign allows only host-triggered texts (see lib/messaging/host-sms.ts).
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24) {
    return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  }
  if (!authorized(request, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await runGiftSends({ autoDraw: true });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.error === "Could not load due sends" ? 500 : 503 });
  const november = await runNovemberHostEmails();
  return NextResponse.json({ ...result, november, channels: ["email"] });
}
