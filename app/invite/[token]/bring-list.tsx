"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { bringAdd, bringRemove } from "./bring-actions";

type Item = { id: string; label: string; mine: boolean; name: string | null; by_host?: boolean };

/** "pie", "pie and salad", "pie, salad and ice" */
function inList(xs: string[]): string {
  return xs.length <= 1 ? (xs[0] ?? "") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1];
}

/** v6.21: "Who's bringing what" on a guest's invitation (only when the host turned it on). */
export function BringList({ token, initial }: { token: string; initial: Item[] }) {
  const [items, setItems] = useState(initial);
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const mine = items.filter((i) => i.mine).length;
  const asked = items.filter((i) => i.mine && i.by_host);
  return (
    <section id="bringing" className="mt-6 rounded-2xl bg-white p-4 ring-1 ring-line/60 sm:p-5" data-testid="bring-guest" aria-labelledby="bringing-title">
      <h2 id="bringing-title" className="flex items-center gap-2 font-display text-lg font-semibold text-pine">
        <Icon name="cake" className="h-5 w-5 text-berry" />
        Who&apos;s bringing what
      </h2>
      {asked.length > 0 && (
        <p className="mt-2 rounded-xl bg-gold/15 px-3 py-2.5 text-[15px] text-pine ring-1 ring-gold/40" data-testid="bring-asked">
          Your host asked you to bring <strong>{inList(asked.map((i) => i.label))}</strong>. Thank you!
        </p>
      )}
      <p className="mt-1 text-sm text-muted">Bringing a dish or something for the party? Add it here so nobody brings the same thing twice.</p>
      {items.length > 0 && (
        <ul className="mt-3 divide-y divide-line/40 rounded-xl ring-1 ring-line/50">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 break-words font-medium text-pine">{i.label}</span>
              <span className="shrink-0 text-xs text-muted">{i.name ?? "Still needed"}</span>
              {i.mine && (
                <button
                  type="button"
                  disabled={pending}
                  className="text-xs font-semibold text-berry hover:underline"
                  onClick={() =>
                    start(async () => {
                      const r = await bringRemove(token, i.id);
                      if (r.items) setItems(r.items);
                    })
                  }
                >
                  {i.by_host ? "I can't bring it" : "Remove"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {mine < 5 && (
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            const l = label.trim();
            if (!l) return;
            setError(null);
            start(async () => {
              const r = await bringAdd(token, l);
              if (r.error) setError(r.error);
              else if (r.items) {
                setItems(r.items);
                setLabel("");
              }
            });
          }}
        >
          <label className="sr-only" htmlFor="bring-guest-input">
            What you&apos;re bringing
          </label>
          <input id="bring-guest-input" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} placeholder="What you're bringing, like apple pie" className="input h-11 min-w-0 flex-1" data-testid="bring-guest-input" />
          <button type="submit" disabled={pending || !label.trim()} className="btn btn-pine h-11 shrink-0" data-testid="bring-guest-add">
            Add what I&apos;m bringing
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-berry">
          {error}
        </p>
      )}
    </section>
  );
}
