import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

/**
 * v6.11 "Your own invitation": the host is a guest at their own party too (RSVP, gift
 * exchange, wish list, their person). Makes the host's invitation once (idempotent,
 * public.ensure_host_invitation) and opens it.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const back = new URL("/cards/" + (isUuid(id) ? id : ""), request.url);
  if (!isUuid(id)) return NextResponse.redirect(new URL("/cards", request.url));
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return NextResponse.redirect(new URL("/login?next=" + encodeURIComponent("/cards/" + id), request.url));
  const { data, error } = await supabase.rpc("ensure_host_invitation", { p_card_id: id });
  const token = (data as { token?: string } | null)?.token;
  if (error || !token) {
    back.searchParams.set("notice", "own_invite_failed");
    return NextResponse.redirect(back);
  }
  return NextResponse.redirect(new URL("/invite/" + encodeURIComponent(token) + (request.nextUrl.searchParams.get("to") === "gift" ? "#gift" : ""), request.url));
}
