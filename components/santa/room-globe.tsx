"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { clockFarSide, type SantaClock } from "@/lib/santa/clock";
import { useSantaSnapshot } from "@/lib/santa/use-santa";

const GlobeScene = dynamic(() => import("./globe-scene"), { ssr: false });
const FlatMap = dynamic(() => import("./flat-map"), { ssr: false });

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

class Boundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * v6.12 Where's Santa in the video room and the tour: the 3D globe (Earth, the sleigh team
 * and its trail, the gift counter climbing as each city is visited), with Santa over the far
 * side of the Earth from the party. Falls back to the flat map without WebGL.
 */
export function RoomGlobe({ timeZone = null, clock: given = null, className = "", onState, tracker = "santa" }: { timeZone?: string | null; clock?: SantaClock | null; className?: string; onState?: (s: { city: string; country: string; next: string | null; gifts: number } | null) => void; tracker?: "santa" | "bunny" }) {
  const bunny = tracker === "bunny";
  const [own, setClock] = useState<SantaClock | null>(null);
  const clock = given ?? own;
  const [globe, setGlobe] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [follow, setFollow] = useState(true);
  const [closeUp, setCloseUp] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (!given) setClock(clockFarSide(Date.now(), performance.now(), timeZone, null, { noLive: bunny }));
      setGlobe(hasWebGL());
      setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }, 0);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per zone
  }, [timeZone]);
  const snap = useSantaSnapshot(clock, reduced ? 1 : 4);
  const cb = useRef(onState);
  useEffect(() => {
    cb.current = onState;
  });
  const s = snap?.santa;
  const key = s ? s.over.city + "|" + Math.round(s.gifts / 1e6) : "";
  useEffect(() => {
    if (!s) return;
    cb.current?.({ city: s.over.city, country: s.over.country, next: s.next?.city ?? null, gifts: s.gifts });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- report when the place or the gift count (millions) changes
  }, [key]);
  return (
    <div className={"relative overflow-hidden bg-[#050c1a] " + className} data-testid="room-globe" data-tracker={tracker}>
      {clock && globe && (
        <Boundary onError={() => setGlobe(false)}>
          <GlobeScene
            insets={{ top: 0, bottom: 0 }}
            clock={clock}
            reducedMotion={reduced}
            follow={follow}
            closeUp={closeUp}
            onFollowChange={setFollow}
            onCloseUpChange={setCloseUp}
            onReady={() => setReady(true)}
            figure={tracker}
          />
        </Boundary>
      )}
      {clock && !globe && <FlatMap clock={clock} figure={tracker} reducedMotion={reduced} insets={{ top: 0, bottom: 0 }} onReady={() => setReady(true)} />}
      {!ready && <p className="absolute inset-0 flex items-center justify-center text-sm text-cream/70">{bunny ? "Filling the egg basket…" : "Harnessing the reindeer…"}</p>}
      {s && (
        <p className="pointer-events-none absolute top-2 left-2 rounded-full bg-black/50 px-3 py-1 text-xs font-semibold text-cream" data-testid="globe-gifts">
          {bunny ? "🥚 " + Math.round(s.gifts).toLocaleString() + " eggs delivered" : "🎁 " + Math.round(s.gifts).toLocaleString() + " gifts delivered"}
        </p>
      )}
    </div>
  );
}
