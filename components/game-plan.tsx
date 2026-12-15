"use client";

import "@/components/live/game/game.css";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { saveGamePlan } from "@/app/cards/[id]/game-actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { QuestionCard } from "@/components/live/game/views";
import { honoreePrompts } from "@/lib/game/honoree";
import { kindGame, setOrder } from "@/lib/game/kinds";
import { GAME_DEMO_HREF, SET_LABELS, type SetKey } from "@/lib/game/sets";
import { gameTheme } from "@/lib/game/themes";
import type { GamePlan, OwnQuestion } from "@/lib/game/types";
import { canSuggest, suggestWrong } from "@/lib/game/wrong-answers";

const LEVELS: { v: NonNullable<GamePlan["level"]>; label: string }[] = [
  { v: "easy", label: "Easy (great with kids)" },
  { v: "mix", label: "Family mix" },
  { v: "tricky", label: "Tricky" },
];
const EMPTY: OwnQuestion = { question: "", answers: ["", "", "", ""], correct: 0 };

/**
 * v6.23 Online Party prep: "Plan the game" for Yule Know It. Pick the default questions, add your own (with a
 * phone preview), and for honoree parties, start from a question about the guest of honor. Celebration of
 * Life turns on the gentle Memories mode here.
 */
export function PlanGameRow({
  cardId,
  category,
  honoreeName,
  plan,
  own,
}: {
  cardId: string;
  category: string;
  honoreeName: string | null;
  plan: GamePlan;
  own: OwnQuestion[];
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const k = kindGame(category);
  const memories = k.mode === "memories";
  const setName = plan.set ? SET_LABELS[plan.set as SetKey] ?? null : SET_LABELS[k.set];
  const summary = memories
    ? plan.memories
      ? own.length + (own.length === 1 ? " Memories question is ready." : " Memories questions are ready.")
      : "The game is off for this party. You can turn on a gentle Memories round with no points and no clock."
    : (setName ? setName + " questions" : "Questions") + (own.length ? " plus " + own.length + " of your own" : "") + ". Start it from the party room with Start a game.";
  return (
    <div className="mt-4 border-t border-line/50 pt-4" data-testid="plan-game-row">
      <p className="text-sm font-semibold">Plan the game</p>
      <p className="mt-0.5 text-xs leading-relaxed text-muted">
        Yule Know It is a quick quiz everyone plays together on video. {summary}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(true)} data-testid="plan-game-open">
          <Icon name="bow" className="h-4 w-4" />
          {own.length || plan.set || plan.memories ? "Change the game plan" : "Plan the game"}
        </button>
        <a href={GAME_DEMO_HREF} target="_blank" rel="noreferrer" className="text-sm font-semibold text-berry hover:underline" data-testid="plan-game-demo">
          ▸ Show me how
        </a>
      </div>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-pine-950/50 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Plan the game">
          <PlanEditor cardId={cardId} category={category} honoreeName={honoreeName} plan={plan} own={own} onDone={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

function PlanEditor({ cardId, category, honoreeName, plan, own, onDone }: { cardId: string; category: string; honoreeName: string | null; plan: GamePlan; own: OwnQuestion[]; onDone: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const k = kindGame(category);
  const memories = k.mode === "memories";
  const [draftPlan, setDraftPlan] = useState<GamePlan>({ order: "mine-first", ...plan });
  const [list, setList] = useState<OwnQuestion[]>(own);
  const [editing, setEditing] = useState<{ i: number | null; q: OwnQuestion } | null>(null);
  const [preview, setPreview] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const prompts = k.honoree ? honoreePrompts(category, honoreeName) : [];
  const sets = setOrder(category).filter((x) => x !== "memories");
  const theme = gameTheme(category);

  const save = (nextList: OwnQuestion[], nextPlan: GamePlan, close: boolean) =>
    start(async () => {
      const r = await saveGamePlan(cardId, nextPlan, nextList);
      if (r.ok) {
        toast(r.message ?? "Saved", "success");
        router.refresh();
        if (close) onDone();
      } else toast(r.error ?? "Something went wrong.", "error");
    });

  const checkDraft = (q: OwnQuestion): string | null => {
    if (!q.question.trim()) return "Type the question.";
    if (q.answers.some((a) => !a.trim())) return "Fill in all four answers.";
    if (new Set(q.answers.map((a) => a.trim().toLowerCase())).size !== 4) return "Each answer needs to be different.";
    return null;
  };
  const keepDraft = () => {
    if (!editing) return;
    const err = checkDraft(editing.q);
    setProblem(err);
    if (err) return;
    const next = editing.i === null ? [...list, editing.q] : list.map((x, i) => (i === editing.i ? editing.q : x));
    setList(next);
    setEditing(null);
    setPreview(false);
  };
  const right = editing ? editing.q.answers[editing.q.correct] ?? "" : "";

  return (
    <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-cream shadow-lift sm:rounded-3xl">
      <div className="flex items-center gap-2 border-b border-line/60 py-2 pr-2 pl-5">
        <h2 className="flex-1 font-display text-lg font-semibold">Plan the game</h2>
        <button type="button" onClick={onDone} aria-label="Close" className="rounded-xl p-2 text-muted hover:bg-parchment hover:text-pine">
          <Icon name="x" className="h-5 w-5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5">
        {memories ? (
          <section>
            <h3 className="text-sm font-semibold">Memories round</h3>
            <p className="mt-1 text-sm text-muted">
              No points, no clock and no winner. You write gentle questions that begin with &ldquo;Do you remember…&rdquo;, guests tap what they think, and the answer shows with your short story under it.
            </p>
            <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="h-5 w-5 accent-pine" checked={draftPlan.memories === true} onChange={(e) => setDraftPlan((p) => ({ ...p, memories: e.target.checked }))} data-testid="plan-memories" />
              Offer a Memories round in the party room
            </label>
          </section>
        ) : (
          <section>
            <h3 className="text-sm font-semibold">1. Pick the questions</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {sets.map((x) => {
                const on = (draftPlan.set ?? k.set) === x;
                return (
                  <button key={x} type="button" aria-pressed={on} onClick={() => setDraftPlan((p) => ({ ...p, set: x }))} className={"rounded-full px-3 py-1.5 text-sm font-semibold ring-1 " + (on ? "bg-pine text-cream ring-pine" : "bg-white ring-line/70 hover:ring-pine/40")} data-testid={"plan-set-" + x}>
                    {SET_LABELS[x]}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-sm font-semibold">How hard</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {LEVELS.map((l) => {
                const on = (draftPlan.level ?? "mix") === l.v;
                return (
                  <button key={l.v} type="button" aria-pressed={on} onClick={() => setDraftPlan((p) => ({ ...p, level: l.v }))} className={"rounded-full px-3 py-1.5 text-sm font-semibold ring-1 " + (on ? "bg-pine text-cream ring-pine" : "bg-white ring-line/70 hover:ring-pine/40")}>
                    {l.label}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <section>
          <h3 className="text-sm font-semibold">{memories ? "Your Memories questions" : "2. Add your own questions"}</h3>
          <p className="mt-1 text-sm text-muted">
            {memories ? "Up to 30. Each has four answers and an optional short story." : "Up to 30. You sit out your own questions automatically, since you already know the answers."}
          </p>
          {list.length > 0 && (
            <ol className="mt-2 grid gap-1.5" data-testid="plan-own-list">
              {list.map((q, i) => (
                <li key={i} className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2 ring-1 ring-line/60">
                  <span className="min-w-0 flex-1 truncate text-sm">{q.question}</span>
                  <button type="button" className="text-xs font-semibold text-berry hover:underline" onClick={() => { setEditing({ i, q: { ...q, answers: [...q.answers] } }); setProblem(null); }}>
                    Edit
                  </button>
                  <button type="button" className="text-xs font-semibold text-muted hover:underline" onClick={() => setList(list.filter((_, j) => j !== i))} aria-label={"Remove " + q.question}>
                    Remove
                  </button>
                </li>
              ))}
            </ol>
          )}
          {!editing && list.length < 30 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => { setEditing({ i: null, q: { ...EMPTY, answers: ["", "", "", ""] } }); setProblem(null); }} data-testid="plan-add">
                <Icon name="plus" className="h-4 w-4" /> Add a question
              </button>
              {prompts.map((p) => (
                <button key={p} type="button" className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold ring-1 ring-line/70 hover:ring-pine/40" onClick={() => { setEditing({ i: null, q: { ...EMPTY, answers: ["", "", "", ""], question: p } }); setProblem(null); }} data-testid="plan-prompt">
                  {p}
                </button>
              ))}
            </div>
          )}
          {editing && (
            <div className="mt-3 space-y-3 rounded-2xl bg-white p-4 ring-1 ring-line/60" data-testid="plan-editor">
              <label className="block text-sm font-semibold">
                Question
                <textarea
                  value={editing.q.question}
                  maxLength={140}
                  rows={2}
                  onChange={(e) => setEditing({ ...editing, q: { ...editing.q, question: e.target.value } })}
                  className="mt-1 w-full rounded-xl border border-line/70 px-3 py-2 text-base font-normal"
                  data-testid="plan-question"
                />
                <span className="block text-right text-xs font-normal text-muted">{editing.q.question.length} of 140</span>
              </label>
              <fieldset>
                <legend className="text-sm font-semibold">Answers (tap the circle next to the right one)</legend>
                <div className="mt-1 grid gap-1.5">
                  {editing.q.answers.map((a, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="plan-right"
                        className="h-5 w-5 accent-pine"
                        checked={editing.q.correct === i}
                        onChange={() => setEditing({ ...editing, q: { ...editing.q, correct: i } })}
                        aria-label={"Answer " + (i + 1) + " is the right one"}
                      />
                      <input
                        value={a}
                        maxLength={40}
                        onChange={(e) => setEditing({ ...editing, q: { ...editing.q, answers: editing.q.answers.map((x, j) => (j === i ? e.target.value : x)) } })}
                        placeholder={editing.q.correct === i ? "The right answer" : "Another answer"}
                        className="min-w-0 flex-1 rounded-xl border border-line/70 px-3 py-2 text-base"
                        data-testid={"plan-answer-" + (i + 1)}
                      />
                    </div>
                  ))}
                </div>
                {canSuggest(right) && (
                  <button
                    type="button"
                    className="mt-2 text-sm font-semibold text-berry hover:underline"
                    onClick={() => {
                      const w = suggestWrong(right.trim());
                      if (!w) return;
                      let n = 0;
                      setEditing({ ...editing, q: { ...editing.q, answers: editing.q.answers.map((x, j) => (j === editing.q.correct ? x : w[n++])) } });
                    }}
                    data-testid="plan-suggest"
                  >
                    Suggest three wrong answers
                  </button>
                )}
              </fieldset>
              <label className="block text-sm font-semibold">
                {memories ? "The story behind it (optional)" : "Fun fact (optional)"}
                <input
                  value={editing.q.fact ?? ""}
                  maxLength={200}
                  onChange={(e) => setEditing({ ...editing, q: { ...editing.q, fact: e.target.value } })}
                  className="mt-1 w-full rounded-xl border border-line/70 px-3 py-2 text-base font-normal"
                />
              </label>
              {problem && <p role="alert" className="text-sm font-semibold text-berry">{problem}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-pine btn-sm" onClick={keepDraft} data-testid="plan-keep">
                  {editing.i === null ? "Add this question" : "Keep these changes"}
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setPreview((v) => !v)} aria-expanded={preview} data-testid="plan-preview">
                  {preview ? "Hide the preview" : "Preview"}
                </button>
                <button type="button" className="btn btn-sm text-muted" onClick={() => { setEditing(null); setPreview(false); }}>
                  Cancel
                </button>
              </div>
              {preview && (
                <div className="mx-auto w-full max-w-[390px]" data-testid="plan-preview-card" style={{ "--g-accent": theme.accent, "--g-panel": theme.panel, "--g-panel-text": theme.panelText, "--g-panel-label": theme.panelLabel } as React.CSSProperties}>
                  <p className="mb-1 text-center text-xs text-muted">How it looks on a phone</p>
                  <QuestionCard
                    theme={theme}
                    q={{ idx: 0, count: 10, prompt: editing.q.question || "Your question", choices: editing.q.answers.map((x, i) => x || "Answer " + (i + 1)), double: false, mine: false }}
                    phase="question"
                    myChoice={null}
                    reveal={null}
                    endsAt={null}
                    total={memories ? null : 20}
                    paused={false}
                    pausedLeft={null}
                    answered={0}
                    of={0}
                    big={true}
                    onBig={() => {}}
                    onRead={() => {}}
                    onPick={() => {}}
                    watching={false}
                    phoneNotice={false}
                    result={null}
                    memories={memories}
                  />
                </div>
              )}
            </div>
          )}
          {!memories && list.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(["mine-first", "mix"] as const).map((o) => {
                const on = (draftPlan.order ?? "mine-first") === o;
                return (
                  <button key={o} type="button" aria-pressed={on} onClick={() => setDraftPlan((p) => ({ ...p, order: o }))} className={"rounded-full px-3 py-1.5 text-sm font-semibold ring-1 " + (on ? "bg-pine text-cream ring-pine" : "bg-white ring-line/70 hover:ring-pine/40")} data-testid={"plan-order-" + o}>
                    {o === "mine-first" ? "Play mine first" : "Mix mine in"}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
      <div className="flex gap-2 border-t border-line/60 p-4">
        <button type="button" className="btn btn-pine flex-1" disabled={pending || editing !== null} onClick={() => save(list, draftPlan, true)} data-testid="plan-save">
          {pending ? "Saving…" : "Save the game plan"}
        </button>
      </div>
    </div>
  );
}
