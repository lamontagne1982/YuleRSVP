"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { kindGame, setOrder, teamNamesFor } from "@/lib/game/kinds";
import { minutesFor, questionsWord, SET_LABELS, type SetKey } from "@/lib/game/sets";
import { makeTeams, teamCount, TEAM_RINGS } from "@/lib/game/teams";
import type { GamePlan, GameSettings } from "@/lib/game/types";
import { GameLogo } from "@/components/game/game-logo";

export type SheetPerson = { key: string; name: string; phone: boolean };

const COUNTS: GameSettings["count"][] = [5, 10, 15];
const LEVELS: { v: GameSettings["level"]; label: string }[] = [
  { v: "easy", label: "Easy (great with kids)" },
  { v: "mix", label: "Family mix" },
  { v: "tricky", label: "Tricky" },
];
const CLOCKS: { v: GameSettings["seconds"]; label: string }[] = [
  { v: 20, label: "20 seconds" },
  { v: 30, label: "30 seconds" },
  { v: null, label: "No rush (no clock, no speed points)" },
];

/** The summary line under the title: "10 Christmas questions · about 8 minutes · everyone plays for themselves". */
export function summaryLine(s: GameSettings, memories: boolean): string {
  if (memories) return questionsWord("memories", s.count) + " · no clock · no points";
  const who = s.playAs === "teams" ? "in teams" : "everyone plays for themselves";
  return questionsWord(s.set, s.count) + " · about " + minutesFor(s.count) + " minutes · " + who;
}

export function defaultSettings(category: string | null, plan: GamePlan | null, ownCount: number): GameSettings {
  const k = kindGame(category);
  const sets = setOrder(category);
  const planned = plan?.set && (sets.includes(plan.set as SetKey) || (plan.set === "own" && ownCount > 0)) ? (plan.set as SetKey) : null;
  return {
    set: k.mode === "memories" ? "memories" : (planned ?? k.set),
    count: k.mode === "memories" ? (Math.min(15, Math.max(1, ownCount)) as GameSettings["count"]) : (plan?.count ?? 10),
    level: plan?.level ?? "mix",
    seconds: plan?.seconds === undefined ? 20 : plan.seconds,
    playAs: "solo",
  };
}

function Choice({ on, children, onClick, testId }: { on: boolean; children: React.ReactNode; onClick: () => void; testId?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      data-testid={testId}
      className={"rounded-xl px-3 py-2 text-left text-sm font-semibold ring-1 transition " + (on ? "bg-gold text-pine-950 ring-gold" : "bg-white/[0.06] text-cream ring-white/15 hover:bg-white/10")}
    >
      {children}
    </button>
  );
}

/**
 * v6.23: the Start a game sheet, in the same place as Rooms and Schedule (bottom sheet on phones, right panel on
 * laptops). One tap starts with the party kind's defaults; the options open in place.
 */
export function StartGameSheet({
  category,
  plan,
  ownCount,
  people,
  inOtherRooms,
  showHowHref,
  rematch,
  onRecallAndStart,
  onStart,
  onClose,
  tour = false,
  partyTeams = null,
}: {
  category: string | null;
  plan: GamePlan | null;
  ownCount: number;
  /** Everyone in the main room who can play (not the party cam). */
  people: SheetPerson[];
  /** People away with their team right now (v6.24 host-made teams). */
  inOtherRooms: number;
  /** v6.24: the party's teams (host-made), grouped by player key. The game uses the same teams. */
  partyTeams?: string[][] | null;
  showHowHref: string | null;
  rematch: string | null;
  onRecallAndStart: (settings: GameSettings, teams: string[][] | null) => void;
  onStart: (settings: GameSettings, teams: string[][] | null) => Promise<string | null>;
  onClose: () => void;
  tour?: boolean;
}) {
  const k = kindGame(category);
  const memories = k.mode === "memories";
  const [s, setS] = useState<GameSettings>(() => ({ ...defaultSettings(category, plan, ownCount), ...(partyTeams && k.mode !== "memories" ? { playAs: "teams" as const } : {}) }));
  const [open, setOpen] = useState(false);
  const [teams, setTeams] = useState<string[][] | null>(partyTeams);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sets = useMemo(() => {
    const list = setOrder(category).filter((x) => x !== "memories");
    return ownCount > 0 ? (["own", ...list] as SetKey[]) : list;
  }, [category, ownCount]);
  const names = teams ? teamNamesFor(category, teams.length) : [];
  const nameOf = (key: string) => people.find((p) => p.key === key)?.name ?? "Guest";

  const shuffle = () => {
    const keys = people.map((p) => p.key);
    setTeams(makeTeams(keys, teamCount(keys.length)));
    setPicked(null);
  };
  const playAs = (v: GameSettings["playAs"]) => {
    setS((x) => ({ ...x, playAs: v }));
  };
  const moveTo = (team: number) => {
    if (!picked || !teams) return;
    setTeams(teams.map((t, i) => (i === team ? [...t.filter((x) => x !== picked), picked] : t.filter((x) => x !== picked))));
    setPicked(null);
  };
  const go = async () => {
    setBusy(true);
    setError(null);
    // Teams picked but not made yet: make them now, evenly and at random.
    const t = s.playAs === "teams" ? (teams ?? makeTeams(people.map((p) => p.key), teamCount(people.length))) : null;
    const err = await onStart(s, t);
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <aside
      aria-label="Yule Know It"
      data-testid="game-sheet"
      data-tour="game-sheet"
      className={
        "absolute z-50 flex flex-col bg-pine-950/95 text-cream ring-1 ring-white/10 backdrop-blur-xl motion-safe:animate-toast-in " +
        (tour
          ? "inset-x-2 top-[9.7rem] bottom-[calc(var(--yt-coach,0px)+1rem)] rounded-3xl shadow-lift sm:inset-x-auto sm:top-[3.6rem] sm:right-3 sm:bottom-[calc(var(--yt-coach,0px)+1.25rem)] sm:w-[var(--tp-w)]"
          : "inset-x-0 bottom-0 max-h-[70dvh] rounded-t-3xl shadow-[0_-20px_60px_-20px_rgb(0_0_0/0.9)] sm:inset-y-3 sm:right-3 sm:left-auto sm:max-h-none sm:w-[24rem] sm:rounded-3xl")
      }
    >
      <div className="flex items-center gap-2 border-b border-white/10 py-2.5 pr-2 pl-4">
        <h2 className="sr-only">Yule Know It</h2>
        <div className="min-w-0 flex-1" data-testid="game-sheet-logo">
          <GameLogo tone="dark" size={0.4} align="start" />
        </div>
        <button type="button" onClick={onClose} aria-label="Close the game options" className="rounded-xl p-2 text-cream/70 hover:bg-white/10 hover:text-cream">
          <Icon name="x" className="h-4 w-4" />
        </button>
      </div>
      <div className="grid gap-3 overflow-y-auto p-4">
        <p className="text-[15px] leading-snug text-cream/90" data-testid="game-summary">{summaryLine(s, memories)}</p>
        {rematch && <p className="text-sm font-semibold text-gold-300" data-testid="game-sheet-rematch">Rematch! Last time {rematch} won.</p>}
        {inOtherRooms > 0 ? (
          <div className="rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/15" data-testid="game-recall">
            <p className="text-sm">{inOtherRooms === 1 ? "1 person is away with their team." : inOtherRooms + " people are away with their teams."}</p>
            <button type="button" className="btn btn-gold mt-2 w-full" onClick={() => onRecallAndStart(s, s.playAs === "teams" ? (teams ?? makeTeams(people.map((p) => p.key), teamCount(people.length))) : null)} data-testid="game-recall-start">
              Bring everyone back and start
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-gold btn-lg w-full" disabled={busy || (memories && ownCount === 0)} onClick={() => void go()} data-testid="game-start">
            {busy ? "Starting…" : "Start the game for everyone"}
          </button>
        )}
        {memories && ownCount === 0 && <p className="text-sm text-cream/75">Add your Memories questions in Plan the game first.</p>}
        {error && (
          <p role="alert" className="text-sm font-semibold text-gold-300" data-testid="game-start-error">
            {error}
          </p>
        )}
        {!memories && (
          <button
            type="button"
            className="inline-flex items-center gap-1 justify-self-start text-sm font-semibold text-cream underline decoration-gold decoration-2 underline-offset-4"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            data-testid="game-options"
          >
            Change the questions or make teams <span aria-hidden="true">{open ? "▾" : "›"}</span>
          </button>
        )}
        {open && !memories && (
          <div className="grid gap-4" data-testid="game-options-panel">
            <fieldset className="grid gap-1.5">
              <legend className="mb-1 text-xs font-bold tracking-[0.14em] text-gold-300 uppercase">Questions</legend>
              {sets.map((x) => (
                <Choice key={x} on={s.set === x} onClick={() => setS((v) => ({ ...v, set: x }))} testId={"game-set-" + x}>
                  {SET_LABELS[x]}
                </Choice>
              ))}
            </fieldset>
            <fieldset className="grid gap-1.5">
              <legend className="mb-1 text-xs font-bold tracking-[0.14em] text-gold-300 uppercase">How many questions</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {COUNTS.map((n) => (
                  <Choice key={n} on={s.count === n} onClick={() => setS((v) => ({ ...v, count: n }))} testId={"game-count-" + n}>
                    <span className="block text-base">{n}</span>
                    <span className="block text-xs font-normal opacity-80">about {minutesFor(n)} minutes</span>
                  </Choice>
                ))}
              </div>
            </fieldset>
            <fieldset className="grid gap-1.5">
              <legend className="mb-1 text-xs font-bold tracking-[0.14em] text-gold-300 uppercase">How hard</legend>
              {LEVELS.map((l) => (
                <Choice key={l.v} on={s.level === l.v} onClick={() => setS((v) => ({ ...v, level: l.v }))} testId={"game-level-" + l.v}>
                  {l.label}
                </Choice>
              ))}
            </fieldset>
            <fieldset className="grid gap-1.5">
              <legend className="mb-1 text-xs font-bold tracking-[0.14em] text-gold-300 uppercase">Time to answer</legend>
              {CLOCKS.map((c) => (
                <Choice key={String(c.v)} on={s.seconds === c.v} onClick={() => setS((v) => ({ ...v, seconds: c.v }))} testId={"game-clock-" + String(c.v)}>
                  {c.label}
                </Choice>
              ))}
            </fieldset>
            <fieldset className="grid gap-1.5">
              <legend className="mb-1 text-xs font-bold tracking-[0.14em] text-gold-300 uppercase">Play as</legend>
              <div className="grid grid-cols-2 gap-1.5">
                <Choice on={s.playAs === "solo"} onClick={() => playAs("solo")} testId="game-solo">
                  Everyone for themselves
                </Choice>
                <Choice on={s.playAs === "teams"} onClick={() => playAs("teams")} testId="game-teams">
                  Teams
                </Choice>
              </div>
            </fieldset>
            {s.playAs === "teams" && (
              <div className="grid gap-2" data-testid="game-team-picker">
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="btn btn-sm btn-gold" onClick={shuffle} data-testid="game-make-teams">
                    {teams ? "Shuffle the teams again" : "Make teams"}
                  </button>
                  {picked && <span className="text-xs text-cream/80">Now tap the team for {nameOf(picked)}.</span>}
                </div>
                {partyTeams && (
                  <p className="text-xs text-cream/80" data-testid="game-party-teams">
                    These are the party&apos;s teams. A change here changes them for the whole party.
                  </p>
                )}
                {teams && (
                  <div className={"grid gap-2 " + (teams.length > 2 ? "grid-cols-2" : "grid-cols-2")}>
                    {teams.map((t, i) => (
                      <div
                        key={i}
                        className={"rounded-2xl bg-white/[0.05] p-2 ring-1 " + (picked && !t.includes(picked) ? "ring-gold/70" : "ring-white/10")}
                        data-testid={"game-team-" + i}
                      >
                        <button
                          type="button"
                          className="flex w-full items-center gap-1.5 rounded-lg px-1 py-1 text-left text-sm font-bold"
                          onClick={() => moveTo(i)}
                          disabled={!picked || t.includes(picked)}
                          aria-label={picked ? "Move " + nameOf(picked) + " to " + names[i] : names[i]}
                        >
                          <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: TEAM_RINGS[i % TEAM_RINGS.length] }} aria-hidden="true" />
                          {names[i]}
                        </button>
                        <ul className="mt-1 grid gap-1">
                          {t.map((key) => (
                            <li key={key}>
                              <button
                                type="button"
                                onClick={() => setPicked(picked === key ? null : key)}
                                aria-pressed={picked === key}
                                className={"w-full truncate rounded-lg px-2 py-1.5 text-left text-sm " + (picked === key ? "bg-gold text-pine-950" : "hover:bg-white/10")}
                              >
                                {nameOf(key)}
                              </button>
                            </li>
                          ))}
                          {t.length === 0 && <li className="px-2 py-1.5 text-xs text-cream/60">No one yet</li>}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        {showHowHref && (
          <Link href={showHowHref} target="_blank" className="justify-self-start text-sm font-semibold text-cream/85 hover:text-cream" data-testid="game-show-how">
            ▸ Show me how
          </Link>
        )}
      </div>
    </aside>
  );
}
