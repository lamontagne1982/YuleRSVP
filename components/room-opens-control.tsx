"use client";

import { useState } from "react";
import { effectiveOpens, momentTimeLabel, openingAnchor, openingFallbackNote, opensAtLabel, type Moment } from "@/lib/moments";

const LEADS = [0, 15, 30, 60, 120];
const leadText = (n: number) => (n === 0 ? "Right at" : n === 60 ? "1 hour" : n === 120 ? "2 hours" : n + " minutes");

/**
 * v6.16: when the video room opens, as one compact line: "[30 minutes] before [the start | Gift exchange (about 4:00 PM)]".
 * The default is 30 minutes before the start (how it has always worked). Moments without a time are not offered. If the
 * chosen moment loses its time the room falls back to the start and a gentle note says so. The host can still open early.
 * With `name` it posts as plain form fields (the Edit card form); otherwise it reports changes to its parent.
 */
export function RoomOpensControl({
  lead: leadIn,
  anchor: anchorIn,
  moments,
  startTime,
  name,
  onChange,
  compact = false,
}: {
  lead: number;
  anchor: string | null;
  /** The card's visible moments (only timed ones can be chosen). */
  moments: Moment[];
  startTime: string | null;
  /** Form field name for the minutes select ("virtual_opens_minutes"); the anchor posts as virtual_opens_anchor. */
  name?: string;
  onChange?: (lead: number, anchor: string | null) => void;
  compact?: boolean;
}) {
  const [lead, setLead] = useState(leadIn);
  const [anchor, setAnchor] = useState<string | null>(anchorIn);
  const timed = moments.filter((m) => m.at);
  const active = openingAnchor(anchor, moments);
  const note = openingFallbackNote(anchor, moments, lead);
  const mins = effectiveOpens(lead, active?.at, startTime);
  const at = opensAtLabel(mins, startTime);
  const leads = LEADS.includes(lead) ? LEADS : [...LEADS, lead].sort((a, b) => a - b);
  const set = (l: number, a: string | null) => {
    setLead(l);
    setAnchor(a);
    onChange?.(l, a);
  };
  return (
    <div data-testid="room-opens" className="grid gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <select
          name={name}
          value={lead}
          onChange={(e) => set(Number(e.target.value), active ? anchor : null)}
          className={"input w-auto " + (compact ? "h-9 py-1 text-sm" : "")}
          aria-label="How long before"
          data-testid="opens-lead"
        >
          {leads.map((n) => (
            <option key={n} value={n}>
              {leadText(n)}
            </option>
          ))}
        </select>
        <span className="text-sm text-muted">{lead === 0 ? "the time of" : "before"}</span>
        <select
          name={name ? "virtual_opens_anchor" : undefined}
          value={active ? anchor ?? "" : ""}
          onChange={(e) => set(lead, e.target.value || null)}
          className={"input w-auto min-w-0 " + (compact ? "h-9 py-1 text-sm" : "")}
          aria-label="Before what"
          data-testid="opens-anchor"
        >
          <option value="">the start</option>
          {timed.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label} ({momentTimeLabel(m)})
            </option>
          ))}
        </select>
      </div>
      {at && (
        <p className="text-xs text-muted" data-testid="opens-at" aria-live="polite">
          The room opens at <strong className="font-semibold text-pine">{at}</strong>
          {active ? " (" + (lead === 0 ? "at " : lead + " min before ") + active.label.toLowerCase() + ")" : mins < 0 ? " (after the party starts)" : ""}. You can open it as the host any time.
        </p>
      )}
      {!at && <p className="text-xs text-muted">You can open it as the host any time.</p>}
      {note && (
        <p className="text-xs text-berry" data-testid="opens-fallback">
          {note}
        </p>
      )}
    </div>
  );
}
