"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { GameStage, type GameStripItem } from "@/components/live/game/game-stage";
import { GameHostBar } from "@/components/live/game/host-bar";
import { StartGameSheet, type SheetPerson } from "@/components/live/game/start-sheet";
import { teamNamesFor } from "@/lib/game/kinds";
import { gameTheme } from "@/lib/game/themes";
import type { GamePhase, GamePlayer, GameSnapshot } from "@/lib/game/types";
import { useLater } from "@/components/tour/screens/v611";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import type { TourData } from "@/lib/tour/types";

/**
 * v6.23 "Play a game at your party": the Online Party video room with Yule Know It, built from the real
 * game parts (the Start a game sheet, the game stage with its strip, ribbon clock, gold reveal, score order
 * and finale). The game itself is a scripted snapshot, so nothing here talks to the server.
 *
 * props.stage:
 * - "room": the video party, ring on Start a game (tap opens the real start sheet)
 * - "sheet-teams" / "sheet-go": the same sheet (the visitor makes teams, then starts the game)
 * - "joe-question" / "joe-reveal" / "joe-standings": Uncle Joe's screen, question, reveal, score order
 * - "finale" / "back": Jamie's screen, the winner, then Back to the party
 * - "quick": the full Online Party tour's one step (tap Start a game, the game starts by itself)
 */
type Stage = "room" | "sheet-teams" | "sheet-go" | "joe-question" | "joe-reveal" | "joe-standings" | "finale" | "back" | "quick";

/** The demo question. Worded for the tour only (the real question bank never reaches a browser). */
const DEMO_Q = {
  prompt: "Every year, which country sends London the big Christmas tree that stands in Trafalgar Square?",
  choices: ["Sweden", "Norway", "Finland", "Denmark"],
  correct: 1,
  fact: "The tree is a thank-you for Britain's help during the Second World War.",
};

const GUESTS = ["Uncle Joe", "Grandma Ruth", "Aunt Linda", "Maya Chen", "Chris Rivera", "Sam Patel", "Priya Shah", "Ben Okafor", "Lucy Tanaka"];
const keyOf = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, "-");
const RIGHT = ["grandma-ruth", "uncle-joe", "aunt-linda", "maya-chen", "host", "sam-patel", "ben-okafor"];
const FIRST_POINTS: Record<string, number> = { "grandma-ruth": 150, "uncle-joe": 140, "aunt-linda": 130, "maya-chen": 120, host: 110, "sam-patel": 100, "ben-okafor": 90 };
const FINAL_POINTS = [1240, 1180, 1010, 960, 905, 860, 820, 760, 690, 640];

type Cast = { key: string; name: string }[];
function castOf(data: TourData): Cast {
  return [{ key: "host", name: data.hostName }, ...GUESTS.map((n) => ({ key: keyOf(n), name: n }))];
}
function defaultTeams(cast: Cast): string[][] {
  return [cast.filter((_, i) => i % 2 === 1).map((p) => p.key), cast.filter((_, i) => i % 2 === 0).map((p) => p.key)];
}
function teamsOf(data: TourData, cast: Cast): string[][] {
  const t = (data as { gameTeams?: string[][] }).gameTeams;
  return t && t.length >= 2 && t.flat().length === cast.length ? t : defaultTeams(cast);
}

const iso = (ms: number) => new Date(ms).toISOString();

function snapshot(o: {
  cast: Cast;
  teams: string[][] | null;
  me: string;
  phase: GamePhase | "finished";
  startedAt: number;
  endsAt: number | null;
  choice: number | null;
  scores: Record<string, number>;
  last: Record<string, number>;
}): GameSnapshot {
  const teamOf = (k: string) => (o.teams ? o.teams.findIndex((t) => t.includes(k)) : -1);
  const players: GamePlayer[] = o.cast.map((p) => ({
    key: p.key,
    name: p.name,
    team: teamOf(p.key) >= 0 ? teamOf(p.key) : null,
    score: o.scores[p.key] ?? 0,
    lastPoints: o.last[p.key] ?? 0,
    joinedAt: 0,
    phone: false,
    watching: false,
  }));
  const me = players.find((p) => p.key === o.me) ?? null;
  const finished = o.phase === "finished";
  const phase: GamePhase = finished ? "finished" : o.phase;
  const showQ = phase === "question" || phase === "reveal";
  const top = [...players].sort((a, b) => b.score - a.score)[0];
  return {
    id: "tour-game",
    status: phase,
    phase,
    seq: 1,
    idx: finished ? 9 : 0,
    count: 10,
    mode: "points",
    setLabel: "Christmas",
    theme: "christmas",
    answerSeconds: 20,
    playAs: o.teams ? "teams" : "solo",
    teamNames: o.teams ? teamNamesFor("christmas", o.teams.length) : [],
    phaseStartedAt: iso(o.startedAt),
    phaseEndsAt: o.endsAt === null ? null : iso(o.endsAt),
    pausedLeftMs: null,
    serverNow: iso(Date.now()),
    winnerName: finished && top ? top.name : null,
    manager: o.me === "host",
    me: me ? { key: me.key, name: me.name, team: me.team, joinedAt: me.joinedAt, watching: false, score: me.score, lastPoints: me.lastPoints } : null,
    answered: phase === "question" ? 7 : 10,
    of: 10,
    myChoice: o.choice,
    players,
    question: showQ ? { idx: 0, prompt: DEMO_Q.prompt, choices: DEMO_Q.choices, double: false, mine: false, about: null } : undefined,
    reveal:
      phase === "reveal" || phase === "standings"
        ? { correct: DEMO_Q.correct, funFact: DEMO_Q.fact, counts: [1, 7, 1, 1], right: RIGHT, fastest: "grandma-ruth", myPoints: FIRST_POINTS[o.me] ?? 0, skipped: false }
        : undefined,
  };
}

/** Final scores: the team with Grandma Ruth wins, and she has the top score. */
function finalScores(cast: Cast, teams: string[][] | null): Record<string, number> {
  const ruthTeam = teams?.find((t) => t.includes("grandma-ruth")) ?? [];
  const order = [
    ...cast.filter((p) => p.key === "grandma-ruth"),
    ...cast.filter((p) => p.key !== "grandma-ruth" && ruthTeam.includes(p.key)),
    ...cast.filter((p) => p.key !== "grandma-ruth" && !ruthTeam.includes(p.key)),
  ];
  // Without teams the list is simply Ruth first; with teams her teammates come next so her team's total leads.
  const out: Record<string, number> = {};
  order.forEach((p, i) => (out[p.key] = FINAL_POINTS[i] ?? 500));
  return out;
}

const phoneQuery = "(max-width: 639px)";
function subscribePhone(cb: () => void) {
  const m = window.matchMedia(phoneQuery);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const readPhone = () => window.matchMedia(phoneQuery).matches;

function Tile({ name, you, host, compact }: { name: string; you?: boolean; host?: boolean; compact: boolean }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl bg-[radial-gradient(ellipse_at_center,#2d5c45,#0d231a)] ring-1 ring-white/10" data-testid="tour-game-tile">
      <Avatar name={name} className={compact ? "h-8 w-8 text-xs sm:h-11 sm:w-11 sm:text-sm" : "h-16 w-16 text-xl sm:h-20 sm:w-20 sm:text-2xl"} />
      <span className={"absolute bottom-1 left-1 max-w-[calc(100%-0.5rem)] truncate rounded-full bg-black/45 px-1.5 py-0.5 " + (compact ? "text-[10px] sm:text-xs" : "text-xs sm:text-sm")}>
        {you ? "You" : name}
        {host && !you ? " · host" : ""}
      </span>
    </div>
  );
}

export function GameRoomScreen({ data, act, props, update, beat, settled = true }: ScreenProps) {
  const stage = ((props.stage as Stage) ?? "room") as Stage;
  const later = useLater();
  const phone = useSyncExternalStore(subscribePhone, readPhone, () => false);
  const cast = castOf(data);
  const joeSide = stage.startsWith("joe-");
  const me = joeSide ? "uncle-joe" : "host";
  const startsInGame = joeSide || stage === "finale" || stage === "back";
  const [sheet, setSheet] = useState(stage === "sheet-teams" || stage === "sheet-go");
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [left, setLeft] = useState(false);
  const done = useRef<string>("");

  // Each stage's own moment, once, after the transition card is gone.
  useEffect(() => {
    if (!settled || done.current === stage) return;
    done.current = stage;
    const teams = teamsOf(data, cast);
    const now = Date.now();
    if (stage === "joe-question") {
      later(() => setSnap(snapshot({ cast, teams, me, phase: "question", startedAt: now - 6000, endsAt: now + 60000, choice: null, scores: {}, last: {} })), 0);
    }
    if (stage === "joe-reveal") {
      // The ribbon runs out, then the right answer glows gold.
      later(() => setSnap((s) => (s ? { ...s, phaseStartedAt: iso(now - 17000), phaseEndsAt: iso(now + 2600), serverNow: iso(Date.now()) } : s)), 0);
      later(() => setSnap(snapshot({ cast, teams, me, phase: "reveal", startedAt: Date.now(), endsAt: null, choice: DEMO_Q.correct, scores: FIRST_POINTS, last: FIRST_POINTS })), 2900);
      later(() => act({ on: "event", target: "game-revealed" }), 3900);
    }
    if (stage === "joe-standings") {
      later(() => setSnap(snapshot({ cast, teams, me, phase: "standings", startedAt: Date.now(), endsAt: null, choice: DEMO_Q.correct, scores: FIRST_POINTS, last: FIRST_POINTS })), 300);
      later(() => act({ on: "event", target: "game-standings" }), 1700);
    }
    if (stage === "finale") {
      const scores = finalScores(cast, teams);
      later(() => setSnap(snapshot({ cast, teams, me: "host", phase: "finished", startedAt: Date.now(), endsAt: null, choice: null, scores, last: {} })), 0);
      later(() => act({ on: "event", target: "game-winner" }), 3000);
    }
    if (stage === "back" && !snap) {
      later(() => setSnap(snapshot({ cast, teams, me: "host", phase: "finished", startedAt: Date.now() - 5000, endsAt: null, choice: null, scores: finalScores(cast, teams), last: {} })), 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per stage (the room stays on screen between steps)
  }, [stage, settled]);

  // The ringed control inside the start sheet: scroll the sheet itself (never the page) so it sits in view.
  const rootRef = useRef<HTMLDivElement>(null);
  const centerInSheet = (id: string) => {
    const root = rootRef.current;
    const sc = root?.querySelector<HTMLElement>("[data-testid=game-sheet] .overflow-y-auto");
    const el = root?.querySelector<HTMLElement>("[data-testid=" + id + "]");
    if (!sc || !el) return;
    const a = sc.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    // Taller than the sheet: line up its top; else center it.
    const shift = r.height > a.height - 24 ? r.top - a.top - 12 : r.top - a.top - (a.height - r.height) / 2;
    sc.scrollTo({ top: sc.scrollTop + shift, behavior: "smooth" });
  };
  useEffect(() => {
    const id = beat === 1 ? "game-teams" : beat === 2 ? "game-make-teams" : null;
    if (!id) return;
    const t = window.setTimeout(() => centerInSheet(id), 60);
    return () => window.clearTimeout(t);
  }, [beat, stage]);

  function begin(teams: string[][] | null, quick: boolean) {
    setSheet(false);
    const now = Date.now();
    // The real intro: the card for 4 seconds, then the bow countdown (shortened a little for the tour).
    const lead = quick ? 3000 : 1500;
    setSnap(snapshot({ cast, teams, me: "host", phase: "intro", startedAt: now - lead, endsAt: now + 7000 - lead, choice: null, scores: {}, last: {} }));
    later(() => {
      const t = Date.now();
      setSnap(snapshot({ cast, teams, me: "host", phase: "question", startedAt: t, endsAt: t + 20000, choice: null, scores: {}, last: {} }));
      act({ on: "event", target: "game-question" });
    }, 7000 - lead);
    // The full tour's one step moves on once the question has been on screen for a moment (and the line is over).
    if (quick) later(() => act({ on: "event", target: "game-question-seen" }), 7000 - lead + 2500);
  }

  const openSheet = () => {
    setSheet(true);
    act({ on: "click", target: "game-open" });
    if (stage === "quick") later(() => begin(null, true), 1700);
  };

  const people: SheetPerson[] = cast.map((p) => ({ key: p.key, name: p.name, phone: false }));
  const items: GameStripItem[] = cast.map((p) => ({ key: p.key, player: p.key, name: p.name }));
  const showGame = snap !== null && !left;
  const shown = snap && chosen !== null && snap.phase === "question" ? { ...snap, myChoice: chosen } : snap;

  return (
    // The room fills the space between the tour bar and the caption box exactly, so the page never scrolls
    // (inside, the caption box is already accounted for, hence --yt-coach is 0 for the sheet and the game).
    <div className="h-[calc(100dvh-var(--yt-top,52px)-var(--yt-coach,0px)-24px)]">
    <div
      ref={rootRef}
      className="relative flex h-full flex-col overflow-hidden bg-pine-950 text-cream"
      data-testid="tour-game-room"
      style={{ "--tp-w": "min(44vw,26rem)", "--yt-coach": "0px" } as React.CSSProperties}
      onClickCapture={(e) => {
        const id = (e.target as HTMLElement).closest("[data-testid]")?.getAttribute("data-testid");
        if (id === "game-options" || id === "game-teams" || id === "game-make-teams") later(() => act({ on: "click", target: id }), 0);
        // The two new teams come into view inside the sheet.
        if (id === "game-make-teams") later(() => centerInSheet("game-team-picker"), 150);
      }}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <p className="truncate font-display text-lg font-semibold">{data.title}</p>
        <p className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs">{cast.length} here</p>
      </div>
      {showGame && shown ? (
        <div className="flex min-h-0 flex-1 flex-col pt-2">
          <GameStage
            quiet
            game={shown}
            theme={gameTheme("christmas")}
            items={items}
            renderTile={(it, compact) => <Tile name={it.name} compact={compact} you={it.key === me} host={it.key === "host"} />}
            isHost={!joeSide}
            partyCam={false}
            phone={phone}
            chatOpen={false}
            onCloseChat={() => undefined}
            phoneOnCall={false}
            lastWinner={null}
            onAnswer={(i) => {
              if (!snap || snap.phase !== "question") return;
              setChosen(i);
              act({ on: "click", target: "game-tile-" + i });
            }}
            onWatch={() => undefined}
            onDismiss={() => {
              setLeft(true);
              act({ on: "click", target: "game-back" });
            }}
            onResume={() => undefined}
            // On a phone the tour leaves out the host's Game controls button so the whole question fits above the caption box.
            hostBar={!joeSide && !phone && shown.phase !== "finished" ? <GameHostBar game={shown} phone={phone} phoneGuests={[]} onAct={() => undefined} onAnswerFor={() => undefined} /> : null}
          />
        </div>
      ) : startsInGame && !left ? (
        <div className="flex-1" />
      ) : (
        <>
          <div
            className={(left ? "motion-safe:animate-toast-in " : "") + "grid min-h-0 grid-cols-2 content-start gap-2 overflow-y-auto p-3 sm:grid-cols-3 lg:grid-cols-5 " + (sheet ? "sm:w-[calc(100%-var(--tp-w)-1.5rem)] sm:grid-cols-2 lg:grid-cols-3" : "")}
            data-tour="room-grid"
          >
            {cast.map((p) => (
              <div key={p.key} className="aspect-video gallery-tile" data-flip={p.key}>
                <Tile name={p.name} compact={false} you={p.key === me} host={p.key === "host"} />
              </div>
            ))}
          </div>
          {!sheet && (
            <div className="flex flex-wrap justify-center gap-2 px-3 pt-1 pb-4">
              <button type="button" className="btn btn-sm btn-outline-light">Mic</button>
              <button type="button" className="btn btn-sm btn-outline-light">Camera</button>
              <button type="button" className="btn btn-sm btn-outline-light">✋ Raise hand</button>
              <button type="button" className="btn btn-sm btn-outline-light">🕒 Schedule</button>
              <button type="button" className="btn btn-sm btn-outline-light" onClick={openSheet} data-tour="game-open" data-testid="tour-game-open">
                <Icon name="bow" className="h-4 w-4" /> Start a game
              </button>
            </div>
          )}
        </>
      )}
      {sheet && (
        <StartGameSheet
          tour
          category="christmas"
          plan={null}
          ownCount={0}
          people={people}
          inOtherRooms={0}
          showHowHref={null}
          rematch={null}
          onRecallAndStart={() => undefined}
          onStart={async (_s, teams) => {
            if (stage === "quick") return null;
            if (teams) update({ gameTeams: teams } as unknown as Partial<TourData>);
            act({ on: "click", target: "game-start" });
            begin(teams, false);
            return null;
          }}
          onClose={() => setSheet(false)}
        />
      )}
    </div>
    </div>
  );
}
