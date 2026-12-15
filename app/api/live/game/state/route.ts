import { NextResponse, type NextRequest } from "next/server";
import { gameCaller, gameError } from "@/lib/game/server";

/** POST { cardId | token } → the game as this caller may see it. game_state leaves out the right answer until the reveal. */
const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const caller = await gameCaller(body);
  if ("error" in caller) return json({ error: caller.error }, caller.status);
  const { data, error } = await caller.supabase.rpc("game_state", { p_card: caller.cardId, p_token: caller.token });
  if (error) {
    const e = gameError(error);
    return json({ game: null, lastWinner: null, error: e.error, code: e.code }, e.code === "schema" ? 200 : e.status);
  }
  return json(data as Record<string, unknown>);
}
