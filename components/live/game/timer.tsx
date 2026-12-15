"use client";

import { useEffect, useRef } from "react";
import type { TimerLook } from "@/lib/game/themes";

/**
 * The clock: a ribbon (or candle, diya, sparkler, lanterns) that runs out. Drawn with requestAnimationFrame
 * into CSS variables, so the room doesn't re-render ten times a second. The last 5 seconds turn the accent color.
 */
export function GameTimer({
  endsAt,
  total,
  look,
  accent,
  paused = false,
  pausedLeft = null,
  onSecond,
}: {
  /** When the clock runs out, in this device's time (ms). */
  endsAt: number | null;
  total: number;
  look: TimerLook;
  accent: string;
  paused?: boolean;
  pausedLeft?: number | null;
  onSecond?: (left: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const lastSecond = useRef<number | null>(null);
  const onSecondRef = useRef(onSecond);
  useEffect(() => {
    onSecondRef.current = onSecond;
  }, [onSecond]);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const el = ref.current;
      if (!el) return;
      const leftMs = paused ? (pausedLeft ?? total * 1000) : endsAt === null ? total * 1000 : Math.max(0, endsAt - Date.now());
      const f = Math.max(0, Math.min(1, leftMs / (total * 1000)));
      el.style.setProperty("--left", String(f));
      el.dataset.urgent = leftMs <= 5000 && leftMs > 0 ? "1" : "0";
      el.dataset.done = leftMs <= 0 ? "1" : "0";
      const s = Math.ceil(leftMs / 1000);
      if (s !== lastSecond.current) {
        lastSecond.current = s;
        onSecondRef.current?.(s);
        const label = el.querySelector("[data-left]");
        if (label) label.textContent = s + (s === 1 ? " second left" : " seconds left");
      }
      if (!paused && leftMs > 0) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [endsAt, total, paused, pausedLeft]);

  return (
    <div ref={ref} className={"game-timer game-timer-" + look} style={{ "--accent": accent } as React.CSSProperties} data-testid="game-timer">
      <div className="game-timer-track" aria-hidden="true">
        <div className="game-timer-fill" />
        {look === "lanterns" && (
          <div className="game-timer-lanterns">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} style={{ "--i": i } as React.CSSProperties} />
            ))}
          </div>
        )}
        <span className="game-timer-end" />
        {look === "ribbon" && <span className="game-timer-spool" />}
      </div>
      <span className="sr-only" data-left aria-live="off" />
    </div>
  );
}
