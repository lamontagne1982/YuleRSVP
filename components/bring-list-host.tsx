"use client";

import { useState, useTransition } from "react";
import { hostBringChange, setBringList } from "@/app/cards/[id]/v621-actions";
import { hostBringAssign } from "@/app/cards/[id]/v624-actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";

export type BringItem = { id: string; label: string; invitation_id: string | null; name: string | null; by_host: boolean };

/** v6.21: "Who's bringing what" on a Gathering. Optional, off by default. v6.24: the host can ask a guest to bring an item. */
export function BringListHost({
  cardId,
  enabled: initial,
  items: initialItems,
  ready,
  guests = [],
}: {
  cardId: string;
  enabled: boolean;
  items: BringItem[];
  ready: boolean;
  guests?: { id: string; name: string }[];
}) {
  const [enabled, setEnabled] = useState(initial);
  const [items, setItems] = useState(initialItems);
  const [label, setLabel] = useState("");
  const [who, setWho] = useState("");
  const [pending, start] = useTransition();
  const toggle = () =>
    start(async () => {
      const r = await setBringList(cardId, !enabled);
      if (!r.ok) toast(r.error ?? "Couldn't save that.", "error");
      else setEnabled(!enabled);
    });
  const add = () =>
    start(async () => {
      const l = label.trim();
      if (!l) return;
      const r = await hostBringChange(cardId, null, l, who || null);
      if (!r.ok) toast(r.error ?? "Couldn't save that.", "error");
      else {
        setItems((x) => [...x, { id: "new-" + Date.now(), label: l, invitation_id: who || null, name: guests.find((g) => g.id === who)?.name ?? null, by_host: true }]);
        setLabel("");
        setWho("");
      }
    });
  const assign = (id: string, invitationId: string) =>
    start(async () => {
      const r = await hostBringAssign(cardId, id, invitationId || null);
      if (!r.ok) toast(r.error ?? "Couldn't save that.", "error");
      else setItems((x) => x.map((i) => (i.id === id ? { ...i, invitation_id: invitationId || null, name: guests.find((g) => g.id === invitationId)?.name ?? null, by_host: true } : i)));
    });
  const remove = (id: string) =>
    start(async () => {
      if (id.startsWith("new-")) return;
      const r = await hostBringChange(cardId, id, "", null);
      if (!r.ok) toast(r.error ?? "Couldn't remove that.", "error");
      else setItems((x) => x.filter((i) => i.id !== id));
    });

  return (
    <section id="bringing" className="surface scroll-mt-24 p-5 sm:p-6" data-testid="bring-host">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
          <Icon name="cake" className="h-5 w-5 text-berry" />
          Who&apos;s bringing what
        </h2>
        {ready && (
          <button type="button" onClick={toggle} disabled={pending} className={"btn btn-sm " + (enabled ? "btn-outline" : "btn-pine")} data-testid="bring-toggle" aria-pressed={enabled}>
            {enabled ? "Turn off who's bringing what" : "Ask guests who's bringing what"}
          </button>
        )}
      </div>
      {!ready ? (
        <p className="mt-2 text-sm text-muted">This needs the site&apos;s latest database update (migrations/018_v6.21.sql).</p>
      ) : !enabled ? (
        <p className="mt-2 text-sm text-muted">Off for this party. Turn it on and guests can say what they&apos;re bringing when they reply, like a salad or dessert.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted">Guests see this list on their invitation and can add what they&apos;re bringing. Ask someone to bring an item, and it shows on their invitation.</p>
          {items.length === 0 ? (
            <p className="mt-3 rounded-xl bg-parchment/60 px-4 py-3 text-sm text-muted" data-testid="bring-empty">
              Nobody has added anything yet.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line/40 rounded-2xl ring-1 ring-line/60" data-testid="bring-items">
              {items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 break-words font-medium text-pine">{i.label}</span>
                  {guests.length > 0 && (i.by_host || !i.invitation_id) && !i.id.startsWith("new-") ? (
                    <select
                      value={i.invitation_id ?? ""}
                      onChange={(e) => assign(i.id, e.target.value)}
                      disabled={pending}
                      className="input h-9 max-w-[11rem] shrink-0 py-0 text-xs"
                      aria-label={"Who's bringing " + i.label}
                      data-testid="bring-assign"
                    >
                      <option value="">Still needed</option>
                      {guests.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="shrink-0 text-xs text-muted">{i.name ?? (i.by_host ? "Still needed" : "A guest")}</span>
                  )}
                  <button type="button" onClick={() => remove(i.id)} disabled={pending} className="icon-btn text-muted hover:text-berry" aria-label={"Remove " + i.label}>
                    <Icon name="x" className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="bring-add-host">
              Add something the party needs
            </label>
            <input id="bring-add-host" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} placeholder="Add something the party needs, like ice" className="input h-11 min-w-0 flex-1" data-testid="bring-host-input" />
            {guests.length > 0 && (
              <select value={who} onChange={(e) => setWho(e.target.value)} className="input h-11 shrink-0 sm:max-w-[12rem]" aria-label="Who should bring it" data-testid="bring-host-who">
                <option value="">Anyone can bring it</option>
                {guests.map((g) => (
                  <option key={g.id} value={g.id}>
                    Ask {g.name}
                  </option>
                ))}
              </select>
            )}
            <button type="button" onClick={add} disabled={pending || !label.trim()} className="btn btn-outline h-11 shrink-0">
              Add to the list
            </button>
          </div>
        </>
      )}
    </section>
  );
}
