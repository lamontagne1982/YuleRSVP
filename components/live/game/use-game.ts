"use client";

import { useDataChannel } from "@livekit/components-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameSnapshot, GameStateResponse } from "@/lib/game/types";

export const GAME_UI_TOPIC = "game-ui";

type Auth = { cardId?: string; token?: string };

/**
 * The room's side of Yule Know It. The server is the referee: this hook asks for the state
 * (on a nudge from the server over the "game" topic, on reconnect, and every 2 seconds during a game),
 * sends answers, and moves the game on when its clock runs out (the host's device first; anyone 3 seconds late).
 */
export function useGame({ cardId, inviteToken, isHost, enabled, watchOnly }: { cardId?: string; inviteToken?: string; isHost: boolean; enabled: boolean; watchOnly: boolean }) {
  const auth: Auth = isHost ? { cardId } : { token: inviteToken };
  const authKey = isHost ? "c:" + (cardId ?? "") : "t:" + (inviteToken ?? "");
  const [game, setGame] = useState<GameSnapshot | null>(null);
  const [lastWinner, setLastWinner] = useState<string | null>(null);
  const [schema, setSchema] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const offset = useRef(0);
  const latest = useRef<GameSnapshot | null>(null);
  const joined = useRef<Set<string>>(new Set());

  const post = useCallback(
    async (path: string, body: Record<string, unknown>) => {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(authKey.startsWith("c:") ? { cardId: authKey.slice(2) } : { token: authKey.slice(2) }), ...body }),
      });
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      return { ok: res.ok, json };
    },
    [authKey],
  );

  const accept = useCallback((g: GameSnapshot | null) => {
    const prev = latest.current;
    if (g && prev && g.id === prev.id && g.seq < prev.seq) return; // an older answer arrived late
    if (g) offset.current = Date.parse(g.serverNow) - Date.now();
    latest.current = g;
    setGame(g);
  }, []);

  const refresh = useCallback(async () => {
    if (!enabled || !authKey.slice(2)) return;
    try {
      const { json } = await post("/api/live/game/state", {});
      const r = json as GameStateResponse;
      if (r.code === "schema") {
        setSchema(true);
        return;
      }
      if (r.error && !r.game) return;
      setLastWinner(r.lastWinner ?? null);
      accept(r.game ?? null);
    } catch {
      /* offline: the next nudge or check tries again */
    }
  }, [enabled, authKey, post, accept]);

  // First look (reconnects and latecomers get the live state), then nudges from the server.
  useEffect(() => {
    if (!enabled) return;
    const t = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(t);
  }, [enabled, refresh]);

  const pending = useRef<number | null>(null);
  useDataChannel("game", (msg) => {
    if (msg.from) return; // only the server speaks on this topic
    let data: { seq?: number; status?: string | null; answered?: number; of?: number } = {};
    try {
      data = JSON.parse(new TextDecoder().decode(msg.payload)) as typeof data;
    } catch {
      return;
    }
    const cur = latest.current;
    if (cur && data.status === "answered" && typeof data.seq === "number" && data.seq <= cur.seq) return;
    if (pending.current) return;
    pending.current = window.setTimeout(() => {
      pending.current = null;
      void refresh();
    }, 120);
  });

  // The two-second backup check while a game is going.
  const active = Boolean(game && game.status !== "finished");
  useEffect(() => {
    if (!enabled || !active) return;
    const id = window.setInterval(() => void refresh(), 2000);
    return () => window.clearInterval(id);
  }, [enabled, active, refresh]);

  // Join the game when it appears (latecomers start at 0).
  useEffect(() => {
    if (!enabled || !game || game.status === "finished" || game.me || watchOnly || joined.current.has(game.id)) return;
    joined.current.add(game.id);
    void post("/api/live/game", { action: "join" }).then(({ json }) => {
      const g = (json as { game?: GameSnapshot | null }).game;
      if (g) accept(g);
    });
  }, [enabled, game, watchOnly, post, accept]);

  // Move on when the clock runs out. Compare and set on seq means a second device pressing too changes nothing.
  const seq = game?.seq;
  const endsAt = game?.phaseEndsAt ?? null;
  const gameId = game?.id ?? null;
  useEffect(() => {
    if (!enabled || !gameId || !endsAt || seq === undefined) return;
    const late = isHost ? 800 : 3300;
    let tries = 0;
    let timer = 0;
    const fire = () => {
      void post("/api/live/game", { action: "advance", game: gameId, seq }).then(({ json }) => {
        const g = (json as { game?: GameSnapshot }).game;
        if (g) accept(g);
        if (g && g.seq === seq && tries++ < 4) timer = window.setTimeout(fire, 900);
      });
    };
    const wait = Date.parse(endsAt) - (Date.now() + offset.current) + late;
    timer = window.setTimeout(fire, Math.max(0, wait));
    return () => window.clearTimeout(timer);
  }, [enabled, gameId, seq, endsAt, isHost, post, accept]);

  const answer = useCallback(
    async (choice: number, forKey?: string, forName?: string) => {
      const g = latest.current;
      if (!g || g.status !== "question" || !g.question) return false;
      if (!forKey) accept({ ...g, myChoice: choice, answered: g.myChoice === null ? g.answered + 1 : g.answered });
      const { ok, json } = await post("/api/live/game/answer", { game: g.id, idx: g.idx, choice, for: forKey, forName });
      if (!ok) {
        setError(String(json.error ?? "That answer didn't go through."));
        void refresh();
        return false;
      }
      const cur = latest.current;
      if (cur && cur.id === g.id && typeof json.answered === "number") accept({ ...cur, answered: json.answered as number, of: (json.of as number) ?? cur.of });
      return true;
    },
    [post, accept, refresh],
  );

  const act = useCallback(
    async (action: "pause" | "resume" | "skip" | "reveal" | "end") => {
      const g = latest.current;
      if (!g) return;
      const { ok, json } = await post("/api/live/game", { action, game: g.id });
      if (ok && json.game) accept(json.game as GameSnapshot);
      else setError(String(json.error ?? "That didn't work. Try again."));
    },
    [post, accept],
  );

  const start = useCallback(
    async (body: Record<string, unknown>) => {
      setError(null);
      const { ok, json } = await post("/api/live/game", { action: "start", ...body });
      if (ok && json.game) {
        joined.current.add((json.game as GameSnapshot).id);
        accept(json.game as GameSnapshot);
        return { ok: true as const };
      }
      if (json.code === "schema") setSchema(true);
      return { ok: false as const, error: String(json.error ?? "The game didn't start. Try again."), code: String(json.code ?? "") };
    },
    [post, accept],
  );

  const watch = useCallback(async () => {
    const { json } = await post("/api/live/game", { action: "join", watch: true });
    const g = (json as { game?: GameSnapshot | null }).game;
    if (g) accept(g);
  }, [post, accept]);

  /** This device's clock lined up with the server's. */
  const toLocal = useCallback((iso: string | null) => (iso ? Date.parse(iso) - offset.current : null), []);

  return { game, lastWinner, schema, error, setError, refresh, answer, act, start, watch, toLocal, auth };
}
