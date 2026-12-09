import { NextResponse, type NextRequest } from "next/server";
import { breakoutRoomName, type BreakoutPublic } from "@/lib/breakouts";
import { isLiveConfigured, liveRoomName, roomCounts } from "@/lib/live";
import { createClient } from "@/lib/supabase/server";
import type { LiveAccess } from "@/lib/types";
import { isUuid } from "@/lib/validation";

/**
 * v6.7 breakout rooms list for the live room's Rooms sheet.
 * POST { cardId } (signed-in host, RLS) or { inviteToken } (guest, by private link).
 * Returns the open rooms this person may join, with how many people are in each
 * (and in the main room). No names of other guests, no admin database key.
 */
export async function POST(request: NextRequest) {
  const json = (body: Record<string, unknown>, status = 200) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!isLiveConfigured()) return json({ rooms: [], main: null, ready: false });

  let body: { cardId?: unknown; inviteToken?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const supabase = await createClient();
  let cardId: string | null = null;
  let rooms: (BreakoutPublic & { open: boolean })[] = [];

  if (typeof body.cardId === "string" && isUuid(body.cardId)) {
    const { data: claimsData } = await supabase.auth.getClaims();
    if (!claimsData?.claims?.sub) return json({ error: "Please sign in again." }, 401);
    const { data, error } = await supabase
      .from("live_breakouts")
      .select("id, name, emoji, grown_up_recommended, is_open, card_id")
      .eq("card_id", body.cardId)
      .order("sort_order")
      .order("created_at");
    if (error) return json({ rooms: [], main: null, ready: false });
    cardId = body.cardId;
    rooms = ((data ?? []) as { id: string; name: string; emoji: string | null; grown_up_recommended: boolean; is_open: boolean }[]).map((r) => ({
      id: r.id,
      name: r.name,
      emoji: r.emoji,
      grownUp: r.grown_up_recommended,
      open: r.is_open,
    }));
  } else if (typeof body.inviteToken === "string" && body.inviteToken.length >= 16 && body.inviteToken.length <= 200) {
    const { data: accessData } = await supabase.rpc("get_live_access", { p_token: body.inviteToken });
    const access = (accessData ?? null) as LiveAccess | null;
    if (!access) return json({ error: "Invite not found" }, 404);
    const { data, error } = await supabase.rpc("live_breakouts_for_token", { p_token: body.inviteToken });
    if (error || !Array.isArray(data)) return json({ rooms: [], main: null, ready: false });
    cardId = access.card_id;
    rooms = (data as { id: string; name: string; emoji: string | null; grown_up: boolean }[]).map((r) => ({ id: r.id, name: r.name, emoji: r.emoji, grownUp: r.grown_up, open: true }));
  } else {
    return json({ error: "Bad request" }, 400);
  }

  let counts: Record<string, number> = {};
  try {
    counts = await roomCounts([liveRoomName(cardId), ...rooms.map((r) => breakoutRoomName(cardId as string, r.id))]);
  } catch (error) {
    console.error("live breakouts counts", error);
  }
  return json({
    ready: true,
    main: counts[liveRoomName(cardId)] ?? null,
    rooms: rooms.map((r) => ({ ...r, count: counts[breakoutRoomName(cardId as string, r.id)] ?? null })),
  });
}
