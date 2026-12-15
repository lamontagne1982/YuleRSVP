"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { fmt, ordinal } from "@/lib/game/scoring";
import { PICTURE_NAMES, type GameTheme } from "@/lib/game/themes";
import { teamTotalsLine } from "@/lib/game/teams";
import { Bow, GamePicture } from "./pictures";
import { GameTimer } from "./timer";

export type CardQuestion = { idx: number; count: number; prompt: string; choices: string[]; double: boolean; mine: boolean };

/** The question card: "Question 4 of 10", the clock, the question and four answer tiles. Also the reveal. */
export function QuestionCard({
  theme,
  q,
  phase,
  myChoice,
  reveal,
  endsAt,
  total,
  paused,
  pausedLeft,
  answered,
  of,
  big,
  onBig,
  onRead,
  onPick,
  watching,
  phoneNotice,
  result,
  memories,
  onSecond,
}: {
  theme: GameTheme;
  q: CardQuestion;
  phase: "question" | "reveal";
  myChoice: number | null;
  reveal?: { correct: number; counts: number[]; funFact: string | null } | null;
  endsAt: number | null;
  total: number | null;
  paused?: boolean;
  pausedLeft?: number | null;
  answered: number;
  of: number;
  big: boolean;
  onBig: () => void;
  onRead: () => void;
  onPick?: (i: number) => void;
  watching: boolean;
  phoneNotice: boolean;
  result?: string | null;
  memories?: boolean;
  onSecond?: (left: number) => void;
}) {
  const revealed = phase === "reveal" && reveal;
  const canPick = phase === "question" && !q.mine && !watching && !paused && Boolean(onPick);
  return (
    <section className={"game-card " + (big ? "game-big" : "")} data-testid="game-card" data-phase={phase} aria-label={"Question " + (q.idx + 1) + " of " + q.count}>
      <div className="flex items-center gap-2">
        <p className="game-eyebrow" data-testid="game-progress">
          Question {q.idx + 1} of {q.count}
        </p>
        {q.double && <span className="rounded-full bg-berry px-2.5 py-0.5 text-[11px] font-bold text-cream">Counts double</span>}
        <span className="flex-1" />
        <button type="button" className={"game-icon-btn " + (big ? "is-on" : "")} onClick={onBig} aria-pressed={big} aria-label="Bigger text" title="Bigger text" data-testid="game-bigger">
          <span aria-hidden="true" className="font-display text-[15px] font-bold leading-none">
            A<span className="text-[19px]">a</span>
          </span>
        </button>
        <button type="button" className="game-icon-btn" onClick={onRead} aria-label="Read it to me" title="Read it to me" data-testid="game-read">
          <Icon name="volume" className="h-4.5 w-4.5" />
        </button>
      </div>
      {phase === "reveal" ? null : total !== null && !memories ? (
        <GameTimer endsAt={endsAt} total={total} look={theme.timer} accent={theme.accent} paused={paused} pausedLeft={pausedLeft} onSecond={onSecond} />
      ) : (
        <p className="game-norush">{memories ? "Take your time." : "No rush. The host shows the answer."}</p>
      )}
      <h2 className="game-question" data-testid="game-question">
        {q.prompt}
      </h2>
      {phoneNotice && phase === "question" && (
        <p className="game-phone-note" data-testid="game-phone-note">
          <Icon name="phone" className="h-4 w-4 shrink-0" /> Someone&apos;s on the phone. Read the question and answers aloud.
        </p>
      )}
      <ol className="game-answers" data-testid="game-answers">
        {q.choices.map((c, i) => {
          const picked = myChoice === i;
          const right = revealed ? reveal.correct === i : false;
          const dim = revealed && !right;
          const pic = theme.pictures[i % 4];
          return (
            <li key={i}>
              <button
                type="button"
                className={"game-tile" + (picked ? " is-picked" : "") + (right ? " is-right" : "") + (dim ? " is-dim" : "")}
                disabled={!canPick}
                aria-pressed={picked}
                aria-label={(i + 1) + ", " + PICTURE_NAMES[pic] + ": " + c + (picked ? ", your answer" : "") + (right ? ", the right answer" : "")}
                onClick={() => onPick?.(i)}
                data-testid={"game-tile-" + i}
              >
                <span className="game-tile-num" aria-hidden="true">{i + 1}</span>
                <GamePicture name={pic} className="game-tile-pic" />
                <span className="game-tile-text">{c}</span>
                {picked && !revealed && <span className="game-tile-mark" aria-hidden="true"><Icon name="check" className="h-4 w-4" strokeWidth={2.6} /></span>}
                {right && <span className="game-sparkle" aria-hidden="true" />}
                {revealed && (
                  <span className="game-tile-count">
                    {reveal.counts[i] ?? 0} picked this.
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      <div className="game-status" aria-live="polite">
        {phase === "question" ? (
          q.mine ? (
            <p data-testid="game-mine">You wrote this one, so you sit it out.</p>
          ) : watching ? (
            <p>You&apos;re watching this time.</p>
          ) : myChoice !== null ? (
            <p data-testid="game-locked">Locked in. You can change it until the ribbon runs out.</p>
          ) : (
            <p>Tap your answer.</p>
          )
        ) : result ? (
          <p className="game-result" data-testid="game-result">{result}</p>
        ) : null}
        {phase === "question" && of > 0 && <p className="game-count" data-testid="game-answered">{answered} of {of} have answered.</p>}
      </div>
      {revealed && reveal.funFact && (
        <p className="game-fact" data-testid="game-fact">
          <span className="font-semibold">{memories ? "" : "Did you know? "}</span>
          {reveal.funFact}
        </p>
      )}
    </section>
  );
}

/** "Yule Know It is starting." then the bow countdown 3, 2, 1. */
export function IntroCard({ label, count, countdown, rematch, onWatch, watching, logo }: { label: string; count: number; countdown: number | null; rematch: string | null; onWatch?: () => void; watching: boolean; logo?: React.ReactNode }) {
  if (countdown !== null) {
    return (
      <section className="game-card game-countdown" data-testid="game-countdown" aria-live="assertive">
        <Bow className="game-label h-24 w-24" />
        <p key={countdown} className="game-countdown-num">{countdown}</p>
      </section>
    );
  }
  return (
    <section className="game-card text-center" data-testid="game-intro" aria-live="polite">
      {logo ? <div className="flex justify-center" data-testid="game-intro-logo">{logo}</div> : <Bow className="game-label mx-auto h-12 w-12" />}
      <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">The game is starting.</h2>
      <p className="mt-2 text-lg opacity-85">
        {count} {label} {count === 1 ? "question" : "questions"}. Answer on this screen when the ribbon starts.
      </p>
      {rematch && <p className="game-label mt-3 text-sm font-semibold" data-testid="game-rematch">Rematch! Last time {rematch} won.</p>}
      {onWatch && !watching && (
        <button type="button" className="mt-4 text-sm font-semibold underline decoration-gold decoration-2 underline-offset-4" onClick={onWatch} data-testid="game-watch">
          Just watch this time
        </button>
      )}
      {watching && <p className="mt-4 text-sm opacity-75">You&apos;re watching this time.</p>}
    </section>
  );
}

export type StandRow = { key: string; name: string; score: number; last: number; joinedAt: number | null; me: boolean; team: string | null };

/** Between questions: everyone lined up by score. */
export function StandingsCard({ idx, count, rows, lead, teams, lastNext, phone, onAll }: { idx: number; count: number; rows: StandRow[]; lead: string | null; teams: { name: string; score: number }[] | null; lastNext: boolean; phone: boolean; onAll?: () => void }) {
  const [all, setAll] = useState(false);
  const shown = phone && !all ? rows.slice(0, 3) : rows.slice(0, 8);
  const meRow = rows.find((r) => r.me);
  const places = rows.map((r) => 1 + rows.filter((x) => x.score > r.score).length);
  return (
    <section className="game-card" data-testid="game-standings">
      <p className="game-eyebrow">After question {idx + 1} of {count}</p>
      {lastNext && <p className="game-last" data-testid="game-last">Last question. It counts double.</p>}
      {teams && <p className="mt-2 font-display text-xl font-semibold" data-testid="game-team-totals">{teamTotalsLine(teams)}</p>}
      {lead && <p className="mt-1 text-base opacity-90" data-testid="game-lead">{lead}</p>}
      <ol className="mt-3 grid gap-1.5">
        {shown.map((r) => {
          const i = rows.indexOf(r);
          return (
            <li key={r.key} className={"game-row" + (r.me ? " is-me" : "")}>
              <span className="game-row-place">{places[i]}</span>
              <span className="min-w-0 flex-1 truncate font-semibold">
                {r.name}
                {r.me ? " (you)" : ""}
                {r.team && <span className="font-normal opacity-70"> · {r.team}</span>}
                {r.joinedAt !== null && r.joinedAt > 0 && <span className="font-normal opacity-70"> · Joined at question {r.joinedAt + 1}</span>}
              </span>
              {r.last > 0 && <span className="game-row-plus">+{fmt(r.last)}</span>}
              <span className="game-row-score">{fmt(r.score)}</span>
            </li>
          );
        })}
      </ol>
      {phone && rows.length > 3 && (
        <button type="button" className="mt-2 text-sm font-semibold underline decoration-gold decoration-2 underline-offset-4" onClick={() => (onAll ? onAll() : setAll((v) => !v))} data-testid="game-see-all">
          {all ? "Show the top three" : "See everyone's score"}
        </button>
      )}
      {meRow && !shown.includes(meRow) && (
        <p className="mt-2 text-sm opacity-85">You&apos;re {ordinal(places[rows.indexOf(meRow)])} with {fmt(meRow.score)}.</p>
      )}
    </section>
  );
}

/** "And the winner is…", the podium line and each player's place. Memories: a quiet thank-you. */
export function FinaleCard({
  memories,
  winner,
  winnerTile,
  podium,
  mine,
  host,
  onBack,
  onAgain,
  backIn,
  revealWinner,
  logo,
}: {
  memories: boolean;
  winner: string | null;
  winnerTile: React.ReactNode | null;
  podium: string | null;
  mine: string | null;
  host: boolean;
  onBack: () => void;
  onAgain?: () => void;
  backIn: number | null;
  revealWinner: boolean;
  /** v6.23: the Yule Know It logo above the heading. */
  logo?: React.ReactNode;
}) {
  if (memories) {
    return (
      <section className="game-card text-center" data-testid="game-finale" data-memories="1">
        <h2 className="font-display text-3xl font-semibold">Thank you for remembering together</h2>
        <p className="mt-2 opacity-80">Every answer was a story worth sharing.</p>
        <div className="mt-5 flex justify-center">
          {host ? (
            <button type="button" className="btn btn-gold" onClick={onBack} data-testid="game-back">Back to the party</button>
          ) : (
            <p className="text-sm opacity-75">Waiting for the host…</p>
          )}
        </div>
      </section>
    );
  }
  return (
    <section className="game-card game-finale text-center" data-testid="game-finale">
      {logo ? <div className="mb-2 flex justify-center" data-testid="game-finale-logo">{logo}</div> : <p className="game-eyebrow justify-center">Yule Know It</p>}
      <h2 className="font-display text-3xl font-semibold sm:text-4xl">{revealWinner && !winner ? "Thanks for playing." : "And the winner is…"}</h2>
      {revealWinner && !winner && <p className="mt-2 opacity-85" data-testid="game-no-winner">Nobody scored this time. Play another round to try again.</p>}
      {revealWinner && winner && (
        <>
          {winnerTile && <div className="game-winner-tile" data-testid="game-winner-tile">{winnerTile}</div>}
          <p className="game-winner-name" data-testid="game-winner">{winner}</p>
          {podium && <p className="mt-1 text-base opacity-90" data-testid="game-podium">{podium}</p>}
          {mine && <p className="game-label mt-1 font-semibold" data-testid="game-my-place">{mine}</p>}
        </>
      )}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {host ? (
          <>
            <button type="button" className="btn btn-gold" onClick={onBack} data-testid="game-back">Back to the party</button>
            {onAgain && (
              <button type="button" className="btn btn-outline-light" onClick={onAgain} data-testid="game-again">
                Play another round (new questions)
              </button>
            )}
          </>
        ) : (
          <p className="text-sm opacity-80" data-testid="game-waiting">
            Waiting for the host…{backIn !== null ? " Back to the party in " + backIn + " seconds." : ""}
          </p>
        )}
      </div>
    </section>
  );
}

/** Phones with Chat open: a slim bar keeps the question one tap away. */
export function GameSlimBar({ idx, left, onBack }: { idx: number; left: number | null; onBack: () => void }) {
  return (
    <div className="game-slim" data-testid="game-slim">
      <Bow className="h-4 w-4 shrink-0 text-gold" />
      <span className="min-w-0 flex-1 truncate">
        Question {idx + 1}
        {left !== null ? " · " + left + (left === 1 ? " second left" : " seconds left") : ""}
      </span>
      <button type="button" className="shrink-0 rounded-full bg-gold px-3 py-1 text-xs font-bold text-pine-950" onClick={onBack} data-testid="game-slim-back">
        Back to the question
      </button>
    </div>
  );
}

export function PausedNote({ host, onResume }: { host: boolean; onResume: () => void }) {
  return (
    <div className="game-paused" role="status" data-testid="game-paused">
      <p className="font-display text-xl font-semibold">Paused by the host.</p>
      {host && (
        <button type="button" className="btn btn-gold btn-sm mt-2" onClick={onResume} data-testid="game-resume">
          Keep playing
        </button>
      )}
    </div>
  );
}

/** Confetti in the party's colors (never for Celebration of Life). */
export function GameConfetti({ colors }: { colors: string[] }) {
  return (
    <div className="game-confetti" aria-hidden="true">
      {Array.from({ length: 48 }, (_, i) => (
        <span key={i} style={{ "--i": i, "--x": ((i * 37) % 100) + "%", "--d": (i % 7) * 0.18 + "s", background: colors[i % colors.length] } as React.CSSProperties} />
      ))}
    </div>
  );
}
