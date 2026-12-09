import { NextResponse, type NextRequest } from "next/server";
import { IDEA_ID_RE, isPartner } from "@/lib/affiliate-shared";
import { affiliateOn } from "@/lib/affiliate";
import { amazonWishlistOn } from "@/lib/amazon-server";
import { createClient } from "@/lib/supabase/server";

/**
 * v6.7: count an Amazon shopping-link click (sent with navigator.sendBeacon). No personal data.
 * v6.8: Amazon gift-idea and wish-list clicks count too, even with AFFILIATE_ENABLED off.
 */
export async function POST(request: NextRequest) {
  const done = () => new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  let body: { partner?: unknown; idea?: unknown } = {};
  try {
    body = JSON.parse(await request.text()) as typeof body;
  } catch {
    return done();
  }
  if (!isPartner(body.partner) || typeof body.idea !== "string" || !IDEA_ID_RE.test(body.idea)) return done();
  if (!affiliateOn() && !(body.partner === "amazon" && amazonWishlistOn())) return done();
  try {
    const supabase = await createClient();
    await supabase.rpc("affiliate_count_click", { p_partner: body.partner, p_idea: body.idea });
  } catch {
    /* best effort */
  }
  return done();
}
