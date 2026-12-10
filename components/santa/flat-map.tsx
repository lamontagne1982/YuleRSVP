"use client";

import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { useEffect, useMemo, useState } from "react";
import type { SantaClock } from "@/lib/santa/clock";
import { santaAt, type SantaState } from "@/lib/santa/timeline";
import { borders, land } from "@/lib/santa/world";
import { SleighSprite } from "./sleigh-sprite";

const W = 1000;

/**
 * Low-power fallback (no WebGL, or the user picked "Map"): an illustrated
 * Natural Earth map with the same route, stops and sleigh.
 */
export default function FlatMap({
  clock,
  reducedMotion,
  onReady,
  insets = { top: 110, bottom: 200 },
  figure = "santa",
}: {
  /** v6.13: Santa's sleigh or the Easter Bunny. */
  figure?: "santa" | "bunny";
  clock: SantaClock;
  reducedMotion: boolean;
  onReady?: () => void;
  insets?: { top: number; bottom: number };
}) {
  const base = useMemo(() => {
    const projection = geoNaturalEarth1().fitWidth(W, { type: "Sphere" });
    const path = geoPath(projection);
    const [[, y0], [, y1]] = path.bounds({ type: "Sphere" });
    projection.translate([projection.translate()[0], projection.translate()[1] - y0 + 6]);
    const H = Math.ceil(y1 - y0 + 12);
    const tl = clock.timeline;
    const route: [number, number][] = [[0, 90], ...tl.stops.map((s) => [s.lng, s.lat] as [number, number]), [0, 90]];
    return {
      projection,
      H,
      sphere: path({ type: "Sphere" }) ?? "",
      graticule: path(geoGraticule10()) ?? "",
      land: path(land) ?? "",
      borders: path(borders) ?? "",
      route: path({ type: "LineString", coordinates: route }) ?? "",
      path,
      stops: tl.stops.map((s) => projection([s.lng, s.lat]) as [number, number]),
      yAt: (lat: number) => (projection([0, lat]) as [number, number])[1],
    };
  }, [clock]);

  const [santa, setSanta] = useState<SantaState | null>(null);
  const [viewport, setViewport] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const step = reducedMotion ? 2000 : 33;
    const tick = (now: number) => {
      if (now - last >= step) {
        last = now;
        setSanta(santaAt(clock.timeline, clock.sim(now)));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    onReady?.();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock, reducedMotion]);

  const tl = clock.timeline;
  let flown = "";
  let sleigh: { x: number; y: number; angle: number; flip: boolean } | null = null;
  if (santa) {
    const visited: [number, number][] = [[0, 90]];
    for (let i = 0; i <= santa.lastIndex; i++) visited.push([tl.stops[i].lng, tl.stops[i].lat]);
    const here: [number, number] =
      santa.phase === "preparing" || santa.phase === "home" ? [0, 84] : [santa.lng, santa.lat];
    visited.push(here);
    flown = santa.phase === "preparing" ? "" : base.path({ type: "LineString", coordinates: visited }) ?? "";
    const p = base.projection(here) as [number, number];
    const ahead = santa.next ? (base.projection([santa.next.lng, santa.next.lat]) as [number, number]) : p;
    const dx = ahead[0] - p[0];
    const dy = ahead[1] - p[1];
    const flip = dx < -0.5;
    let angle = (Math.atan2(dy, Math.abs(dx) || 1) * 180) / Math.PI;
    angle = Math.max(-28, Math.min(28, angle));
    sleigh = { x: p[0], y: p[1], angle: flip ? -angle : angle, flip };
  }

  const auroraY = base.yAt(72);

  // On tall screens, zoom into a window of the map that follows Santa.
  const freeAspect = viewport.w / Math.max(1, viewport.h - insets.top - insets.bottom - 16);
  const vw = Math.min(W, Math.max(W * 0.42, base.H * freeAspect));
  const cx = sleigh ? sleigh.x : W / 2;
  const vx = Math.max(0, Math.min(W - vw, cx - vw / 2));

  return (
    <div
      className="absolute inset-0 flex items-center justify-center overflow-hidden px-2 sm:px-24"
      style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }}
    >
      <svg
        viewBox={`${vx.toFixed(1)} 0 ${vw.toFixed(1)} ${base.H}`}
        className="h-full max-h-full w-full max-w-[1400px] drop-shadow-[0_30px_60px_rgba(0,0,0,0.5)]"
        role="img"
        aria-label="Map of Santa's route around the world"
        style={
          vw < W - 1
            ? {
                maskImage: "linear-gradient(to right, transparent, #000 7%, #000 93%, transparent)",
                WebkitMaskImage: "linear-gradient(to right, transparent, #000 7%, #000 93%, transparent)",
              }
            : undefined
        }
      >
        <defs>
          <radialGradient id="fm-ocean" cx="50%" cy="45%" r="70%">
            <stop offset="0" stopColor="#1a5390" />
            <stop offset="0.6" stopColor="#12396a" />
            <stop offset="1" stopColor="#0a2140" />
          </radialGradient>
          <linearGradient id="fm-land" x1="0" y1="0" x2="0" y2={base.H} gradientUnits="userSpaceOnUse">
            <stop offset={base.yAt(90) / base.H} stopColor="#f4f8fb" />
            <stop offset={base.yAt(64) / base.H} stopColor="#dfe9f0" />
            <stop offset={base.yAt(56) / base.H} stopColor="#5f9a7b" />
            <stop offset={base.yAt(40) / base.H} stopColor="#2f7352" />
            <stop offset={base.yAt(10) / base.H} stopColor="#4f8a4c" />
            <stop offset={base.yAt(-30) / base.H} stopColor="#3a7c4f" />
            <stop offset={base.yAt(-56) / base.H} stopColor="#5f9a7b" />
            <stop offset={base.yAt(-64) / base.H} stopColor="#dfe9f0" />
            <stop offset={base.yAt(-90) / base.H} stopColor="#f4f8fb" />
          </linearGradient>
          <linearGradient id="fm-aurora" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a467ff" stopOpacity="0" />
            <stop offset="0.45" stopColor="#8f6bff" stopOpacity="0.35" />
            <stop offset="1" stopColor="#3dffa0" stopOpacity="0.55" />
          </linearGradient>
          <filter id="fm-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="fm-soft">
            <feGaussianBlur stdDeviation="10" />
          </filter>
          <clipPath id="fm-clip">
            <path d={base.sphere} />
          </clipPath>
        </defs>

        <path d={base.sphere} fill="url(#fm-ocean)" />
        <g clipPath="url(#fm-clip)">
          <path d={base.graticule} fill="none" stroke="#bfe1ff" strokeOpacity="0.08" />
          <path d={base.land} fill="none" stroke="#7fd0ff" strokeOpacity="0.16" strokeWidth="7" strokeLinejoin="round" />
          <path d={base.land} fill="url(#fm-land)" />
          <path d={base.borders} fill="none" stroke="#fffbea" strokeOpacity="0.3" strokeWidth="0.6" />
          <path d={base.land} fill="none" stroke="#d2f5e1" strokeOpacity="0.7" strokeWidth="0.8" />
          {/* aurora */}
          <g filter="url(#fm-soft)" className="motion-safe:animate-[santa-aurora_6s_ease-in-out_infinite]">
            <rect x="0" y={auroraY - 34} width={W} height="40" fill="url(#fm-aurora)" />
          </g>
        </g>
        <path d={base.sphere} fill="none" stroke="#8fd0ff" strokeOpacity="0.35" strokeWidth="1.5" />

        {/* route */}
        <path d={base.route} fill="none" stroke="#cfe6ff" strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="3 5" />
        {flown && (
          <path d={flown} fill="none" stroke="#ffd36b" strokeWidth="1.6" strokeOpacity="0.9" strokeLinecap="round" strokeLinejoin="round" filter="url(#fm-glow)" />
        )}
        {base.stops.map(([x, y], i) => {
          const visited = santa ? i <= santa.lastIndex : false;
          const isNext = santa ? i === santa.lastIndex + 1 : false;
          return (
            <g key={i}>
              {isNext && (
                <circle cx={x} cy={y} r="7" fill="none" stroke="#ffd36b" strokeWidth="1.5" opacity="0.9">
                  {!reducedMotion && (
                    <animate attributeName="r" values="5;9;5" dur="1.6s" repeatCount="indefinite" />
                  )}
                </circle>
              )}
              <circle
                cx={x}
                cy={y}
                r={visited ? 2.6 : 1.8}
                fill={visited ? "#ffd36b" : "#e6f1ff"}
                opacity={visited ? 1 : 0.55}
                filter={visited ? "url(#fm-glow)" : undefined}
              />
            </g>
          );
        })}

        {sleigh && (
          <g transform={`translate(${sleigh.x} ${sleigh.y})`}>
            <circle r="26" fill="#ffd36b" opacity="0.18" filter="url(#fm-soft)" />
            <g transform={`rotate(${sleigh.angle}) scale(${sleigh.flip ? -1 : 1} 1)`}>
              {figure === "bunny" ? (
                <text x="0" y="14" textAnchor="middle" fontSize="40" aria-hidden="true">🐰</text>
              ) : (
                <g transform="translate(-65 -24)">
                  <SleighSprite animated={!reducedMotion} width={130} height={48} />
                </g>
              )}
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}
