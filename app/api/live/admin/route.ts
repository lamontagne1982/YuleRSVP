import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";
import { HOST_IDENTITY_PREFIX, isLiveConfigured, liveRoomName, muteEveryone, muteParticipantMic, removeParticipant, sendRoomMessage } from "@/lib/live";
import { breakoutRoomName, RECALL_TOPIC } from "@/lib/breakouts";

/**
 * Host-only room moderation: POST { cardId, identity, action: "mute" | "remove" } or { cardId, action: "mute_all" }.
 * v6.7: optional { breakoutId } targets that breakout room; { cardId, action: "recall" | "nudge" }
 * tells everyone in every breakout room to come back to the main room (recall has a 20 second countdown).
 * { cardId, action: "room_open" | "room_close", breakoutId } opens or closes a breakout room.
 */
export async function POST(request: NextRequest) {
  const json = (body: Record<string, unknown>, status = 200) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

  if (!isLiveConfigured()) return json({ error: "Video isn't set up yet." }, 503);

  let body: { cardId?: unknown; identity?: unknown; action?: unknown; breakoutId?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const { cardId, identity, action } = body;
  const breakoutId = typeof body.breakoutId === "string" && isUuid(body.breakoutId) ? body.breakoutId : null;
  if (typeof cardId !== "string" || !isUuid(cardId)) return json({ error: "Bad request" }, 400);
  const roomActions = ["recall", "nudge", "room_open", "room_close"];
  if (action !== "mute" && action !== "remove" && action !== "mute_all" && !roomActions.includes(String(action))) return json({ error: "Bad request" }, 400);
  if ((action === "room_open" || action === "room_close") && !breakoutId) return json({ error: "Bad request" }, 400);
  if (action === "mute" || action === "remove") {
    if (typeof identity !== "string" || identity.length > 128) return json({ error: "Bad request" }, 400);
    if (identity.startsWith(HOST_IDENTITY_PREFIX)) return json({ error: "That's you." }, 400);
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  if (!claimsData?.claims?.sub) return json({ error: "Please sign in again." }, 401);

  // RLS: only the card's owner can read it.
  const { data: card } = await supabase.from("cards").select("id").eq("id", cardId).maybeSingle();
  if (!card) return json({ error: "Card not found" }, 404);

  const roomName = breakoutId ? breakoutRoomName(card.id, breakoutId) : liveRoomName(card.id);
  try {
    if (action === "room_open" || action === "room_close") {
      const { error } = await supabase.from("live_breakouts").update({ is_open: action === "room_open" }).eq("id", breakoutId as string).eq("card_id", card.id);
      if (error) return json({ error: "Could not change that room." }, 409);
      if (action === "room_close") await sendRoomMessage(roomName, RECALL_TOPIC, { kind: "recall", seconds: 20, reason: "closed" });
      return json({ ok: true });
    }
    if (action === "recall" || action === "nudge") {
      const { data: rooms } = await supabase.from("live_breakouts").select("id").eq("card_id", card.id);
      const ids = ((rooms ?? []) as { id: string }[]).map((r) => r.id);
      await Promise.all(ids.map((id) => sendRoomMessage(breakoutRoomName(card.id, id), RECALL_TOPIC, { kind: action, seconds: action === "recall" ? 20 : 0 })));
      return json({ ok: true, rooms: ids.length });
    }
    if (action === "mute_all") {
      const muted = await muteEveryone(roomName, HOST_IDENTITY_PREFIX);
      return json({ ok: true, muted });
    }
    if (typeof identity !== "string") return json({ error: "Bad request" }, 400);
    if (action === "mute") {
      await muteParticipantMic(roomName, identity);
      return json({ ok: true });
    }
    await removeParticipant(roomName, identity);
    return json({ ok: true });
  } catch (error) {
    console.error("live admin", error);
    return json({ error: "They may have already left." }, 409);
  }
}
