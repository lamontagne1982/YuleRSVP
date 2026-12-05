"use client";

import { useEffect, useState } from "react";
import type { SantaClock } from "./clock";
import { santaAt, type SantaState } from "./timeline";

export type Snapshot = { santa: SantaState; sim: number; wall: number };

/** Re-renders `hz` times a second with Santa's current state (null until mounted). */
export function useSantaSnapshot(clock: SantaClock | null, hz = 10): Snapshot | null {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  useEffect(() => {
    if (!clock) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last >= 1000 / hz) {
        last = now;
        const sim = clock.sim(now);
        setSnap({ santa: santaAt(clock.timeline, sim), sim, wall: clock.wall(now) });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clock, hz]);
  return snap;
}
