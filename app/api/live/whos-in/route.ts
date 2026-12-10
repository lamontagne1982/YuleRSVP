import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isLiveConfigured, liveRoomName, roomPeople, HOST_IDENTITY_PREFIX } from "@/lib/live";
import type { LiveAccess } from "@/lib/types";
import { isUuid } from "@/lib/validation";

/**
 * v6.11 party day: who's in the video party right now (first names, phone callers marked).
 * GET ?token=<invite token>  a guest of this party (checked by get_live_access)
 * GET ?card=<card id>        the signed-in host (checked by RLS on cards)
 * Only first names, and only to people invited to the same party.
 */
export async function GET(request: NextRequest) {
  const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!isLiveConfigured()) return json({ people: [], configured: false });
  const token = request.nextUrl.searchParams.get("token");
  const card = request.nextUrl.searchParams.get("card");
  const supabase = await createClient();
  let cardId: string | null = null;
  if (token && token.length >= 16 && token.length <= 200) {
    const { data } = await supabase.rpc("get_live_access", { p_token: token });
    const access = data as LiveAccess | null;
    if (access?.card_id && access.live_room_enabled !== false) cardId = access.card_id;
  } else if (card && isUuid(card)) {
    const { data } = await supabase.from("cards").select("id").eq("id", card).maybeSingle();
    if (data) cardId = data.id as string;
  }
  if (!cardId) return json({ error: "Not found" }, 404);
  try {
    const people = await roomPeople(liveRoomName(cardId), HOST_IDENTITY_PREFIX);
    return json({ people: people.map((p) => ({ name: p.name, phone: p.phone, host: p.host })), configured: true });
  } catch {
    return json({ people: [], configured: true, error: "unavailable" });
  }
}
