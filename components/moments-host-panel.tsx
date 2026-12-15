"use client";

import { useState, useTransition } from "react";
import { saveMoments, saveRoomOpens, type MomentInput } from "@/app/cards/[id]/v69-actions";
import { RoomOpensControl } from "@/components/room-opens-control";
import { timeZoneCity } from "@/lib/party-time";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { MAX_CUSTOM, momentWindowWarning, presetMomentsFor, type Moment, type MomentRow } from "@/lib/moments";

type Draft = { key: string; label: string; at: string; approx: boolean; hidden: boolean; custom: boolean };

function draftFrom(rows: MomentRow[], category: string | null = null): Draft[] {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const presets = presetMomentsFor(category).map((p) => ({ key: p.key, label: p.label, at: byKey.get(p.key)?.at ?? "", approx: byKey.get(p.key)?.approx !== false, hidden: byKey.get(p.key)?.hidden ?? false, custom: false }));
  const custom = rows
    .filter((r) => /^c[1-9]$/.test(r.key) && r.label && !r.hidden)
    .map((r) => ({ key: r.key, label: r.label as string, at: r.at ?? "", approx: r.approx !== false, hidden: false, custom: true }));
  return [...presets, ...custom];
}

/**
 * v6.9 card page: the moments guests can drop in for, an optional time for each,
 * the host's own moments, and who picked which. Lives under the plan for the day.
 */
export function MomentsHostPanel({
  cardId,
  rows,
  pickers,
  phone,
  party,
  opens = null,
  showOpens = true,
  category = null,
}: {
  /** v6.22: the card's kind (Celebration of Life has no gift exchange moment). */
  category?: string | null;
  cardId: string;
  rows: MomentRow[];
  /** v6.16: the party's start and end times and zone, to warn gently about a time outside the party. */
  party?: { startTime: string | null; endTime: string | null; timezone: string | null };
  /** v6.16 (016): when the room opens (minutes before the anchor; anchor null = the start). Null before migration 016. */
  opens?: { lead: number; anchor: string | null } | null;
  /** The Edit card form has its own room-opens field, so it passes false. */
  showOpens?: boolean;
  /** Names of the guests dropping in, by moment key. */
  pickers: Record<string, string[]>;
  phone: { display: string; number: string; code: string } | null;
}) {
  const [drafts, setDrafts] = useState<Draft[]>(() => draftFrom(rows, category));
  const [newLabel, setNewLabel] = useState("");
  const [dirty, setDirty] = useState(false);
  const [roomOpens, setRoomOpens] = useState(opens);
  const [pending, start] = useTransition();
  const customCount = drafts.filter((d) => d.custom).length;
  const total = Object.values(pickers).reduce((n, l) => n + l.length, 0);

  const update = (key: string, patch: Partial<Draft>) => {
    setDrafts((list) => list.map((d) => (d.key === key ? { ...d, ...patch } : d)));
    setDirty(true);
  };
  const addCustom = () => {
    const label = newLabel.trim().slice(0, 60);
    if (!label || customCount >= MAX_CUSTOM) return;
    const used = new Set(drafts.map((d) => d.key));
    const key = ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9"].find((k) => !used.has(k));
    if (!key) return;
    setDrafts((list) => [...list, { key, label, at: "", approx: true, hidden: false, custom: true }]);
    setNewLabel("");
    setDirty(true);
  };
  const save = () =>
    start(async () => {
      const items: MomentInput[] = drafts.map((d) => ({ key: d.key, label: d.custom ? d.label : null, at: d.at || null, approx: d.approx, hidden: d.hidden }));
      // Removed custom moments are saved as hidden so their picks drop away.
      for (const r of rows) if (/^c[1-9]$/.test(r.key) && !drafts.some((d) => d.key === r.key)) items.push({ key: r.key, label: r.label, at: null, approx: true, hidden: true });
      const res = await saveMoments(cardId, items);
      if (!res.ok) {
        toast(res.error ?? "Couldn't save the moments.", "error");
        return;
      }
      if (roomOpens && showOpens && (roomOpens.lead !== opens?.lead || roomOpens.anchor !== opens?.anchor)) {
        const r2 = await saveRoomOpens(cardId, roomOpens.lead, roomOpens.anchor);
        if (!r2.ok) {
          toast(r2.error ?? "Couldn't save when the room opens.", "error");
          return;
        }
      }
      setDirty(false);
      toast("Moments saved");
    });

  return (
    <section id="moments" className="surface scroll-mt-24 p-5 sm:p-6" data-testid="moments-host">
      <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
        <Icon name="video" className="h-5 w-5 text-frost" />
        Drop-in times
      </h2>
      <p className="mt-1 text-sm text-muted">
        Guests who can&apos;t be there in person pick a short time during the party to drop in by video or phone and say hi.
        Add a time so they know when to come: &ldquo;About&rdquo; reads as &ldquo;about 4:00 PM&rdquo;, &ldquo;At&rdquo; as an exact time.
        {party?.timezone ? " Times are in " + timeZoneCity(party.timezone) + " time." : ""}
      </p>

      <ul className="mt-4 grid gap-2">
        {drafts.map((d) => {
          const who = pickers[d.key] ?? [];
          return (
            <li key={d.key} className={"rounded-2xl px-4 py-3 ring-1 " + (d.hidden ? "bg-cream-50 ring-line/40" : "bg-white ring-line/60")} data-testid={"host-moment-" + d.key}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className={"w-full min-w-0 font-semibold sm:w-auto sm:flex-1 " + (d.hidden ? "text-muted line-through" : "text-pine")}>{d.label}</span>
                <div className="flex items-center gap-2 text-xs text-muted">
                  <input
                    type="time"
                    value={d.at}
                    disabled={d.hidden}
                    onChange={(e) => update(d.key, { at: e.target.value })}
                    className="input h-9 w-[8.75rem] py-1 text-sm"
                    aria-label={"Time for " + d.label}
                    data-testid={"moment-time-" + d.key}
                  />
                  {d.at && !d.hidden && (
                    <span className="inline-flex overflow-hidden rounded-full ring-1 ring-line/70" role="group" aria-label={"Is the time exact for " + d.label} data-testid={"moment-mode-" + d.key}>
                      {[
                        { v: true, text: "About" },
                        { v: false, text: "At" },
                      ].map((o) => (
                        <button
                          key={o.text}
                          type="button"
                          aria-pressed={d.approx === o.v}
                          onClick={() => update(d.key, { approx: o.v })}
                          className={"px-3 py-1.5 text-xs font-semibold transition " + (d.approx === o.v ? "bg-pine text-cream" : "bg-white text-pine hover:bg-cream-50")}
                        >
                          {o.text}
                        </button>
                      ))}
                    </span>
                  )}
                </div>
                {d.custom ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost text-muted"
                    onClick={() => {
                      setDrafts((list) => list.filter((x) => x.key !== d.key));
                      setDirty(true);
                    }}
                  >
                    Remove
                  </button>
                ) : (
                  <button type="button" className="btn btn-sm btn-ghost text-muted" onClick={() => update(d.key, { hidden: !d.hidden })}>
                    {d.hidden ? "Offer it" : "Don't offer"}
                  </button>
                )}
              </div>
              {!d.hidden && d.at && party && momentWindowWarning(d.at, party.startTime, party.endTime) && (
                <p className="mt-1 text-xs text-berry" data-testid={"moment-warning-" + d.key} role="status">
                  {momentWindowWarning(d.at, party.startTime, party.endTime)} You can keep it if that&apos;s what you meant.
                </p>
              )}
              {!d.hidden && (
                <p className="mt-1 text-xs text-muted" data-testid="moment-pickers">
                  {who.length ? (
                    <>
                      <span className="font-semibold text-pine">{who.length} dropping in:</span> {who.join(", ")}
                    </>
                  ) : (
                    "Nobody yet"
                  )}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {showOpens && roomOpens && (
        <div className="mt-4 rounded-2xl bg-cream-50 px-4 py-3 ring-1 ring-line/50" data-testid="room-opens-row">
          <p className="mb-1.5 text-sm font-semibold text-pine">Room opens</p>
          <RoomOpensControl
            lead={roomOpens.lead}
            anchor={roomOpens.anchor}
            moments={momentsOfDrafts(drafts)}
            startTime={party?.startTime ?? null}
            compact
            onChange={(lead, anchor) => {
              setRoomOpens({ lead, anchor });
              setDirty(true);
            }}
          />
        </div>
      )}

      {customCount < MAX_CUSTOM && (
        <div className="mt-3 flex flex-wrap gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Your own moment</span>
            <input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustom();
                }
              }}
              maxLength={60}
              placeholder="Add your own, like “Carols by the piano”"
              className="input"
            />
          </label>
          <button type="button" className="btn btn-outline" onClick={addCustom} disabled={!newLabel.trim()}>
            Add moment
          </button>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-pine" onClick={save} disabled={pending || !dirty} data-testid="save-moments">
          {pending ? "Saving…" : dirty ? "Save moments" : "Saved"}
        </button>
        <p className="text-xs text-muted">{total > 0 ? total + (total === 1 ? " drop-in so far." : " drop-ins so far.") : "Drop-ins show here as guests pick."}</p>
      </div>

      <div className="mt-4 grid gap-2 border-t border-line/50 pt-4 text-sm text-pine">
        <p className="flex items-start gap-2">
          <Icon name="star" className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
          Leave a laptop or tablet open in the room so people can drop in, say hi, and leave.
        </p>
        {phone && (
          <p className="flex items-start gap-2" data-testid="dialin-line">
            <Icon name="phone" className="mt-0.5 h-4 w-4 shrink-0 text-frost" />
            <span>
              Prefer the phone? Call <a className="font-semibold whitespace-nowrap text-berry" href={"tel:" + phone.number}>{phone.display}</a> and enter{" "}
              <strong className="font-semibold">{phone.code}</strong>. Phone guests show in the room as &ldquo;Phone guest&rdquo;.
            </span>
          </p>
        )}
      </div>
    </section>
  );
}

/** The drafts as the moments guests will see (visible ones, with their times). */
function momentsOfDrafts(drafts: Draft[]): Moment[] {
  return drafts.filter((d) => !d.hidden).map((d) => ({ key: d.key, label: d.label, at: d.at || null, custom: d.custom, approx: d.approx }));
}
