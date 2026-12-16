"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { GameStage, type GameStripItem } from "@/components/live/game/game-stage";
import { GameHostBar } from "@/components/live/game/host-bar";
import { StartGameSheet, type SheetPerson } from "@/components/live/game/start-sheet";
import { TeamBar, TeamsSheet } from "@/components/live/teams";
import { useToast } from "@/components/tour/screens/v611";
import { groupTeams, type TeamsState } from "@/lib/teams";
import { teamNamesFor } from "@/lib/game/kinds";
import { gameTheme } from "@/lib/game/themes";
import type { GamePhase, GamePlayer, GameSnapshot } from "@/lib/game/types";
import { useLater } from "@/components/tour/screens/v611";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import type { TourData } from "@/lib/tour/types";
import { featuredGuest } from "@/lib/tour/helpers";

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
 * - "quick": the v6.23 full Online Party tour's one step (tap Start a game, the game starts by itself)
 * - v6.24 "teams": Jamie taps Teams, makes teams evenly and sends each team to its own video space
 * - v6.24 "team-joe": Uncle Joe's screen in his team's own video space
 * - v6.24 "team-back": Jamie in her team's space taps Bring everyone back together
 *
 * v6.24: the same people as the party room just before (Grandma Rose on the phone), so the game never shows
 * a different party. Phone callers stay in the main room, so they're never on a team.
 */
type Stage = "room" | "sheet-teams" | "sheet-go" | "joe-question" | "joe-reveal" | "joe-standings" | "finale" | "back" | "quick" | "teams" | "team-joe" | "team-back";

/** The demo question. Worded for the tour only (the real question bank never reaches a browser). */
const DEMO_Q = {
  prompt: "Every year, which country sends London the big Christmas tree that stands in Trafalgar Square?",
  choices: ["Sweden", "Norway", "Finland", "Denmark"],
  correct: 1,
  fact: "The tree is a thank-you for Britain's help during the Second World War.",
};

/** v6.24: the party room's own people (components/tour/screens/v611.tsx RoomScreen), with Grandma Rose on the phone. */
const GUESTS = ["Uncle Joe", "Grandma Rose", "Aunt Linda", "Maya Chen", "Chris Rivera"];
const PHONE = "grandma-rose";
const keyOf = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, "-");
const RIGHT = ["aunt-linda", "uncle-joe", "maya-chen", "host"];
const FIRST_POINTS: Record<string, number> = { "aunt-linda": 150, "uncle-joe": 140, "maya-chen": 120, host: 110 };
const FINAL_POINTS = [1240, 1180, 1010, 960, 905, 860];
const ACTIVITY = "Decorate the gingerbread";

type Cast = { key: string; name: string }[];
/** v6.24: the guest we follow is always in the room. If they aren't one of the usual five, they take Chris's place. */
/** The wall clock, read only inside effects (the game's countdowns count from it). */
const wallClock = () => Date.now();
function castOf(data: TourData): Cast {
  const f = featuredGuest(data);
  const names = f && f.id !== "rose" && !GUESTS.includes(f.name) ? GUESTS.map((n) => (n === "Chris Rivera" ? f.name : n)) : GUESTS;
  return [{ key: "host", name: data.hostName }, ...names.map((n) => ({ key: keyOf(n), name: n }))];
}
/** Whose team space the "team-joe" stage shows: the guest we follow (never a phone caller). */
function teamGuestKey(data: TourData): string {
  const f = featuredGuest(data);
  return f && f.id !== "rose" ? keyOf(f.name) : "uncle-joe";
}
/** Everyone who can be on a team: not phone callers (they stay in the main room). */
const teamable = (cast: Cast) => cast.filter((p) => p.key !== PHONE);
function defaultTeams(cast: Cast): string[][] {
  const t = teamable(cast);
  return [t.filter((_, i) => i % 2 === 1).map((p) => p.key), t.filter((_, i) => i % 2 === 0).map((p) => p.key)];
}
function partyTeamsOf(data: TourData, cast: Cast): string[][] | null {
  const t = data.gameTeams;
  return t && t.length >= 2 && t.flat().length === teamable(cast).length ? t : null;
}
function teamsOf(data: TourData, cast: Cast): string[][] {
  return partyTeamsOf(data, cast) ?? defaultTeams(cast);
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
    phone: p.key === PHONE,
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
    answered: phase === "question" ? 4 : o.cast.length,
    of: o.cast.length,
    myChoice: o.choice,
    players,
    question: showQ ? { idx: 0, prompt: DEMO_Q.prompt, choices: DEMO_Q.choices, double: false, mine: false, about: null } : undefined,
    reveal:
      phase === "reveal" || phase === "standings"
        ? { correct: DEMO_Q.correct, funFact: DEMO_Q.fact, counts: [1, 4, 1, 0], right: RIGHT, fastest: "aunt-linda", myPoints: FIRST_POINTS[o.me] ?? 0, skipped: false }
        : undefined,
  };
}

/** Final scores: Aunt Linda has the top score, and with teams her team leads. */
const LEAD = "aunt-linda";
function finalScores(cast: Cast, teams: string[][] | null): Record<string, number> {
  const leadTeam = teams?.find((t) => t.includes(LEAD)) ?? [];
  const order = [
    ...cast.filter((p) => p.key === LEAD),
    ...cast.filter((p) => p.key !== LEAD && leadTeam.includes(p.key)),
    ...cast.filter((p) => p.key !== LEAD && !leadTeam.includes(p.key)),
  ];
  // Without teams the list is simply Linda first; with teams her teammates come next so her team's total leads.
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
  const later = useLater(stage);
  const phone = useSyncExternalStore(subscribePhone, readPhone, () => false);
  const cast = castOf(data);
  const joeSide = stage.startsWith("joe-") || stage === "team-joe";
  const me = stage === "team-joe" ? teamGuestKey(data) : joeSide ? "uncle-joe" : "host";
  const startsInGame = (joeSide && stage !== "team-joe") || stage === "finale" || stage === "back";
  const [sheet, setSheet] = useState(stage === "sheet-teams" || stage === "sheet-go");
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [left, setLeft] = useState(false);
  const done = useRef<string>("");
  // v6.24: the party's teams (the real Teams sheet, with nothing sent).
  const { say, node: toastNode } = useToast();
  const [teamsOpen, setTeamsOpen] = useState(false);
  const [teamsState, setTeamsState] = useState<TeamsState | null>(() => {
    const t = partyTeamsOf(data, cast);
    return t ? { id: "tour", names: teamNamesFor("christmas", t.length), status: data.teamsApart ? "apart" : "together", activity: ACTIVITY, assignments: Object.fromEntries(t.flatMap((keys, i) => keys.map((k) => [k, i]))) } : null;
  });
  const teamList = teamsState ? groupTeams(teamsState.names, teamsState.assignments ?? {}) : null;
  const teamOf = (key: string) => (teamList ? teamList.findIndex((t) => t.includes(key)) : -1);
  const apart = teamsState?.status === "apart";
  const inTeam = apart && (stage === "team-joe" || stage === "team-back") ? teamOf(me) : -1;

  // Each stage's own moment, once, after the transition card is gone.
  useEffect(() => {
    if (!settled || done.current === stage) return;
    done.current = stage;
    const teams = teamsOf(data, cast);
    const now = wallClock();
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
    if (stage === "team-joe") later(() => act({ on: "event", target: "team-seen" }), 2400);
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

  const people: SheetPerson[] = cast.map((p) => ({ key: p.key, name: p.name, phone: p.key === PHONE }));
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
        if (id === "game-options" || id === "game-teams" || id === "game-make-teams" || id === "teams-make") later(() => act({ on: "click", target: id }), 0);
        // The two new teams come into view inside the sheet.
        if (id === "game-make-teams") later(() => centerInSheet("game-team-picker"), 150);
      }}
    >
      {toastNode}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <p className="truncate font-display text-lg font-semibold">{data.title}</p>
        <p className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs">
          {inTeam >= 0 && teamList ? teamList[inTeam].length + " in this team" : cast.length + " here · 1 by phone"}
        </p>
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
      ) : inTeam >= 0 && teamList && teamsState ? (
        <div className="flex min-h-0 flex-1 flex-col" data-tour="team-space" data-testid="tour-team-space">
          <div className="grid min-h-0 grid-cols-2 content-start gap-2 overflow-y-auto p-3 sm:grid-cols-3" data-tour="room-grid">
            {teamList[inTeam].map((k) => {
              const p = cast.find((c) => c.key === k);
              return p ? (
                <div key={k} className="aspect-video gallery-tile">
                  <Tile name={p.name} compact={false} you={k === me} host={k === "host"} />
                </div>
              ) : null;
            })}
          </div>
          <div className="mt-auto pt-2 pb-3" data-tour="team-bar">
            <TeamBar
              name={teamsState.names[inTeam]}
              team={inTeam}
              activity={teamsState.activity}
              count={teamList[inTeam].length}
              isHost={!joeSide}
              onBack={() => undefined}
              onTogether={() => {
                act({ on: "click", target: "team-together" });
                say("Bringing you back to everyone…");
                later(() => {
                  setTeamsState((t) => (t ? { ...t, status: "together" } : t));
                  update({ teamsApart: false });
                  act({ on: "event", target: "teams-together" });
                }, 1500);
              }}
            />
          </div>
        </div>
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
          {!sheet && !teamsOpen && (
            <div className="flex flex-wrap justify-center gap-2 px-3 pt-1 pb-4">
              <button type="button" className="btn btn-sm btn-outline-light">Mic</button>
              <button type="button" className="btn btn-sm btn-outline-light">Camera</button>
              <button type="button" className="btn btn-sm btn-outline-light">✋ Raise hand</button>
              <button type="button" className="btn btn-sm btn-outline-light">🕒 Schedule</button>
              {!joeSide && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-light"
                  onClick={() => {
                    setTeamsOpen(true);
                    act({ on: "click", target: "teams-open" });
                  }}
                  data-tour="teams-open"
                  data-testid="tour-teams-open"
                >
                  <Icon name="users" className="h-4 w-4" /> Teams
                </button>
              )}
              <button type="button" className="btn btn-sm btn-outline-light" onClick={openSheet} data-tour="game-open" data-testid="tour-game-open">
                <Icon name="bow" className="h-4 w-4" /> Start a game
              </button>
            </div>
          )}
        </>
      )}
      {teamsOpen && (
        <TeamsSheet
          tour
          category="christmas"
          people={teamable(cast)}
          teams={teamsState}
          here={null}
          initialActivity={ACTIVITY}
          onSave={async (names, assignments, activity) => {
            setTeamsState((t) => ({ id: "tour", names, status: t?.status ?? "together", activity: activity || null, assignments }));
            update({ gameTeams: groupTeams(names, assignments) });
            return null;
          }}
          onApart={async () => {
            setTeamsState((t) => (t ? { ...t, status: "apart" } : t));
            update({ teamsApart: true });
            setTeamsOpen(false);
            say("Sending each team to its own video space…");
            later(() => act({ on: "event", target: "teams-sent" }), 1400);
            return null;
          }}
          onTogether={async () => null}
          onVisit={() => undefined}
          onClose={() => setTeamsOpen(false)}
        />
      )}
      {sheet && (
        <StartGameSheet
          partyTeams={partyTeamsOf(data, cast)}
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
