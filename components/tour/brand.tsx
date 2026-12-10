"use client";

import { useEffect, useRef } from "react";
import { LogoMark } from "@/components/logo";

/** v6.13 the brand line (REVIEW-v6.13.md lists the options). */
export const SLOGAN = "Invite. Gift. Gather.";
export const SLOGAN_SUB = "Free for guests. No app, no account. Together, even when apart.";

const SPARKS = Array.from({ length: 18 }, (_, i) => {
  // Fixed positions (no randomness, so it renders the same every time).
  const a = (i * 137.5 * Math.PI) / 180;
  const r = 38 + ((i * 29) % 46);
  return { x: 50 + Math.cos(a) * r * 0.9, y: 50 + Math.sin(a) * r * 0.55, d: (i % 6) * 0.11, s: 0.6 + ((i * 7) % 5) * 0.18 };
});

/**
 * v6.13 branded open and close for every tour and refresher. Opening: a title card of about
 * 2.4 s, before the scene-setter. Closing: a sparkle reveal of the wordmark and the line,
 * about 3.6 s, with the chime (the player plays it on the music bus). Both are skippable
 * (tap anywhere or Skip) and, with reduced motion, simply fade.
 */
export function BrandCard({ mode, onDone }: { mode: "intro" | "outro"; onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const ms = mode === "intro" ? 2400 : 3600;
    const id = window.setTimeout(() => done.current(), ms);
    const onKey = (e: KeyboardEvent) => (e.key === "Escape" || e.key === "Enter" || e.key === " ") && done.current();
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [mode]);
  return (
    <div
      className={"yt-brand fixed inset-0 z-[95] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-pine-950 px-6 text-center text-cream " + (mode === "outro" ? "yt-brand-outro" : "yt-brand-intro")}
      onClick={() => done.current()}
      data-testid={"brand-" + mode}
      role="dialog"
      aria-label={mode === "intro" ? "YuleRSVP" : "YuleRSVP. " + SLOGAN}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(201,162,39,0.22),transparent_60%)]" />
      {mode === "outro" && (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {SPARKS.map((p, i) => (
            <span key={i} className="yt-spark absolute" style={{ left: p.x + "%", top: p.y + "%", animationDelay: p.d + "s", transform: "scale(" + p.s + ")" }}>
              ✦
            </span>
          ))}
        </div>
      )}
      <div className="yt-brand-mark relative flex items-center gap-3">
        <LogoMark className="h-14 w-14 sm:h-16 sm:w-16" />
        <span className="yt-wordmark font-display text-5xl font-semibold tracking-tight sm:text-6xl">
          Yule<span className="text-gold-300">RSVP</span>
        </span>
      </div>
      <p className="yt-brand-line relative mt-4 font-display text-2xl text-gold-300 sm:text-3xl">{SLOGAN}</p>
      <p className="yt-brand-sub relative mt-2 max-w-md text-sm text-cream/75 sm:text-base">{mode === "intro" ? "A guided tour" : SLOGAN_SUB}</p>
      <button type="button" className="absolute right-4 bottom-4 rounded-full px-3 py-1.5 text-xs font-semibold text-cream/60 hover:bg-white/10 hover:text-cream" onClick={(e) => { e.stopPropagation(); done.current(); }} data-testid="brand-skip">
        Skip
      </button>
    </div>
  );
}
