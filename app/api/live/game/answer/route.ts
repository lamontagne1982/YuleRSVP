import { NextResponse, type NextRequest } from "next/server";
import { gameCaller, gameError, nudgeRoom } from "@/lib/game/server";
import { isUuid } from "@/lib/validation";

/** POST { cardId | token, game, idx, choice, for?, forName? } → counts only ("8 of 12 have answered"), never right or wrong. */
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
  const idx = Number(body.idx);
  const choice = Number(body.choice);
  if (typeof body.game !== "string" || !isUuid(body.game) || !Number.isInteger(idx) || !Number.isInteger(choice)) return json({ error: "Bad request" }, 400);
  const forKey = caller.host && typeof body.for === "string" && /^phone-[\w:+.-]{1,100}$/.test(body.for) ? body.for : null;
  const forName = forKey && typeof body.forName === "string" ? body.forName.slice(0, 80) : null;
  const { data, error } = await caller.supabase.rpc("game_answer", {
    p_card: caller.cardId,
    p_token: caller.token,
    p_game: body.game,
    p_idx: idx,
    p_choice: choice,
    p_for: forKey,
    p_for_name: forName,
  });
  if (error) {
    const e = gameError(error);
    return json({ error: e.error, code: e.code }, e.status);
  }
  const r = (data ?? {}) as { answered?: number; of?: number; seq?: number; first?: boolean };
  await nudgeRoom(caller.cardId, r.seq, "answered");
  return json({ ok: true, answered: r.answered ?? null, of: r.of ?? null, first: r.first ?? true });
}
