import type { ReactNode } from "react";

export type SceneProps = { className?: string; age?: number | null; name?: string | null };

/** 200×200 rounded scene frame shared by every design. */
export function Scene({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={label} className={className}>
      {children}
    </svg>
  );
}

/** Five-point star path centered on 0,0 with radius r. */
export function starPoints(r: number, inner = 0.42): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * inner;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(Math.cos(a) * rad).toFixed(2)},${(Math.sin(a) * rad).toFixed(2)}`);
  }
  return pts.join(" ");
}

/** Deterministic sprinkle of dots (snow, stars, confetti) so server and client render identically. */
export function sprinkle(n: number, seed: number, box = { x: 0, y: 0, w: 200, h: 200 }) {
  let s = seed;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  return Array.from({ length: n }, () => ({ x: box.x + rnd() * box.w, y: box.y + rnd() * box.h, r: rnd() }));
}

export function Snow({ n = 18, seed = 7, opacity = 0.85 }: { n?: number; seed?: number; opacity?: number }) {
  return (
    <g fill="#ffffff" opacity={opacity}>
      {sprinkle(n, seed).map((p, i) => (
        <circle key={i} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r={(0.8 + p.r * 1.6).toFixed(2)} />
      ))}
    </g>
  );
}

export function Stars({ n = 24, seed = 3, h = 120, color = "#fff6d6" }: { n?: number; seed?: number; h?: number; color?: string }) {
  return (
    <g fill={color}>
      {sprinkle(n, seed, { x: 0, y: 0, w: 200, h }).map((p, i) => (
        <circle key={i} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r={(0.4 + p.r * 1.1).toFixed(2)} opacity={(0.45 + p.r * 0.55).toFixed(2)} />
      ))}
    </g>
  );
}
