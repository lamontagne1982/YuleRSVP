"use client";

import { useEffect, useState } from "react";
import type { GameSnapshot } from "@/lib/game/types";

export type PhoneGuest = { key: string; name: string };

/**
 * v6.23: the host's slim game bar, top right where Start a moment usually sits. On phones it folds into one
 * Game controls button. Nothing here can show the right answer early: Show the answer now asks the server to reveal.
 */
export function GameHostBar({
  game,
  phone,
  phoneGuests,
  onAct,
  onAnswerFor,
}: {
  game: GameSnapshot;
  phone: boolean;
  phoneGuests: PhoneGuest[];
  onAct: (a: "pause" | "resume" | "skip" | "reveal" | "end") => void;
  onAnswerFor: (key: string, choice: number) => void;
}) {
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [forGuest, setForGuest] = useState<string | null>(null);
  const paused = game.status === "paused";
  const asking = game.phase === "question";
  const canReveal = asking && (game.answerSeconds === null || game.mode === "memories");
  const canAnswerFor = asking && !paused && phoneGuests.length > 0;
  useEffect(() => {
    if (!asking) {
      const t = window.setTimeout(() => setForGuest(null), 0);
      return () => window.clearTimeout(t);
    }
  }, [asking, game.idx]);
  if (game.status === "finished") return null;
  const btn = "btn btn-sm shadow-lift whitespace-nowrap";
  const items = (
    <>
      <button type="button" className={btn + " btn-gold"} onClick={() => { setMenu(false); onAct(paused ? "resume" : "pause"); }} data-testid={paused ? "game-resume" : "game-pause"}>
        {paused ? "Keep playing" : "Pause the game"}
      </button>
      {asking && !paused && (
        <button type="button" className={btn + " btn-pine ring-1 ring-white/20"} onClick={() => { setMenu(false); onAct("skip"); }} data-testid="game-skip">
          Skip this question
        </button>
      )}
      {canReveal && !paused && (
        <button type="button" className={btn + " btn-pine ring-1 ring-white/20"} onClick={() => { setMenu(false); onAct("reveal"); }} data-testid="game-reveal-now">
          Show the answer now
        </button>
      )}
      {canAnswerFor && (
        <button type="button" className={btn + " btn-pine ring-1 ring-white/20"} onClick={() => { setMenu(false); setForGuest(phoneGuests[0].key); }} data-testid="game-answer-for">
          Answer for a phone guest
        </button>
      )}
      <button type="button" className={btn + " btn-pine ring-1 ring-white/20"} onClick={() => { setMenu(false); setConfirm(true); }} data-testid="game-end">
        End the game
      </button>
    </>
  );
  return (
    <div className="relative flex flex-col items-end" data-testid="game-host-bar">
      {phone ? (
        <>
          <button type="button" className={btn + " btn-gold"} aria-expanded={menu} onClick={() => setMenu((m) => !m)} data-testid="game-controls">
            {paused ? "Paused · Game controls" : "Game controls"}
          </button>
          {menu && <div className="absolute top-full right-0 z-50 mt-1.5 flex w-56 flex-col items-stretch gap-1.5 rounded-2xl bg-pine-950/90 p-2 ring-1 ring-white/10 backdrop-blur-xl [&>button]:justify-center">{items}</div>}
        </>
      ) : (
        <div className="flex flex-wrap justify-end gap-1.5">{items}</div>
      )}
      {forGuest && canAnswerFor && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-64 rounded-2xl bg-cream p-3 text-pine shadow-lift ring-1 ring-gold/40" data-testid="game-answer-for-panel">
          <p className="text-sm font-semibold">Which phone guest answered?</p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {phoneGuests.map((g) => (
              <button key={g.key} type="button" onClick={() => setForGuest(g.key)} aria-pressed={forGuest === g.key} className={"rounded-full px-2.5 py-1 text-xs font-semibold " + (forGuest === g.key ? "bg-pine text-cream" : "bg-parchment")}>
                {g.name}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm font-semibold">Which answer did they say?</p>
          <div className="mt-1.5 grid grid-cols-4 gap-1.5">
            {[0, 1, 2, 3].map((i) => (
              <button key={i} type="button" className="rounded-xl bg-pine py-2 text-base font-bold text-cream" onClick={() => { onAnswerFor(forGuest, i); setForGuest(null); }} data-testid={"game-answer-for-" + (i + 1)} aria-label={"Answer " + (i + 1)}>
                {i + 1}
              </button>
            ))}
          </div>
          <button type="button" className="mt-2 text-xs font-semibold underline" onClick={() => setForGuest(null)}>
            Close without answering
          </button>
        </div>
      )}
      {confirm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="game-end-title" data-testid="game-end-confirm">
          <div className="w-full max-w-sm rounded-3xl bg-cream p-5 text-pine shadow-lift">
            <p id="game-end-title" className="font-display text-lg font-semibold">End the game for everyone? You&apos;ll see the scores so far.</p>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-outline" onClick={() => setConfirm(false)} data-testid="game-end-cancel">
                Keep playing
              </button>
              <button type="button" className="btn btn-primary" onClick={() => { setConfirm(false); onAct("end"); }} data-testid="game-end-yes">
                End the game
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
