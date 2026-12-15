import "server-only";
import { isSchemaOutdated } from "@/lib/db-error";
import { isLiveConfigured, liveRoomName, sendRoomMessage } from "@/lib/live";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";

type Supa = Awaited<ReturnType<typeof createClient>>;
export type GameCaller = { supabase: Supa; cardId: string; token: string | null; host: boolean };

export const GAME_TOPIC = "game";

export const SCHEMA_MESSAGE = "Yule Know It needs the site's latest database update (migration 020). The rest of the party room works as usual.";

/** The host (signed in, cardId) or a guest (invitation token). The database checks both again. */
export async function gameCaller(body: { cardId?: unknown; token?: unknown }): Promise<GameCaller | { error: string; status: number }> {
  const supabase = await createClient();
  if (typeof body.token === "string") {
    if (body.token.length < 16 || body.token.length > 200) return { error: "Invite not found", status: 404 };
    const { data, error } = await supabase.rpc("get_live_access", { p_token: body.token });
    const access = (data ?? null) as { card_id?: string } | null;
    if (error || !access?.card_id) return { error: "Invite not found", status: 404 };
    return { supabase, cardId: access.card_id, token: body.token, host: false };
  }
  if (typeof body.cardId === "string" && isUuid(body.cardId)) {
    const { data: claims } = await supabase.auth.getClaims();
    if (!claims?.claims?.sub) return { error: "Please sign in again.", status: 401 };
    return { supabase, cardId: body.cardId, token: null, host: true };
  }
  return { error: "Bad request", status: 400 };
}

/** Words the room shows for a database error (never the raw message). */
export function gameError(error: { code?: string; message?: string } | null): { error: string; code: string; status: number } {
  const m = error?.message ?? "";
  if (isSchemaOutdated(error)) return { error: SCHEMA_MESSAGE, code: "schema", status: 409 };
  if (/online_only/.test(m)) return { error: "Yule Know It is for Online Parties.", code: "online_only", status: 403 };
  if (/not_allowed|42501|permission/.test(m) || error?.code === "42501") return { error: "This game isn't open to you.", code: "not_allowed", status: 403 };
  if (/game_running/.test(m)) return { error: "A game is already going.", code: "running", status: 409 };
  if (/own_question/.test(m)) return { error: "You wrote this one.", code: "own", status: 409 };
  if (/too_many/.test(m)) return { error: "That's enough changes for this question.", code: "too_many", status: 429 };
  if (/closed/.test(m)) return { error: "Time's up for that question.", code: "closed", status: 409 };
  if (/not_now/.test(m)) return { error: "The answer shows when the clock runs out.", code: "not_now", status: 409 };
  if (/bad_questions/.test(m)) return { error: "Those questions couldn't be used.", code: "bad", status: 400 };
  return { error: "Couldn't reach the game. Try again.", code: "error", status: 500 };
}

/** Tell everyone in the room to fetch the new state. Only the step number goes out, never an answer. */
export async function nudgeRoom(cardId: string, seq: number | undefined, status?: string): Promise<void> {
  if (!isLiveConfigured()) return;
  try {
    await sendRoomMessage(liveRoomName(cardId), GAME_TOPIC, { seq: seq ?? 0, status: status ?? null });
  } catch {
    // The two-second backup check picks it up.
  }
}
