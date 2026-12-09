import { NextResponse, type NextRequest } from "next/server";
import { IDEA_ID_RE, isPartner } from "@/lib/affiliate-shared";
import { affiliateOn } from "@/lib/affiliate";
import { createClient } from "@/lib/supabase/server";

/** v6.7: count an Amazon shopping-link click (sent with navigator.sendBeacon). No personal data. */
export async function POST(request: NextRequest) {
  const done = () => new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  if (!affiliateOn()) return done();
  let body: { partner?: unknown; idea?: unknown } = {};
  try {
    body = JSON.parse(await request.text()) as typeof body;
  } catch {
    return done();
  }
  if (!isPartner(body.partner) || typeof body.idea !== "string" || !IDEA_ID_RE.test(body.idea)) return done();
  try {
    const supabase = await createClient();
    await supabase.rpc("affiliate_count_click", { p_partner: body.partner, p_idea: body.idea });
  } catch {
    /* best effort */
  }
  return done();
}
