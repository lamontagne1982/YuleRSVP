import { NextResponse, type NextRequest } from "next/server";
import { combine, fromOwn, pickFromBank, type StartQuestion } from "@/lib/game/bank";
import { gameCaller, gameError, nudgeRoom } from "@/lib/game/server";
import { kindGame, teamNamesFor } from "@/lib/game/kinds";
import { isSetKey, SET_LABELS } from "@/lib/game/sets";
import type { GamePlan, GameSnapshot, OwnQuestion } from "@/lib/game/types";
import { honoreeFirstName } from "@/lib/occasions";
import { isUuid } from "@/lib/validation";

/**
 * Yule Know It (v6.23). POST { cardId | token, action, ... }
 * - start (host): { settings: { set, count, level, seconds, playAs }, players: [{ key, name, team, phone, watching }] }
 *   The questions are picked here, on the server, from lib/game/bank (server-only) and the host's plan.
 * - join: { watch } · advance: { game, seq } · pause | resume | skip | reveal | end (host): { game }
 * Answers go to /api/live/game/answer; the current state comes from /api/live/game/state.
 */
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
  const { supabase, cardId, token, host } = caller;
  const action = String(body.action ?? "");
  const gameId = typeof body.game === "string" && isUuid(body.game) ? body.game : null;

  if (action === "start") {
    if (!host) return json({ error: "Only the host can start the game." }, 403);
    const { data: card } = await supabase.from("cards").select("*").eq("id", cardId).maybeSingle();
    if (!card) return json({ error: "Card not found" }, 404);
    const c = card as { category: string; party_kind?: string | null; honoree_name?: string | null };
    if (c.party_kind !== "online") return json({ error: "Yule Know It is for Online Parties.", code: "online_only" }, 403);
    const planRes = await supabase.from("card_game_plans").select("settings, own_questions").eq("card_id", cardId).maybeSingle();
    if (planRes.error) {
      const e = gameError(planRes.error);
      return json({ error: e.error, code: e.code }, e.status);
    }
    const plan = (planRes.data?.settings ?? {}) as GamePlan;
    const own = (Array.isArray(planRes.data?.own_questions) ? planRes.data.own_questions : []) as OwnQuestion[];
    const s = (body.settings ?? {}) as Record<string, unknown>;
    const kind = kindGame(c.category);
    const memories = kind.mode === "memories";
    const count = [5, 10, 15].includes(Number(s.count)) ? Number(s.count) : 10;
    const level = s.level === "easy" || s.level === "tricky" ? s.level : "mix";
    const seconds = s.seconds === null ? null : Number(s.seconds) === 20 ? 20 : 30;
    const set = isSetKey(s.set) ? s.set : kind.set;
    const about = c.honoree_name ? honoreeFirstName(c.honoree_name) : null;
    // Play another round (new questions): skip the prompts this party has already played.
    const avoid = new Set((Array.isArray(body.avoid) ? body.avoid : []).slice(0, 200).filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 300)));
    let questions: StartQuestion[];
    if (memories || set === "memories") {
      if (!own.length) return json({ error: "Add your Memories questions in Plan the game first.", code: "no_questions" }, 400);
      questions = fromOwn(own, about).slice(0, count);
    } else if (set === "own") {
      if (!own.length) return json({ error: "Add your own questions in Plan the game first.", code: "no_questions" }, 400);
      questions = combine(fromOwn(own, about), pickFromBank(kind.set === "memories" ? "general" : kind.set, count, level, { avoid }), count, "mine-first");
    } else {
      const bank = pickFromBank(set, count, level, { avoid });
      questions = own.length ? combine(fromOwn(own, about), bank, count, plan.order === "mix" ? "mix" : "mine-first") : bank;
    }
    if (!questions.length) return json({ error: "There are no questions to play yet.", code: "no_questions" }, 400);
    const players = (Array.isArray(body.players) ? body.players : []).slice(0, 60).map((p) => {
      const x = (p ?? {}) as Record<string, unknown>;
      return {
        key: String(x.key ?? "").slice(0, 128),
        name: String(x.name ?? "").slice(0, 80),
        team: Number.isInteger(x.team) ? Number(x.team) : null,
        phone: x.phone === true,
        watching: x.watching === true,
      };
    }).filter((p) => p.key && p.name);
    const teams = s.playAs === "teams" && !memories;
    const teamCountN = teams ? Math.max(2, Math.min(4, 1 + Math.max(1, ...players.map((p) => p.team ?? 0)))) : 0;
    const settings = {
      mode: memories ? "memories" : "points",
      answerSeconds: memories ? null : seconds,
      setLabel: memories ? "Memories" : set === "own" ? SET_LABELS.own : SET_LABELS[set],
      theme: c.category,
      playAs: teams ? "teams" : "solo",
      teamNames: teams ? teamNamesFor(c.category, teamCountN) : [],
      players,
    };
    const { data, error } = await supabase.rpc("game_start", { p_card: cardId, p_settings: settings, p_questions: questions });
    if (error) {
      const e = gameError(error);
      return json({ error: e.error, code: e.code }, e.status);
    }
    const game = data as GameSnapshot;
    await nudgeRoom(cardId, game.seq, game.status);
    return json({ game });
  }

  if (action === "join") {
    const { data, error } = await supabase.rpc("game_join", { p_card: cardId, p_token: token, p_watch: body.watch === true });
    if (error) {
      const e = gameError(error);
      return json({ error: e.error, code: e.code }, e.status);
    }
    return json(data as Record<string, unknown>);
  }

  if (!gameId) return json({ error: "Bad request" }, 400);

  if (action === "advance") {
    const seq = Number(body.seq);
    if (!Number.isInteger(seq)) return json({ error: "Bad request" }, 400);
    const { data, error } = await supabase.rpc("game_advance", { p_card: cardId, p_token: token, p_game: gameId, p_seq: seq });
    if (error) {
      const e = gameError(error);
      return json({ error: e.error, code: e.code }, e.status);
    }
    const game = data as GameSnapshot;
    if (game.seq !== seq) await nudgeRoom(cardId, game.seq, game.status);
    return json({ game });
  }

  if (["pause", "resume", "skip", "reveal", "end"].includes(action)) {
    if (!host) return json({ error: "Only the host can do that." }, 403);
    const { data, error } = await supabase.rpc("game_host_action", { p_card: cardId, p_game: gameId, p_action: action });
    if (error) {
      const e = gameError(error);
      return json({ error: e.error, code: e.code }, e.status);
    }
    const game = data as GameSnapshot;
    await nudgeRoom(cardId, game.seq, game.status);
    return json({ game });
  }

  return json({ error: "Bad request" }, 400);
}
