"use client";

import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { CardSteps, MockHostHeader, MockPage, MockPageHead } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";

type QuickAdd = { label: string; ids: string[] };

/**
 * Scene 6: choose guests from saved contacts (components/contact-picker.tsx).
 * props.quickAdd = { label, ids } shows a one-tap group chip, like the real "Quick add".
 */
export function GuestsScreen({ data, update, act, beat, props }: ScreenProps) {
  const [open, setOpen] = useState(beat >= 1);
  const quick = (props.quickAdd ?? null) as QuickAdd | null;
  const chosen = new Set(data.guestIds);
  const quickOn = quick ? quick.ids.every((id) => chosen.has(id)) : false;

  function set(ids: Set<string>) {
    update({ guestIds: data.contacts.filter((c) => ids.has(c.id)).map((c) => c.id) });
  }
  function toggle(id: string) {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    set(next);
  }
  function toggleQuick() {
    if (!quick) return;
    const next = new Set(chosen);
    for (const id of quick.ids) {
      if (quickOn) next.delete(id);
      else next.add(id);
    }
    set(next);
  }
  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (chosen.size === 0) return;
    act({ on: "submit", target: "guests" });
  }

  return (
    <div className="min-h-full bg-cream">
      <MockHostHeader email={data.email} active="Cards" />
      <MockPage>
        <CardSteps current={3} />
        <div className="mt-5">
          <MockPageHead
            eyebrow="New card"
            title="Who's invited?"
            subtitle="Each guest gets their own private link. Nothing is sent until you press Send."
          />
        </div>
        <form onSubmit={onSubmit} className="surface mt-6 max-w-2xl p-5 @2xl:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold text-pine">
              {chosen.size === 0 ? "No one on this card yet" : `${chosen.size} ${chosen.size === 1 ? "person" : "people"} on this card`}
            </p>
            {!open && (
              <button
                type="button"
                data-tour="add-people"
                onClick={() => {
                  setOpen(true);
                  act({ on: "click", target: "add-people" });
                }}
                className="btn btn-outline"
              >
                <Icon name="plus" className="h-4 w-4" />
                Add people
              </button>
            )}
          </div>

          {open && (
            <div className="mt-4" data-tour="contact-boxes">
              {quick && (
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-muted">Quick add:</span>
                  <button
                    type="button"
                    onClick={toggleQuick}
                    aria-pressed={quickOn}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition ${
                      quickOn ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-pine/50"
                    }`}
                  >
                    <Icon name={quickOn ? "check" : "users"} className="h-3.5 w-3.5" />
                    {quick.label} ({quick.ids.length})
                  </button>
                </div>
              )}
              <ul className="divide-y divide-line/40 overflow-hidden rounded-xl border border-line/60">
                {data.contacts.map((c) => {
                  const on = chosen.has(c.id);
                  return (
                    <li key={c.id}>
                      <label
                        className={`flex min-h-12 cursor-pointer items-center gap-3 px-3.5 py-2.5 transition ${on ? "bg-pine/5" : "bg-white hover:bg-cream-50"}`}
                      >
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => toggle(c.id)}
                          className="h-5 w-5 shrink-0 accent-[var(--color-pine)]"
                        />
                        <Avatar name={c.name} className="h-8 w-8 text-xs" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-pine">{c.name}</span>
                          <span className="block truncate text-xs text-muted">{c.email}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="mt-4 flex items-center justify-end gap-3">
            {open && chosen.size === 0 && <span className="text-xs text-muted">Check at least one name.</span>}
            <button type="submit" data-tour="guests-continue" disabled={chosen.size === 0} className="btn btn-primary">
              Continue
              <Icon name="arrowRight" className="h-4 w-4" />
            </button>
          </div>
        </form>
      </MockPage>
    </div>
  );
}
