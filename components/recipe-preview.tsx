"use client";

import { amountParts, findTimers } from "@/lib/recipe-import";

function Amounts({ text, dark }: { text: string; dark: boolean }) {
  return (
    <>
      {amountParts(text).map((p, i) =>
        p.amount ? (
          <mark key={i} className={"rounded px-1 font-semibold " + (dark ? "bg-gold/25 text-gold-200" : "bg-gold/30 text-pine-950")}>
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

/**
 * v6.12: how the recipe will look when everyone cooks together: one action per step,
 * amounts highlighted, timers found ("Bake 10 minutes" → a 10 min timer).
 */
export function RecipePreview({ ingredients, steps, tone = "dark" }: { ingredients: string; steps: string; tone?: "dark" | "light" }) {
  const dark = tone === "dark";
  const ing = ingredients.split("\n").map((l) => l.trim()).filter(Boolean);
  const st = steps.split("\n").map((l) => l.trim()).filter(Boolean);
  if (ing.length === 0 && st.length === 0) return null;
  const timers = st.reduce((n, s) => n + findTimers(s).length, 0);
  return (
    <section className={"rounded-2xl p-3 text-sm ring-1 " + (dark ? "bg-white/5 ring-white/10" : "bg-white ring-line/60")} data-testid="recipe-preview" data-tour="recipe-preview">
      <p className={"text-xs font-semibold " + (dark ? "text-cream/70" : "text-muted")}>
        Preview: {st.length} {st.length === 1 ? "step" : "steps"}, one thing to do in each
        {timers > 0 ? `, ${timers} ${timers === 1 ? "timer" : "timers"} found` : ""}. Edit anything above before you share it.
      </p>
      {ing.length > 0 && (
        <ul className="mt-2 grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
          {ing.slice(0, 12).map((l, i) => (
            <li key={i}>
              <Amounts text={l} dark={dark} />
            </li>
          ))}
          {ing.length > 12 && <li className={dark ? "text-cream/60" : "text-muted"}>and {ing.length - 12} more</li>}
        </ul>
      )}
      {st.length > 0 && (
        <ol className="mt-2 space-y-1.5">
          {st.slice(0, 8).map((s, i) => (
            <li key={i} className="flex gap-2">
              <span className={"mt-0.5 h-5 w-5 shrink-0 rounded-full text-center text-xs leading-5 font-bold " + (dark ? "bg-white/15" : "bg-parchment")}>{i + 1}</span>
              <span className="min-w-0">
                <Amounts text={s} dark={dark} />
                {findTimers(s).map((t, j) => (
                  <span key={j} className={"ml-1.5 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold " + (dark ? "bg-berry/40 text-cream" : "bg-berry/10 text-berry")}>
                    ⏱ {t.label} timer
                  </span>
                ))}
              </span>
            </li>
          ))}
          {st.length > 8 && <li className={dark ? "text-cream/60" : "text-muted"}>and {st.length - 8} more steps</li>}
        </ol>
      )}
    </section>
  );
}
