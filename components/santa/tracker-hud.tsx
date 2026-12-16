"use client";

import { useEffect, useState } from "react";
import type { SantaClock } from "@/lib/santa/clock";
import type { SantaState } from "@/lib/santa/timeline";
import type { Snapshot } from "@/lib/santa/use-santa";

/* -------------------------------------------------------------------------- */
/* Formatting                                                                  */
/* -------------------------------------------------------------------------- */

const pad = (n: number) => String(n).padStart(2, "0");

function splitDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

function shortDuration(ms: number) {
  const { d, h, m, s } = splitDuration(ms);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${pad(m)}m`;
  if (m > 0) return `${m}m ${pad(s)}s`;
  return `${s}s`;
}

function useMiles() {
  // The tracker renders client-only, so navigator is always available here.
  const [miles] = useState(() => {
    const lang = typeof navigator === "undefined" ? "en-US" : navigator.language || "en-US";
    return /-(US|GB|LR|MM)$/i.test(lang) || lang === "en";
  });
  return miles;
}

const fmtInt = new Intl.NumberFormat("en-US");
const fmtCompact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });

/* -------------------------------------------------------------------------- */
/* Top banner                                                                  */
/* -------------------------------------------------------------------------- */

export function CountdownBanner({ wall, target }: { wall: number; target: number }) {
  const { d, h, m, s } = splitDuration(target - wall);
  const units: [string, string][] = [
    [String(d), d === 1 ? "day" : "days"],
    [pad(h), h === 1 ? "hour" : "hours"],
    [pad(m), m === 1 ? "minute" : "minutes"],
    [pad(s), s === 1 ? "second" : "seconds"],
  ];
  return (
    <div className="pointer-events-auto flex flex-col items-center gap-2">
      <div className="santa-glass flex items-center justify-center gap-2 rounded-full py-1 pr-3 pl-1 text-xs whitespace-nowrap text-cream/85 sm:text-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.16em] text-gold-300 uppercase">
          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
          Demo flight
        </span>
        <span>Santa leaves the North Pole in</span>
      </div>
      <div className="flex items-stretch gap-1.5 sm:gap-2" role="timer" aria-live="off">
        {units.map(([value, label], i) => (
          <div key={label} className="flex items-center gap-1.5 sm:gap-2">
            {i > 0 && <span className="pb-3 font-display text-xl text-gold-300/70 sm:text-2xl">:</span>}
            <div className="santa-glass min-w-[4rem] rounded-xl px-1.5 py-1.5 text-center sm:min-w-[5rem] sm:px-3">
              <div className="font-display text-2xl leading-none font-semibold text-cream tabular-nums sm:text-3xl">
                {value}
              </div>
              <div className="mt-1 text-xs font-semibold tracking-[0.06em] text-cream/70 uppercase">{label}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LiveBadge({ santa, simulated }: { santa: SantaState; simulated: boolean }) {
  const text =
    santa.phase === "preparing"
      ? "Getting ready for takeoff"
      : santa.phase === "home"
        ? "Every gift delivered"
        : "Tracking Santa live";
  return (
    <div className="santa-glass flex items-center justify-center gap-2 rounded-full py-1 pr-3 pl-1 text-xs whitespace-nowrap text-cream/85 sm:text-sm">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ff6b5a]/40 bg-[#ff3b30]/20 px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.16em] text-[#ffb3aa] uppercase">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full rounded-full bg-[#ff5a4a] opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#ff5a4a]" />
        </span>
        Live
      </span>
      <span>{text}</span>
      {simulated && (
        <span className="hidden rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-cream/60 sm:inline">Preview time</span>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* View controls                                                               */
/* -------------------------------------------------------------------------- */

function ControlButton({
  active,
  onClick,
  children,
  label,
  short,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  label: string;
  short?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap backdrop-blur-md transition ${
        active
          ? "bg-gold text-pine-950 shadow-[0_6px_20px_-6px_rgba(201,162,39,0.8)] hover:bg-gold-300"
          : "border border-white/15 bg-pine-950/55 text-cream hover:border-white/40 hover:bg-pine-950/70"
      }`}
    >
      {children}
      <span className={short ? "hidden sm:inline" : undefined}>{label}</span>
      {short && <span className="sm:hidden">{short}</span>}
    </button>
  );
}

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export function ViewControls({
  view,
  canGlobe,
  follow,
  closeUp,
  onFollow,
  onCloseUp,
  onGlobe,
  onMap,
}: {
  view: "globe" | "map";
  canGlobe: boolean;
  follow: boolean;
  closeUp: boolean;
  onFollow: () => void;
  onCloseUp: () => void;
  onGlobe: () => void;
  onMap: () => void;
}) {
  return (
    <div className="flex justify-center gap-2 sm:flex-col sm:items-end">
      <div className="contents">
        {view === "globe" && (
          <>
            <ControlButton active={follow} onClick={onFollow} label={follow ? "Following Santa" : "Follow Santa"} short="Follow">
              <Icon d="M12 2v3m0 14v3M2 12h3m14 0h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />
            </ControlButton>
            <ControlButton active={closeUp} onClick={onCloseUp} label="Sleigh cam">
              <Icon d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm10 17-4.35-4.35M11 8v6M8 11h6" />
            </ControlButton>
          </>
        )}
        {canGlobe && (
          <div className="flex rounded-full border border-white/15 bg-pine-950/55 p-1 backdrop-blur-md">
            {(["globe", "map"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={v === "globe" ? onGlobe : onMap}
                aria-pressed={view === v}
                className={`h-8 rounded-full px-3.5 text-sm font-semibold capitalize transition ${
                  view === v ? "bg-cream text-pine-950" : "text-cream/75 hover:text-cream"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Bottom HUD                                                                  */
/* -------------------------------------------------------------------------- */

export function TrackerHud({
  clock,
  snap,
  reduced,
  children,
}: {
  clock: SantaClock;
  snap: Snapshot;
  reduced: boolean;
  /** Controls shown just above the panel on small screens. */
  children?: React.ReactNode;
}) {
  const { santa, sim } = snap;
  const miles = useMiles();
  const total = clock.timeline.stops.length;
  const atPole = santa.phase === "preparing" || santa.phase === "home";
  const lead =
    santa.phase === "preparing"
      ? "Santa is at"
      : santa.phase === "home"
        ? "Santa is home at"
        : santa.approaching
          ? "Santa is approaching"
          : "Santa is over";
  const distance = miles ? santa.km * 0.621371 : santa.km;

  // Announce city changes to screen readers (not every tick).
  const [announced, setAnnounced] = useState("");
  const place = [santa.over.city, santa.over.country].filter(Boolean).join(", ");
  useEffect(() => {
    const id = window.setTimeout(() => setAnnounced(`${lead} ${place}`), 400);
    return () => window.clearTimeout(id);
  }, [lead, place]);

  const eta = santa.next ? santa.next.arrive - sim : 0;
  const localArrival =
    santa.next &&
    new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(santa.next.arrive));

  return (
    <section
      aria-label="Santa's journey"
      className="santa-hud px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-6 sm:pb-6"
    >
      <p className="sr-only" aria-live="polite">
        {announced}
      </p>
      {children && <div className="mb-2.5 sm:hidden">{children}</div>}
      <div className="santa-glass mx-auto max-w-4xl rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-gold-300 uppercase">{lead}</p>
            <p
              className={`mt-1 line-clamp-2 font-display leading-[1.1] font-semibold text-cream sm:truncate sm:text-4xl ${
                place.length > 24 ? "text-[1.45rem]" : "text-[1.7rem]"
              }`}
            >
              {santa.over.city}
              {santa.over.country && <span className="text-cream/55">, {santa.over.country}</span>}
            </p>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-cream/75">
              {santa.next ? (
                <>
                  {santa.approaching ? (
                    <span className="text-cream/50">Landing</span>
                  ) : (
                    <>
                      <span className="text-cream/50">Next stop</span>
                      <span className="font-semibold text-cream">
                        {santa.next.city}, {santa.next.country}
                      </span>
                    </>
                  )}
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-gold-300">
                    {clock.mode === "demo" ? `ETA ${shortDuration(eta)}` : `in ${shortDuration(eta)}`}
                  </span>
                  {clock.mode === "live" && localArrival && (
                    <span className="text-xs text-cream/50">· arrives {localArrival} your time</span>
                  )}
                </>
              ) : santa.phase === "home" ? (
                <span>All {fmtInt.format(total)} stops visited. Merry Christmas!</span>
              ) : (
                <span>Heading home to the North Pole</span>
              )}
            </p>
          </div>
          <dl className="grid shrink-0 grid-cols-3 gap-2 sm:gap-3">
            <Stat label="Gifts delivered" short="Gifts" value={fmtInt.format(santa.gifts)} compact={fmtCompact.format(santa.gifts)} accent />
            <Stat
              label={miles ? "Miles flown" : "Km flown"}
              short={miles ? "Miles" : "Km"}
              value={fmtInt.format(Math.round(distance))}
            />
            <Stat label="Stops" value={`${santa.stopsVisited}/${total}`} />
          </dl>
        </div>

        {/* Night progress */}
        <div className="mt-4 flex items-center gap-3 text-[11px] font-medium text-cream/50">
          <span className="hidden sm:inline">North Pole</span>
          <div className="relative h-1.5 flex-1 rounded-full bg-white/10">
            <div
              className={`absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-gold/60 to-gold-300 ${reduced ? "" : "transition-[width] duration-200"}`}
              style={{ width: `${santa.progress * 100}%` }}
            />
            <span
              className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-pine-950 bg-gold-300 shadow-[0_0_12px_rgba(227,201,118,0.9)]"
              style={{ left: `${santa.progress * 100}%` }}
            />
          </div>
          <span className="hidden sm:inline">{atPole && santa.phase === "home" ? "Home!" : "Home"}</span>
        </div>
      </div>
    </section>
  );
}

function Stat({
  label,
  short,
  value,
  compact,
  accent = false,
}: {
  label: string;
  short?: string;
  value: string;
  compact?: string;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 sm:min-w-[7.5rem]">
      <dt className="truncate text-[10px] font-semibold tracking-[0.14em] text-cream/50 uppercase">
        <span className={short ? "hidden sm:inline" : undefined}>{label}</span>
        {short && <span className="sm:hidden">{short}</span>}
      </dt>
      <dd
        className={`mt-0.5 truncate font-display text-lg font-semibold tabular-nums sm:text-xl ${
          accent ? "text-gold-300" : "text-cream"
        }`}
      >
        <span className={compact ? "hidden sm:inline" : undefined}>{value}</span>
        {compact && <span className="sm:hidden">{compact}</span>}
      </dd>
    </div>
  );
}
