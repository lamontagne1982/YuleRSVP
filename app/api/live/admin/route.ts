import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";
import { HOST_IDENTITY_PREFIX, isLiveConfigured, liveRoomName, muteEveryone, muteParticipantMic, removeParticipant } from "@/lib/live";

/** Host-only room moderation: POST { cardId, identity, action: "mute" | "remove" } or { cardId, action: "mute_all" }. */
export async function POST(request: NextRequest) {
  const json = (body: Record<string, unknown>, status = 200) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

  if (!isLiveConfigured()) return json({ error: "Video isn't set up yet." }, 503);

  let body: { cardId?: unknown; identity?: unknown; action?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const { cardId, identity, action } = body;
  if (typeof cardId !== "string" || !isUuid(cardId)) return json({ error: "Bad request" }, 400);
  if (action !== "mute" && action !== "remove" && action !== "mute_all") return json({ error: "Bad request" }, 400);
  if (action !== "mute_all") {
    if (typeof identity !== "string" || identity.length > 128) return json({ error: "Bad request" }, 400);
    if (identity.startsWith(HOST_IDENTITY_PREFIX)) return json({ error: "That's you." }, 400);
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  if (!claimsData?.claims?.sub) return json({ error: "Please sign in again." }, 401);

  // RLS: only the card's owner can read it.
  const { data: card } = await supabase.from("cards").select("id").eq("id", cardId).maybeSingle();
  if (!card) return json({ error: "Card not found" }, 404);

  try {
    if (action === "mute_all") {
      const muted = await muteEveryone(liveRoomName(card.id), HOST_IDENTITY_PREFIX);
      return json({ ok: true, muted });
    }
    if (typeof identity !== "string") return json({ error: "Bad request" }, 400);
    if (action === "mute") {
      await muteParticipantMic(liveRoomName(card.id), identity);
      return json({ ok: true });
    }
    await removeParticipant(liveRoomName(card.id), identity);
    return json({ ok: true });
  } catch (error) {
    console.error("live admin", error);
    return json({ error: "They may have already left." }, 409);
  }
}
