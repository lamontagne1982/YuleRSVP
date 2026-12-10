"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { joinAround, minutesNowIn, momentTimeLabel, scheduleState, type Moment } from "@/lib/moments";

/**
 * v6.16: the room's schedule, in the same side panel as Rooms (never over anyone's face): the party's
 * moments in time order with "Now" and "Up next". The host can tap "Starting now" on a moment (the
 * existing "Start a moment" celebration). Times are the party's own time zone.
 */
export function ScheduleSheet({
  moments,
  zone,
  started,
  mine = [],
  isHost,
  onStart,
  onClose,
  nowOverride = null,
  tour = false,
}: {
  moments: Moment[];
  zone: string | null;
  /** Keys the host has started in this room. */
  started: string[];
  mine?: string[];
  isHost: boolean;
  onStart?: (moment: Moment) => void;
  onClose: () => void;
  /** Tests and the demo: minutes after midnight. */
  nowOverride?: number | null;
  /** The demo tour's room: the same side-panel place as its other panels. */
  tour?: boolean;
}) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 20_000);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  void tick;
  const now = nowOverride ?? minutesNowIn(zone);
  const items = scheduleState(moments, now, started);
  return (
    <aside
      aria-label="Schedule"
      data-testid="schedule-sheet"
      data-tour="schedule-sheet"
      className={
        "absolute z-50 flex flex-col bg-pine-950/95 text-cream ring-1 ring-white/10 backdrop-blur-xl motion-safe:animate-toast-in " +
        (tour
          ? "inset-x-2 top-[9.7rem] bottom-[calc(var(--yt-coach,0px)+1rem)] rounded-3xl shadow-lift sm:inset-x-auto sm:top-[3.6rem] sm:right-3 sm:bottom-[calc(var(--yt-coach,0px)+1.25rem)] sm:w-[var(--tp-w)]"
          : "inset-x-0 bottom-0 max-h-[56dvh] rounded-t-3xl shadow-[0_-20px_60px_-20px_rgb(0_0_0/0.9)] sm:inset-y-3 sm:right-3 sm:left-auto sm:max-h-none sm:w-[24rem] sm:rounded-3xl")
      }
    >
      <div className="flex items-center gap-2 border-b border-white/10 py-2 pr-2 pl-4">
        <h2 className="flex-1 font-display text-base font-semibold">Schedule</h2>
        <button type="button" onClick={onClose} aria-label="Close schedule" className="rounded-xl p-2 text-cream/70 hover:bg-white/10 hover:text-cream">
          <Icon name="x" className="h-4 w-4" />
        </button>
      </div>
      <ul className="grid gap-2 overflow-y-auto p-3">
        {items.map((it) => {
          const m = it.moment;
          const you = mine.includes(m.key);
          return (
            <li
              key={m.key}
              data-testid={"sched-" + m.key}
              data-state={it.state}
              className={
                "rounded-2xl px-3.5 py-2.5 ring-1 " +
                (it.state === "now" ? "bg-gold/20 ring-gold/60" : it.state === "next" ? "bg-white/10 ring-white/25" : "bg-white/[0.04] ring-white/10") +
                (it.state === "done" ? " opacity-60" : "")
              }
            >
              <div className="flex items-baseline gap-2">
                <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug">
                  {m.label}
                  {you && <span className="ml-1.5 text-xs font-normal text-gold-300">(you)</span>}
                </span>
                {it.state === "now" && <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold tracking-wide text-pine-950 uppercase">Now</span>}
                {it.state === "next" && <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">Up next</span>}
              </div>
              <p className="mt-0.5 text-xs text-cream/70">
                {momentTimeLabel(m) ?? "Time to be announced"}
                {you && m.at ? " · join around " + joinAround(m.at) : ""}
              </p>
              {isHost && onStart && (it.state === "next" || it.state === "now") && (
                <button type="button" onClick={() => onStart(m)} className="btn btn-sm btn-gold mt-2" data-testid={"start-now-" + m.key}>
                  Starting now
                </button>
              )}
            </li>
          );
        })}
        {items.length === 0 && <li className="px-1 text-sm text-cream/70">No parts of the party have been set up.</li>}
      </ul>
      {zone && <p className="border-t border-white/10 px-4 py-2 text-xs text-cream/60">Times are in the party&apos;s own time zone.</p>}
    </aside>
  );
}
