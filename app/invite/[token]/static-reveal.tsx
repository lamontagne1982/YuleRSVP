"use client";

import { useEffect, useState, type ReactNode } from "react";
import { OpeningEffect } from "@/components/opening-effect";
import type { EffectId, EffectIntensity } from "@/lib/occasions";

/** "Straight to the card": the card rises in and the host's effect plays once (no sound without a tap). */
export function StaticReveal({ effect, intensity, children }: { effect: EffectId; intensity: EffectIntensity; children: ReactNode }) {
  const [play, setPlay] = useState(0);
  useEffect(() => {
    const id = window.setTimeout(() => setPlay(1), 350);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <div className="mt-4 w-full max-w-[32rem] motion-safe:animate-rise-in">
      <OpeningEffect effect={effect} intensity={intensity} playKey={play} />
      {children}
    </div>
  );
}
