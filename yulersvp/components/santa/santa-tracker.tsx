"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Snowfall } from "@/components/snowfall";
import { createClock, type SantaClock, type TrackerParams } from "@/lib/santa/clock";
import { useSantaSnapshot } from "@/lib/santa/use-santa";
import { CountdownBanner, LiveBadge, TrackerHud, ViewControls } from "./tracker-hud";
import { TrackerLoading } from "./tracker-loading";

// Heavy pieces load on demand, client-only, in their own chunks.
const GlobeScene = dynamic(() => import("./globe-scene"), { ssr: false });
const FlatMap = dynamic(() => import("./flat-map"), { ssr: false });

export type SantaTrackerProps = {
  backHref: string;
  backLabel: string;
  params: TrackerParams & { view?: string; cam?: string; motion?: string };
};

type View = "globe" | "map";

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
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

export function SantaTracker({ backHref, backLabel, params }: SantaTrackerProps) {
  // This component is loaded client-only (see santa-tracker-loader.tsx), so the
  // clock and device checks can initialise straight from the browser.
  const [clock] = useState<SantaClock>(() => createClock(params, performance.now(), Date.now()));
  const [canGlobe, setCanGlobe] = useState(hasWebGL);
  const [view, setView] = useState<View>(() =>
    params.view === "map" || params.view === "2d" || !hasWebGL() ? "map" : "globe",
  );
  const [systemReduced, setSystemReduced] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const reduced = params.motion === "reduce" || systemReduced;
  const [follow, setFollow] = useState(true);
  const [closeUp, setCloseUp] = useState(params.cam === "close");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setSystemReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const [insets, setInsets] = useState({ top: 0, bottom: 0 });
  const snap = useSantaSnapshot(clock, reduced ? 1 : 10);
  const hasHud = Boolean(snap);
  const headerRef = useRef<HTMLElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);

  // Keep the globe centred in the space between the header and the HUD.
  useEffect(() => {
    const measure = () => {
      const top = headerRef.current?.getBoundingClientRect().bottom ?? 0;
      const hudTop = hudRef.current?.getBoundingClientRect().top ?? window.innerHeight;
      const next = { top: Math.round(top - 24), bottom: Math.round(window.innerHeight - hudTop) };
      setInsets((prev) => (prev.top === next.top && prev.bottom === next.bottom ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (headerRef.current) ro.observe(headerRef.current);
    if (hudRef.current) ro.observe(hudRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [hasHud]);

  const onReady = useCallback(() => setReady(true), []);
  const toGlobe = useCallback(() => {
    setReady(false);
    setView("globe");
  }, []);
  const toMap = useCallback(() => {
    setReady(false);
    setView("map");
  }, []);
  const onSceneError = useCallback(() => {
    setCanGlobe(false);
    setView("map");
  }, []);

  const controls = (
    <ViewControls
      view={view}
      canGlobe={canGlobe}
      follow={follow}
      closeUp={closeUp}
      onFollow={() => setFollow((f) => !f)}
      onCloseUp={() => {
        setFollow(true);
        setCloseUp((c) => !c);
      }}
      onGlobe={toGlobe}
      onMap={toMap}
    />
  );

  return (
    <div className="santa-root fixed inset-0 overflow-hidden text-cream">
      {view === "globe" && (
        <SceneBoundary onError={onSceneError}>
          <GlobeScene
            insets={insets}
            labelRef={labelRef}
            clock={clock}
            reducedMotion={reduced}
            follow={follow}
            closeUp={closeUp}
            onFollowChange={setFollow}
            onCloseUpChange={setCloseUp}
            onReady={onReady}
          />
        </SceneBoundary>
      )}
      {view === "globe" && (
        <div
          ref={labelRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 z-10 opacity-0 transition-opacity duration-300"
        >
          <div className="-translate-x-1/2 -translate-y-[calc(100%+22px)]">
            <div className="flex items-center gap-1.5 rounded-full border border-gold-300/50 bg-pine-950/75 py-1 pr-2.5 pl-1.5 text-xs font-semibold whitespace-nowrap text-cream shadow-[0_6px_20px_-6px_rgba(0,0,0,0.8)] backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#ff4b3e] shadow-[0_0_8px_2px_rgba(255,75,62,0.8)]" />
              Santa
            </div>
            <div className="mx-auto h-3 w-px bg-gradient-to-b from-gold-300/70 to-transparent" />
          </div>
        </div>
      )}
      {view === "map" && <FlatMap clock={clock} reducedMotion={reduced} onReady={onReady} insets={insets} />}

      {!reduced && <Snowfall count={30} className="z-10 opacity-70" />}

      <div
        className={`pointer-events-none transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}
        aria-hidden={ready}
      >
        <TrackerLoading message={view === "map" ? "Unfolding the map…" : "Harnessing the reindeer…"} />
      </div>

      {/* Top bar */}
      <header ref={headerRef} className="santa-topbar pointer-events-none absolute inset-x-0 top-0 z-30 px-4 pt-[max(env(safe-area-inset-top),0.9rem)] pb-10 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <Link href="/" className="pointer-events-auto rounded-full" aria-label="YuleRSVP home">
            <Logo tone="light" size="sm" />
          </Link>
          <Link
            href={backHref}
            className="btn btn-sm btn-outline-light pointer-events-auto bg-pine-950/40 backdrop-blur-md"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            {backLabel}
          </Link>
        </div>
        <div className="mx-auto mt-3 flex max-w-7xl flex-col items-center gap-2 text-center sm:mt-1">
          <h1 className="font-display text-[1.65rem] leading-none font-semibold tracking-tight text-cream drop-shadow sm:text-4xl">
            Santa Tracker
          </h1>
          {snap && (
            clock.mode === "demo" ? (
              <CountdownBanner wall={snap.wall} target={clock.nextTakeoff(snap.wall)} />
            ) : (
              <LiveBadge santa={snap.santa} simulated={clock.simulated} />
            )
          )}
        </div>
      </header>

      {snap && (
        <>
          <div className="absolute top-1/2 right-6 z-30 hidden -translate-y-1/2 sm:block">{controls}</div>
          <div ref={hudRef} className="absolute inset-x-0 bottom-0 z-30">
            <TrackerHud clock={clock} snap={snap} reduced={reduced}>
              {controls}
            </TrackerHud>
          </div>
        </>
      )}
    </div>
  );
}
