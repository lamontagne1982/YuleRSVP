"use client";

import { Icon } from "@/components/icons";

/** One step in "Type it in myself": the words, and an optional timer in minutes. */
export type EditStep = { id: string; text: string; minutes: string };

export const newStep = (text = "", minutes = ""): EditStep => ({ id: Math.random().toString(36).slice(2), text, minutes });

/** Steps as the room reads them: one per line; a timer is written into the line so Cook together finds it. */
export function stepsToText(steps: EditStep[]): string {
  return steps
    .map((s) => {
      const t = s.text.trim().replace(/\s*\n+\s*/g, " ");
      const m = Number(s.minutes);
      if (!t) return "";
      return Number.isFinite(m) && m > 0 && m <= 600 ? t.replace(/[.\s]*$/, "") + ". Timer: " + Math.round(m) + " minutes." : t;
    })
    .filter(Boolean)
    .join("\n");
}

/**
 * v6.13 "Type it in myself": a friendly step list. Add, reorder and delete steps; each can
 * get an optional timer. Big tap targets, plain labels.
 */
export function StepEditor({ steps, onChange, dark = true }: { steps: EditStep[]; onChange: (s: EditStep[]) => void; dark?: boolean }) {
  const set = (i: number, patch: Partial<EditStep>) => onChange(steps.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= steps.length) return;
    const next = steps.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const field = dark
    ? "w-full rounded-xl bg-white/[0.07] px-3 py-2 text-sm text-cream placeholder:text-cream/40 ring-1 ring-white/10 focus:ring-2 focus:ring-gold/60 focus:outline-none"
    : "w-full rounded-xl bg-white px-3 py-2 text-sm text-pine placeholder:text-muted ring-1 ring-line focus:ring-2 focus:ring-gold/60 focus:outline-none";
  const small = dark ? "rounded-lg px-2 py-1 text-sm hover:bg-white/10 disabled:opacity-30" : "rounded-lg px-2 py-1 text-sm hover:bg-parchment disabled:opacity-30";
  return (
    <div className="space-y-2" data-testid="step-editor">
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={s.id} className={"rounded-2xl p-2.5 ring-1 " + (dark ? "bg-white/[0.05] ring-white/10" : "bg-parchment/60 ring-line/60")} data-testid="edit-step">
            <div className="flex items-center gap-1">
              <span className="flex-1 text-xs font-semibold opacity-70">Step {i + 1}</span>
              <button type="button" className={small} disabled={i === 0} onClick={() => move(i, -1)} aria-label={"Move step " + (i + 1) + " up"}>↑</button>
              <button type="button" className={small} disabled={i === steps.length - 1} onClick={() => move(i, 1)} aria-label={"Move step " + (i + 1) + " down"}>↓</button>
              <button type="button" className={small} onClick={() => onChange(steps.filter((_, k) => k !== i))} aria-label={"Delete step " + (i + 1)}>
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            </div>
            <textarea className={field + " mt-1 min-h-14"} value={s.text} onChange={(e) => set(i, { text: e.target.value })} placeholder={i === 0 ? "Whisk the flour, ginger and cinnamon." : "What happens next?"} aria-label={"Step " + (i + 1)} />
            <label className="mt-1.5 flex items-center gap-2 text-xs opacity-80">
              <Icon name="clock" className="h-3.5 w-3.5" /> Timer (optional)
              <input className={field + " w-20 py-1"} inputMode="numeric" value={s.minutes} onChange={(e) => set(i, { minutes: e.target.value.replace(/[^0-9]/g, "").slice(0, 3) })} placeholder="min" aria-label={"Timer for step " + (i + 1) + ", in minutes"} />
              minutes
            </label>
          </li>
        ))}
      </ol>
      <button type="button" className={"btn btn-sm w-full " + (dark ? "btn-outline-light" : "btn-outline")} onClick={() => onChange([...steps, newStep()])} data-testid="add-step">
        <Icon name="plus" className="h-3.5 w-3.5" /> Add a step
      </button>
    </div>
  );
}
