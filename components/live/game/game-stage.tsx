"use client";

import "./game.css";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { finishLine, leadLine, places, podiumLine, resultLine } from "@/lib/game/scoring";
import { teamScores, TEAM_RINGS } from "@/lib/game/teams";
import type { GameTheme } from "@/lib/game/themes";
import type { GameSnapshot } from "@/lib/game/types";
import { FinaleCard, GameConfetti, GameSlimBar, IntroCard, PausedNote, QuestionCard, StandingsCard, type StandRow } from "./views";
import { playRevealChime, playRoll, playZip, readAloud } from "./sound";
import { GamePicture, Rosette } from "./pictures";
import { GameLogo, logoToneFor } from "@/components/game/game-logo";

export type GameTileDeco = { ring: string | null; ringLabel: string | null; rosette: "right" | "fastest" | null; chip: string | null };
export type GameStripItem = { key: string; player: string | null; name: string };

const BIG_KEY = "yule-game-bigger-text";
const bigListeners = new Set<() => void>();
function subscribeBig(cb: () => void) {
  bigListeners.add(cb);
  return () => bigListeners.delete(cb);
}
const readBig = () => (typeof window !== "undefined" && window.localStorage.getItem(BIG_KEY) === "1");
function setBig(v: boolean) {
  try {
    window.localStorage.setItem(BIG_KEY, v ? "1" : "0");
  } catch {
    /* private mode */
  }
  bigListeners.forEach((f) => f());
}

/** A ticking clock for the parts that change on time (intro to countdown, the finale's 20 seconds). */
function useNow(on: boolean, ms = 250) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [on, ms]);
  return now;
}

/** Tiles slide into their new order (FLIP, about 600 ms). */
function useFlip(order: string) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<Map<string, number>>(new Map());
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const next = new Map<string, number>();
    el.querySelectorAll<HTMLElement>("[data-flip]").forEach((c) => {
      const k = c.dataset.flip as string;
      const x = c.offsetLeft;
      next.set(k, x);
      const before = last.current.get(k);
      if (before !== undefined && before !== x && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        c.style.transition = "none";
        c.style.transform = "translateX(" + (before - x) + "px)";
        requestAnimationFrame(() => {
          c.style.transition = "";
          c.style.transform = "";
        });
      }
    });
    last.current = next;
  }, [order]);
  return ref;
}

export function GameStage({
  game,
  theme,
  items,
  renderTile,
  isHost,
  partyCam,
  phone,
  chatOpen,
  onCloseChat,
  phoneOnCall,
  lastWinner,
  onAnswer,
  onWatch,
  onDismiss,
  onAgain,
  onResume,
  onSeeAll,
  hostBar = null,
  quiet = false,
}: {
  /** The demo tour: no sound effects (the narration does the talking). */
  quiet?: boolean;
  /** The host's slim game bar, at the top right of the card area. */
  hostBar?: React.ReactNode;
  game: GameSnapshot;
  theme: GameTheme;
  items: GameStripItem[];
  renderTile: (item: GameStripItem, compact: boolean, deco: GameTileDeco) => React.ReactNode;
  isHost: boolean;
  partyCam: boolean;
  phone: boolean;
  chatOpen: boolean;
  onCloseChat: () => void;
  phoneOnCall: boolean;
  lastWinner: string | null;
  onAnswer: (i: number) => void;
  onWatch: () => void;
  onDismiss: () => void;
  onAgain?: () => void;
  onResume: () => void;
  /** "See everyone's score" opens the People panel. */
  onSeeAll?: () => void;
}) {
  const big = useSyncExternalStore(subscribeBig, readBig, () => false);
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    // Line this device's clock up with the server's each time a new state arrives.
    const t = window.setTimeout(() => setOffset(Date.parse(game.serverNow) - Date.now()), 0);
    return () => window.clearTimeout(t);
  }, [game.serverNow]);
  const local = (iso: string | null) => (iso ? Date.parse(iso) - offset : null);
  const phase = game.phase;
  const finished = game.status === "finished";
  const paused = game.status === "paused";
  const memories = game.mode === "memories";
  const now = useNow(phase === "intro" || finished || (chatOpen && phone));
  const startedAt = local(game.phaseStartedAt) ?? now;
  const endsAt = local(game.phaseEndsAt);
  const myKey = game.me?.key ?? null;
  const watching = partyCam || !game.me || game.me.watching;

  // Sounds: the zip when a question opens, the chime at the reveal, the roll before the winner.
  const heard = useRef<string>("");
  useEffect(() => {
    const k = game.id + ":" + game.idx + ":" + phase + ":" + game.status;
    if (heard.current === k || paused || quiet) return;
    heard.current = k;
    if (finished) playRoll();
    else if (phase === "question") playZip();
    else if (phase === "reveal" && !game.reveal?.skipped) playRevealChime();
  }, [game.id, game.idx, phase, game.status, finished, paused, game.reveal?.skipped, quiet]);

  const players = game.players;
  const active = players.filter((p) => !p.watching);
  const scoreOrder = phase === "standings" || finished;
  const sortedItems = useMemo(() => {
    if (!scoreOrder) return items;
    const score = (it: GameStripItem) => players.find((p) => p.key === it.player)?.score ?? -1;
    return [...items].sort((a, b) => score(b) - score(a));
  }, [items, players, scoreOrder]);
  const stripRef = useFlip(sortedItems.map((i) => i.key).join(","));
  useEffect(() => {
    if (scoreOrder && phone) stripRef.current?.scrollTo({ left: 0, behavior: "smooth" });
  }, [scoreOrder, phone, stripRef]);

  const scores = active.map((p) => p.score).sort((a, b) => b - a);
  const decoFor = (it: GameStripItem): GameTileDeco => {
      const p = it.player ? players.find((x) => x.key === it.player) : null;
      const showBadges = (phase === "reveal" || phase === "standings") && !finished;
      const right = showBadges && p ? game.reveal?.right.includes(p.key) : false;
      const fastest = right && game.reveal?.fastest === p?.key;
      const team = game.playAs === "teams" && p && p.team !== null ? p.team : null;
      const place = p ? 1 + scores.filter((s) => s > p.score).length : null;
      return {
        ring: team !== null ? TEAM_RINGS[team % TEAM_RINGS.length] : null,
        ringLabel: team !== null ? game.teamNames[team] ?? null : null,
        rosette: right ? (fastest ? "fastest" : "right") : null,
        chip: phase === "standings" && p && !p.watching && !memories ? place + " · " + p.score.toLocaleString("en-US") : null,
      };
  };

  const q = game.question;
  const rightText = q && game.reveal ? q.choices[game.reveal.correct] : "";
  const result =
    phase === "reveal" && q && game.reveal
      ? resultLine({
          points: game.reveal.myPoints,
          rightAnswer: rightText,
          answered: game.myChoice !== null,
          memories,
          mine: q.mine,
          watching,
          skipped: game.reveal.skipped,
        })
      : null;

  const read = () => {
    if (!q) return;
    readAloud(q.prompt + ". " + q.choices.map((c, i) => (i + 1) + ", " + c + ".").join(" "));
  };

  // Finale: "And the winner is…" for 2 seconds, then the winner. Guests go back to the party after 20 seconds.
  const finAt = finished ? startedAt : 0;
  const revealWinner = finished && now - finAt > 2000;
  const backIn = finished && !isHost ? Math.max(0, Math.ceil((finAt + 22000 - now) / 1000)) : null;
  useEffect(() => {
    if (finished && !isHost && backIn === 0) onDismiss();
  }, [finished, isHost, backIn, onDismiss]);

  let card: React.ReactNode = null;
  let top: React.ReactNode = null;
  if (finished) {
    const teamRows = game.playAs === "teams" ? teamScores(players, game.teamNames) : null;
    const winners = memories
      ? []
      : teamRows
        ? players.filter((p) => p.team === teamRows[0]?.team && !p.watching).map((p) => p.key)
        : active.filter((p) => p.score === scores[0] && p.score > 0).map((p) => p.key);
    // Top scorer first (a winning team shows its best player in the first spot).
    const scoreOf = (k: string | null) => players.find((p) => p.key === k)?.score ?? 0;
    const winnerItems = items.filter((it) => it.player && winners.includes(it.player)).sort((a, b) => scoreOf(b.player) - scoreOf(a.player));
    const me = myKey ? active.find((p) => p.key === myKey) : null;
    const pl = me ? places(scores)[scores.indexOf(me.score)] : null;
    const tied = me ? scores.filter((s) => s === me.score).length > 1 : false;
    const podium = teamRows ? teamRows.slice(0, 3).map((r, i) => (i + 1) + " " + r.name + " " + r.score.toLocaleString("en-US")).join(" · ") : podiumLine(active);
    const nobody = !memories && (scores.length === 0 || scores[0] <= 0);
    const winnerName = nobody ? null : teamRows ? teamRows[0]?.name ?? null : winners.length > 1 ? active.filter((p) => winners.includes(p.key)).map((p) => p.name).join(" and ") : game.winnerName;
    card = (
      <FinaleCard
        logo={memories ? undefined : <GameLogo tone={logoToneFor(theme.panel)} size={phone ? 0.36 : 0.46} />}
        memories={memories}
        winner={winnerName}
        winnerTile={
          revealWinner && winnerItems.length ? (
            <div className={"grid h-full gap-1.5 " + (winnerItems.length > 1 ? "grid-cols-2" : "")}>
              {winnerItems.slice(0, 4).map((it) => (
                <div key={it.key} className="min-h-0">
                  {renderTile(it, false, { ring: null, ringLabel: null, rosette: null, chip: null })}
                </div>
              ))}
            </div>
          ) : null
        }
        podium={nobody ? null : podium || null}
        mine={!nobody && me && pl ? finishLine(pl, me.score, tied) : null}
        host={isHost && !partyCam}
        onBack={onDismiss}
        onAgain={onAgain}
        backIn={backIn}
        revealWinner={revealWinner}
      />
    );
    if (revealWinner && !memories && winnerName) top = <GameConfetti colors={theme.confetti} />;
  } else if (phase === "intro") {
    const sinceStart = now - startedAt;
    const left = endsAt ? Math.ceil((endsAt - now) / 1000) : 3;
    const countdown = !paused && sinceStart >= 4000 ? Math.max(1, Math.min(3, left)) : null;
    card = (
      <IntroCard logo={<GameLogo tone={logoToneFor(theme.panel)} size={phone ? 0.5 : 0.72} />} label={game.setLabel} count={game.count} countdown={countdown} rematch={lastWinner} onWatch={partyCam ? undefined : onWatch} watching={Boolean(game.me?.watching)} />
    );
  } else if (phase === "standings") {
    const rows: StandRow[] = active
      .map((p) => ({ key: p.key, name: p.name, score: p.score, last: p.lastPoints, joinedAt: p.joinedAt, me: p.key === myKey, team: game.playAs === "teams" && p.team !== null ? game.teamNames[p.team] ?? null : null }))
      .sort((a, b) => b.score - a.score);
    const teams = game.playAs === "teams" ? teamScores(players, game.teamNames).map((t) => ({ name: t.name, score: t.score })) : null;
    card = <StandingsCard idx={game.idx} count={game.count} rows={rows} lead={teams ? null : leadLine(active)} teams={teams} lastNext={game.idx === game.count - 2 && game.count >= 5} phone={phone} onAll={onSeeAll} />;
  } else if (q && (phase === "question" || phase === "reveal")) {
    card = (
      <QuestionCard
        theme={theme}
        q={{ idx: q.idx, count: game.count, prompt: q.prompt, choices: q.choices, double: q.double, mine: q.mine }}
        phase={phase}
        myChoice={game.myChoice}
        reveal={phase === "reveal" && game.reveal ? { correct: game.reveal.correct, counts: game.reveal.counts, funFact: game.reveal.funFact } : null}
        endsAt={phase === "question" ? endsAt : null}
        total={phase === "question" ? game.answerSeconds : null}
        paused={paused}
        pausedLeft={game.pausedLeftMs}
        answered={game.answered}
        of={game.of}
        big={big}
        onBig={() => setBig(!big)}
        onRead={read}
        onPick={onAnswer}
        watching={watching}
        phoneNotice={isHost && phoneOnCall}
        result={result}
        memories={memories}
      />
    );
  }

  const slim = phone && chatOpen && phase === "question" && q && !finished;
  const leftNow = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : null;
  return (
    <div className="game-area" data-testid="game-stage" data-phase={finished ? "finished" : phase} data-status={game.status} style={{ "--g-accent": theme.accent, "--g-panel": theme.panel, "--g-panel-text": theme.panelText, "--g-panel-label": theme.panelLabel } as React.CSSProperties}>
      {top}
      <div ref={stripRef} className="game-strip" data-testid="game-strip">
        {sortedItems.map((it) => {
          const deco = decoFor(it);
          return (
            <div key={it.key} data-flip={it.key} className="game-strip-tile" data-testid="game-strip-tile" data-player={it.player ?? ""}>
              {renderTile(it, true, deco)}
              {deco.ring && <span className="game-ring" style={{ "--ring": deco.ring } as React.CSSProperties} aria-hidden="true" />}
              {deco.chip && <span className="game-chip" data-testid="game-chip">{deco.chip}</span>}
              {deco.rosette && (
                <span className="game-rosette-slot" data-testid={"game-rosette-" + deco.rosette}>
                  <Rosette big={deco.rosette === "fastest"} label={deco.rosette === "fastest" ? it.name + " was the fastest right answer" : it.name + " got it right"} />
                </span>
              )}
            </div>
          );
        })}
      </div>
      {slim ? (
        <GameSlimBar idx={q.idx} left={game.answerSeconds && !paused ? leftNow : null} onBack={onCloseChat} />
      ) : (
        <div className="game-main" data-testid="game-main">
          <div className="relative w-full max-w-[880px]">
            {hostBar && <div className="relative z-30 mb-2 flex justify-end">{hostBar}</div>}
            <div className="relative">
              {card}
              {card && <GamePicture name={theme.corner} className="game-corner" />}
            </div>
            {paused && !finished && <PausedNote host={isHost && !partyCam} onResume={onResume} />}
          </div>
        </div>
      )}
    </div>
  );
}
