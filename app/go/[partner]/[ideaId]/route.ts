import { NextResponse, type NextRequest } from "next/server";
import { IDEA_ID_RE, isPartner } from "@/lib/affiliate-shared";
import { partnerDestination } from "@/lib/affiliate";
import { createClient } from "@/lib/supabase/server";

/**
 * v6.7 shopping link hop for partners other than Amazon (spec 9.2). Only known
 * partners and catalog ideas are accepted, so this can't be used as an open
 * redirect. Counts the click (no personal data) and forwards with a 302.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ partner: string; ideaId: string }> }) {
  const { partner, ideaId } = await params;
  const home = new URL("/", _request.url);
  if (!isPartner(partner) || !IDEA_ID_RE.test(ideaId)) return NextResponse.redirect(home, { status: 302, headers: { "Cache-Control": "no-store" } });
  const to = partnerDestination(partner, ideaId);
  if (!to) return NextResponse.redirect(home, { status: 302, headers: { "Cache-Control": "no-store" } });
  try {
    const supabase = await createClient();
    await supabase.rpc("affiliate_count_click", { p_partner: partner, p_idea: ideaId });
  } catch {
    /* counting is best effort */
  }
  return NextResponse.redirect(to, { status: 302, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
