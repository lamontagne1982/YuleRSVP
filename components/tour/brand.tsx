"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { TourBackLink } from "@/components/tour/back-link";
import { LogoMark } from "@/components/logo";
import { ShareDemoButton, WALKTHROUGH } from "@/components/tour/share-demo";

/** v6.13 the brand line (REVIEW-v6.13.md lists the options). */
export const SLOGAN = "Invite. Gift. Gather.";
export const SLOGAN_SUB = "Free for guests. No app, no account. Together, even when apart.";

/** v6.15 timeline of the closing (ms): the sweep runs 300-1900, the chime's last note lands at the peak, the choices appear after the hold. */
export const OUTRO = { sweepStart: 300, chimeAt: 1400, peak: 1900, slogan: 2300, choices: 7300 } as const;

// Fixed positions (no randomness, so it renders the same every time).
const rand = (i: number, k: number) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
const STARS = Array.from({ length: 44 }, (_, i) => ({ x: rand(i, 1) * 100, y: rand(i, 2) * 100, d: rand(i, 3) * 3, s: 0.5 + rand(i, 4) * 1.1, big: i % 7 === 0 }));
/** Glitter laid along the wordmark: each piece lights up as the sweep passes its x, then drifts down and fades. */
const GLITTER = Array.from({ length: 34 }, (_, i) => {
  const x = (i / 33) * 100;
  return { x, y: -30 + rand(i, 5) * 150, dx: (rand(i, 6) - 0.5) * 40, dy: 18 + rand(i, 7) * 52, s: 0.45 + rand(i, 8) * 0.9, c: i % 3 === 0 ? "#fff6cf" : i % 3 === 1 ? "#f2c14e" : "#ffe08a", delay: (x / 100) * 1.6 };
});
const RAYS = Array.from({ length: 14 }, (_, i) => ({ a: (360 / 14) * i + (i % 2) * 6, d: 70 + (i % 3) * 38 }));

/**
 * Branded open and close for every tour and refresher.
 * - intro: a title card of about 2.4 s (logo, wordmark, a quick sparkle sweep, the line), skippable.
 * - outro (v6.15): a wide, magical close. The YuleRSVP logo and wordmark are revealed by a sweeping spark and a trail of
 *   glitter, twinkling stars fill the screen, the chime's peak lands on the logo sparkle (a burst of stars), then "Invite. Gift.
 *   Gather." and the sub-line, held for about five seconds, ending on Replay / Done. Skip is there the whole time.
 * Reduced motion: no animation; everything is simply shown, with the choices right away.
 */
export function BrandCard({ mode, onDone, onReplay, onChime, onChimeStop, signedIn = true, share }: { mode: "intro" | "outro"; onDone: () => void; onReplay?: () => void; onChime?: () => void; onChimeStop?: () => void; signedIn?: boolean; share?: { slug: string; title: string } }) {
  const done = useRef(onDone);
  const chime = useRef(onChime);
  const chimeStop = useRef(onChimeStop);
  useEffect(() => {
    done.current = onDone;
    chime.current = onChime;
    chimeStop.current = onChimeStop;
  });
  const [choices, setChoices] = useState(false);
  const [burst, setBurst] = useState(false);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers: number[] = [];
    if (mode === "intro") timers.push(window.setTimeout(() => done.current(), 2400));
    else {
      timers.push(window.setTimeout(() => chime.current?.(), reduced ? 0 : OUTRO.chimeAt));
      timers.push(window.setTimeout(() => setBurst(true), reduced ? 0 : OUTRO.peak));
      timers.push(window.setTimeout(() => setChoices(true), reduced ? 0 : OUTRO.choices));
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || (mode === "intro" && (e.key === "Enter" || e.key === " "))) done.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("keydown", onKey);
      // v6.19: leaving the close (Done, Replay, Escape, or the tour closing) stops the recorded chime.
      if (mode === "outro") chimeStop.current?.();
    };
  }, [mode]);
  const outro = mode === "outro";
  return (
    <div
      className={"yt-brand fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-hidden bg-pine-950 px-6 text-center text-cream " + (outro ? "yt-brand-outro" : "yt-brand-intro")}
      onClick={() => !outro && done.current()}
      data-testid={"brand-" + mode}
      role="dialog"
      aria-label={outro ? "YuleRSVP. " + SLOGAN : "YuleRSVP"}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(201,162,39,0.26),transparent_62%),radial-gradient(ellipse_at_bottom,rgba(122,31,31,0.25),transparent_60%)]" />
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {STARS.slice(0, outro ? STARS.length : 14).map((p, i) => (
          <span key={i} className={"yt-twinkle absolute " + (p.big ? "yt-twinkle-big" : "")} style={{ left: p.x + "%", top: p.y + "%", animationDelay: p.d + "s", fontSize: (p.big ? 22 : 11) * p.s + "px" }}>
            ✦
          </span>
        ))}
      </div>
      {outro && burst && (
        <div className="pointer-events-none absolute top-1/2 left-1/2" aria-hidden="true" data-testid="brand-burst">
          <span className="yt-flash" />
          {RAYS.map((r, i) => (
            <span key={i} className="yt-ray absolute" style={{ ["--a" as string]: r.a + "deg", ["--d" as string]: r.d * 2.2 + "px", animationDelay: (i % 4) * 0.04 + "s" }}>
              ✦
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <div className="yt-reveal relative flex items-center justify-center gap-3" data-testid="brand-mark">
          <LogoMark className="yt-logo h-16 w-16 sm:h-20 sm:w-20" />
          <span className="font-display text-5xl font-semibold tracking-tight sm:text-7xl">
            <span className="yt-word yt-word-cream">Yule</span>
            <span className="yt-word yt-word-gold">RSVP</span>
          </span>
        </div>
        <span className="yt-wand pointer-events-none absolute -top-[18%] -bottom-[18%] w-0.5" aria-hidden="true">
          <i className="yt-wand-star">✦</i>
        </span>
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {GLITTER.map((g, i) => (
            <span
              key={i}
              className="yt-glitter absolute"
              style={{ left: g.x + "%", top: g.y + "%", color: g.c, fontSize: 16 * g.s + "px", animationDelay: g.delay + "s", ["--dx" as string]: g.dx + "px", ["--dy" as string]: g.dy + "px" }}
            >
              ✦
            </span>
          ))}
        </div>
      </div>
      <p className="yt-brand-line relative mt-6 font-display text-3xl text-gold-300 sm:text-5xl" data-testid="brand-slogan">
        {SLOGAN.split(" ").map((w, i) => (
          <span key={w} className="yt-slogan-word inline-block" style={{ animationDelay: (outro ? OUTRO.slogan / 1000 : 0.55) + i * 0.32 + "s" }}>
            {w}
            {i < 2 ? "\u00a0" : ""}
          </span>
        ))}
      </p>
      <p className="yt-brand-sub relative mt-3 max-w-md text-sm text-cream/80 sm:text-lg">{outro ? SLOGAN_SUB : WALKTHROUGH.openerShort}</p>
      {outro && (
        <div className={"relative mt-9 flex min-h-11 items-center justify-center gap-3 transition-opacity duration-700 " + (choices ? "opacity-100" : "pointer-events-none opacity-0")} data-testid="brand-choices" aria-hidden={!choices}>
          <button type="button" className="btn btn-outline-light" onClick={() => (onReplay ? onReplay() : done.current())} tabIndex={choices ? 0 : -1} data-testid="brand-replay">
            Replay the tour
          </button>
          {signedIn ? (
            <button type="button" className="btn btn-gold" onClick={() => done.current()} tabIndex={choices ? 0 : -1} data-testid="brand-done">
              Done
            </button>
          ) : (
            <Link href="/login?mode=signup" className="btn btn-gold" tabIndex={choices ? 0 : -1} data-testid="brand-free-card">
              Make your free card
            </Link>
          )}
          <TourBackLink className="btn btn-outline-light" />
        </div>
      )}
      {outro && share && (
        <div className={"relative mt-4 flex items-center justify-center gap-2 transition-opacity duration-700 " + (choices ? "opacity-100" : "pointer-events-none opacity-0")} aria-hidden={!choices}>
          <ShareDemoButton slug={share.slug} title={share.title} testId="brand-share" />
          {!signedIn && (
            <button type="button" className="btn btn-sm btn-ghost-light" onClick={() => done.current()} tabIndex={choices ? 0 : -1} data-testid="brand-done">
              Back to the tour
            </button>
          )}
        </div>
      )}
      <button type="button" className="absolute right-4 bottom-4 rounded-full px-3 py-1.5 text-xs font-semibold text-cream/60 hover:bg-white/10 hover:text-cream" onClick={(e) => { e.stopPropagation(); done.current(); }} data-testid="brand-skip">
        {outro ? "Skip" : "Skip"}
      </button>
    </div>
  );
}
