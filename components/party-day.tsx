"use client";

import { useEffect, useState } from "react";
import type { Moment } from "@/lib/moments";

/**
 * v6.11 party day pieces shared by the invitation, the host's card page, the live
 * lobby and the demo tour: string lights, the next-moment countdown, and who's in.
 */

/** Soft string lights across the top of a party-day panel (still for reduced motion). */
export function PartyLights({ count = 14 }: { count?: number }) {
  return (
    <div className="pd-lights" aria-hidden="true">
      <svg className="pd-wire" viewBox="0 0 100 10" preserveAspectRatio="none">
        <path d="M0 2 Q 12.5 9 25 3 T 50 3 T 75 3 T 100 2" fill="none" stroke="currentColor" strokeWidth="0.4" />
      </svg>
      {Array.from({ length: count }, (_, i) => {
        const x = (i + 0.5) / count;
        const y = 2 + 5 * Math.abs(Math.sin(x * Math.PI * 4));
        return <span key={i} className={"pd-bulb pd-c" + (i % 4)} style={{ left: x * 100 + "%", top: y * 3 + "px", "--i": i } as React.CSSProperties} />;
      })}
    </div>
  );
}

/** A few slow snowflakes inside a panel (none for reduced motion). */
export function PartySnow({ count = 12 }: { count?: number }) {
  return (
    <div className="pd-snow" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} style={{ left: ((i * 37) % 100) + "%", "--i": i, "--s": 0.6 + ((i * 7) % 5) / 10 } as React.CSSProperties} />
      ))}
    </div>
  );
}

const mins = (hhmm: string | null | undefined): number | null => {
  const m = /^(\d{2}):(\d{2})/.exec(hhmm ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** When each timed moment happens (epoch ms), from the party's start time. */
export function momentTimes(moments: Moment[], startsAt: number, startTime: string | null): { m: Moment; at: number }[] {
  const s = mins(startTime);
  if (s === null) return [];
  return moments.flatMap((m) => {
    const t = mins(m.at);
    return t === null ? [] : [{ m, at: startsAt + (t - s) * 60_000 }];
  });
}

export type NextMoment = { label: string; at: number; live: boolean; inMs: number } | null;

/** The next moment (or one happening now: up to 20 minutes after its time). */
export function nextMoment(moments: Moment[], startsAt: number, startTime: string | null, now: number): NextMoment {
  const times = momentTimes(moments, startsAt, startTime).sort((a, b) => a.at - b.at);
  const live = times.find((t) => now >= t.at && now < t.at + 20 * 60_000);
  if (live) return { label: live.m.label, at: live.at, live: true, inMs: 0 };
  const next = times.find((t) => t.at > now);
  return next ? { label: next.m.label, at: next.at, live: false, inMs: next.at - now } : null;
}

export function inWordsShort(ms: number): string {
  const total = Math.max(1, Math.round(ms / 60_000));
  if (total < 60) return total + (total === 1 ? " minute" : " minutes");
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h + (h === 1 ? " hour" : " hours") + (m ? " " + m + " min" : "");
}

export function MomentCountdown({ next }: { next: NextMoment }) {
  if (!next) return null;
  return (
    <p className="pd-next" data-testid="next-moment" aria-live="polite">
      <span className={"pd-dot" + (next.live ? " is-live" : "")} aria-hidden="true" />
      {next.live ? next.label + " is happening now" : next.label + " in " + inWordsShort(next.inMs)}
    </p>
  );
}

export type WhoPerson = { name: string; phone?: boolean; host?: boolean };

/** "Grandma and 4 others are in" (phone callers counted). */
export function whoLine(people: WhoPerson[]): string {
  if (people.length === 0) return "Nobody's in yet. Be the first!";
  const phones = people.filter((p) => p.phone).length;
  // Name a guest first (a phone caller matched to the guest list counts), then the host.
  const named = people.find((p) => !p.host && p.name !== "A guest" && p.name !== "A caller") ?? people.find((p) => p.name !== "A guest" && p.name !== "A caller") ?? people[0];
  const rest = people.length - 1;
  const base = rest === 0 ? named.name + " is in" : named.name + " and " + rest + (rest === 1 ? " other are" : " others are") + " in";
  return base + (phones ? " (" + phones + " by phone)" : "");
}

const initials = (n: string) => (n === "A caller" ? "☎" : n.slice(0, 1).toUpperCase());
const TINTS = ["bg-berry", "bg-pine", "bg-gold text-pine", "bg-frost"];

export function WhosIn({ people, tone = "dark", max = 6 }: { people: WhoPerson[]; tone?: "dark" | "light"; max?: number }) {
  return (
    <div className="flex items-center gap-3" data-testid="whos-in">
      {people.length > 0 && (
        <span className="flex -space-x-2">
          {people.slice(0, max).map((p, i) => (
            <span
              key={p.name + i}
              title={p.name + (p.phone ? " (phone)" : "")}
              className={"pd-avatar flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-cream ring-2 " + (tone === "dark" ? "ring-pine " : "ring-cream ") + TINTS[i % TINTS.length]}
              style={{ "--i": i } as React.CSSProperties}
            >
              {p.phone && p.name !== "A caller" ? "☎" : initials(p.name)}
            </span>
          ))}
          {people.length > max && (
            <span className={"flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-[11px] font-bold ring-2 " + (tone === "dark" ? "ring-pine" : "ring-cream")}>+{people.length - max}</span>
          )}
        </span>
      )}
      <span className={"text-sm " + (tone === "dark" ? "text-cream/85" : "text-pine")}>{whoLine(people)}</span>
    </div>
  );
}

/** Poll who's in (every 20 seconds while the page is visible). query: "token=…" or "card=…". */
export function useWhosIn(query: string | null, enabled = true): WhoPerson[] | null {
  const [people, setPeople] = useState<WhoPerson[] | null>(null);
  useEffect(() => {
    if (!query || !enabled) return;
    let live = true;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const r = await fetch("/api/live/whos-in?" + query, { cache: "no-store" });
        if (!r.ok) return;
        const j = (await r.json()) as { people?: WhoPerson[]; configured?: boolean };
        if (live && j.configured !== false) setPeople(j.people ?? []);
      } catch {
        /* best effort */
      }
    };
    void load();
    const t = window.setInterval(load, 20_000);
    return () => {
      live = false;
      window.clearInterval(t);
    };
  }, [query, enabled]);
  return people;
}

/**
 * v6.11 a small celebration when the host starts a moment ("Gift exchange is starting!").
 * v6.22: quiet (Celebration of Life): just the calm notice, no burst and no gift emoji.
 */
export function MomentCelebration({ label, quiet = false }: { label: string; quiet?: boolean }) {
  const colors = ["#f4c95d", "#e2665b", "#8fd3b6", "#fff4d6"];
  return (
    <div className="pointer-events-none absolute inset-0 z-[60] flex items-start justify-center pt-24" role="status" aria-live="polite" data-testid="moment-celebration">
      {!quiet && (
      <div className="moment-burst" aria-hidden="true">
        {Array.from({ length: 36 }, (_, i) => {
          const a = (i / 36) * Math.PI * 2;
          const r = 140 + (i % 5) * 30;
          return (
            <span
              key={i}
              style={{ background: colors[i % 4], "--i": i, "--x": Math.cos(a) * r + "px", "--y": Math.sin(a) * r + "px", "--r": i * 40 + "deg" } as React.CSSProperties}
            />
          );
        })}
      </div>
      )}
      <p className="arrive-toast rounded-full bg-cream px-6 py-3 font-display text-2xl font-semibold text-pine shadow-lift ring-2 ring-gold">
        {quiet ? label + " is starting" : "🎁 " + label + " is starting!"}
      </p>
    </div>
  );
}
