"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { LogoMark } from "@/components/logo";
import { OpeningEffect, playOpeningSound, prefersReducedMotion } from "@/components/opening-effect";
import { categoryOf, type EffectId, type EffectIntensity } from "@/lib/occasions";

/**
 * closed → open (seal pops, flap swings back in 3D)
 *        → rise (the real card slides up out of the pocket, fully rendered)
 *        → settle (envelope drops away while the rest of the card is revealed)
 *        → done (envelope removed; card is interactive)
 * Styling lives in app/globals.css (.env-*). Reduced motion skips straight to "done".
 */
type Phase = "closed" | "open" | "rise" | "settle" | "done";

const OPEN_MS = 700;
const RISE_MS = 1050;
const SETTLE_MS = 850;

export function EnvelopeReveal({
  recipientName,
  hostName,
  category = "christmas",
  headline = null,
  effect = "none",
  intensity = "medium",
  sound = false,
  startOpen = false,
  children,
}: {
  recipientName: string;
  hostName: string | null;
  category?: string;
  /** "Maya's 7th birthday" (birthday cards). */
  headline?: string | null;
  effect?: EffectId;
  intensity?: EffectIntensity;
  sound?: boolean;
  /** v6.24: show the invitation already open (the walkthrough uses this when Back returns to it). */
  startOpen?: boolean;
  children: ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>(startOpen ? "done" : "closed");
  const [play, setPlay] = useState(0);
  const cat = categoryOf(category);
  const themed = cat.id !== "christmas";
  const themeStyle = themed
    ? ({ "--env-paper": cat.theme.envelope, "--env-edge": cat.theme.envelopeEdge, "--env-seal": cat.theme.seal } as CSSProperties)
    : undefined;
  const [settleHeight, setSettleHeight] = useState<number | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((id) => window.clearTimeout(id));
  }, []);

  function later(ms: number, fn: () => void) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  function openEnvelope() {
    if (phase !== "closed") return;
    if (prefersReducedMotion()) {
      setPhase("done");
      return;
    }
    setPhase("open");
    // The celebration starts as the seal pops; sound only because the guest just tapped.
    later(260, () => setPlay((n) => n + 1));
    if (sound && effect !== "none") later(220, () => playOpeningSound(effect));
    later(OPEN_MS, () => {
      setPhase("rise");
      later(RISE_MS, () => {
        setSettleHeight(cardRef.current?.offsetHeight ?? null);
        setPhase("settle");
        later(SETTLE_MS, () => {
          setPhase("done");
          setSettleHeight(null);
        });
      });
    });
  }

  const done = phase === "done";

  return (
    <div className="env-stage w-full max-w-[34rem]" data-phase={phase} data-themed={themed || undefined} style={themeStyle}>
      <OpeningEffect effect={effect} intensity={intensity} playKey={play} origin={{ x: 0.5, y: 0.45 }} />
      <div
        className="env-viewport"
        style={phase === "settle" && settleHeight ? { height: settleHeight } : undefined}
      >
        {!done && (
          <div className="env-caption" aria-hidden={phase !== "closed"}>
            <p className="text-[11px] font-semibold tracking-[0.32em] uppercase" style={{ color: themed ? cat.theme.accent : undefined }}>
              <span className={themed ? "" : "text-gold-300"}>{headline ?? "Special delivery"}</span>
            </p>
            <p className={`font-display text-2xl sm:text-3xl ${themed && cat.id !== "new_year" && cat.id !== "hanukkah" ? "text-pine" : "text-cream"}`}>
              {hostName ? `${hostName} has sent you an invitation` : "You have an invitation"}
            </p>
          </div>
        )}

        {!done && (
          <>
            <div className="env-layer env-back" aria-hidden="true">
              {/* inner lining */}
              <div className="absolute inset-[3%] rounded-[1.5cqw] bg-[repeating-linear-gradient(135deg,rgb(26_58_42/0.08)_0_6px,transparent_6px_14px)]" />
            </div>
            <div className="env-layer env-flap" aria-hidden="true" />
          </>
        )}

        {/* The real invitation, fully rendered, rising out of the pocket. */}
        <div
          ref={cardRef}
          className="env-card"
          inert={!done}
          aria-hidden={!done}
        >
          {children}
        </div>

        {!done && (
          <>
            <div className="env-layer env-front" aria-hidden="true">
              <div className="env-front-paper">
                <svg
                  viewBox="0 0 300 200"
                  preserveAspectRatio="none"
                  className="absolute inset-0 h-full w-full"
                >
                  <path d="M0 0 L150 112 L300 0" fill="none" stroke="rgb(92 74 8 / 0.35)" strokeWidth="1.5" />
                  <path d="M0 200 L150 112 L300 200" fill="none" stroke="rgb(92 74 8 / 0.16)" strokeWidth="1.2" />
                </svg>
                <div className="absolute inset-x-[8%] bottom-[9%] text-center">
                  <p className="text-[2.4cqw] font-semibold tracking-[0.32em] text-muted uppercase">For</p>
                  <p className="truncate font-script text-[8.5cqw] leading-[1.15] text-pine">
                    {recipientName}
                  </p>
                </div>
              </div>
            </div>
            <div className="env-seal" aria-hidden="true">
              {themed ? (
                <span className="font-display text-[min(7cqw,34px)] leading-none drop-shadow" style={{ color: cat.theme.sealText }}>
                  {cat.sealGlyph}
                </span>
              ) : (
                <LogoMark className="h-[62%] w-[62%] drop-shadow" />
              )}
            </div>
            <button
              type="button"
              className="env-hit"
              onClick={openEnvelope}
              disabled={phase !== "closed"}
              aria-label={`Open the invitation addressed to ${recipientName}`}
            />
          </>
        )}
      </div>

      {phase === "closed" && (
        <p className={`mt-8 text-center text-sm motion-safe:animate-pulse ${themed && cat.id !== "new_year" && cat.id !== "hanukkah" ? "text-pine/80" : "text-cream/80"}`}>
          Tap the envelope to open
        </p>
      )}
    </div>
  );
}
