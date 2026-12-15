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


/**
 * v6.22: Santa, drawn flat to match the scenes. Every Christmas design shows him.
 * Origin is between his boots; he is about 72 units tall at s=1.
 */
export function Santa({ x, y, s = 1, sack = false, wave = false }: { x: number; y: number; s?: number; sack?: boolean; wave?: boolean }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      {sack && (
        <g>
          <path d="M14 -4 C8 -4 8 -30 18 -36 C22 -42 32 -42 36 -36 C46 -30 46 -4 40 -4 Z" fill="#8a5a2b" />
          <path d="M20 -36 C24 -40 30 -40 34 -36" stroke="#5e3b18" strokeWidth="2" fill="none" />
        </g>
      )}
      <rect x="-12" y="-7" width="10" height="7" rx="3" fill="#1f1a17" />
      <rect x="2" y="-7" width="10" height="7" rx="3" fill="#1f1a17" />
      <rect x="-10" y="-18" width="20" height="12" fill="#b3262b" />
      <path d="M-15 -16 L-11 -44 H11 L15 -16 Z" fill="#c8302f" />
      <rect x="-15.5" y="-19" width="31" height="5" rx="2.5" fill="#f7f1e3" />
      <rect x="-2" y="-44" width="4" height="26" fill="#f7f1e3" />
      <rect x="-13" y="-29" width="26" height="4.5" fill="#1f1a17" />
      <rect x="-3.5" y="-29.8" width="7" height="6" rx="1" fill="none" stroke="#e3c04f" strokeWidth="1.6" />
      {wave ? (
        <g>
          <path d="M-12 -42 C-20 -40 -22 -32 -21 -24" stroke="#c8302f" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M11 -42 C18 -46 20 -54 21 -60" stroke="#c8302f" strokeWidth="7" strokeLinecap="round" fill="none" />
          <circle cx="-21" cy="-22" r="4" fill="#1f1a17" />
          <circle cx="21.5" cy="-62" r="4" fill="#1f1a17" />
          <rect x="17" y="-58.5" width="9" height="3" rx="1.5" fill="#f7f1e3" transform="rotate(-70 21.5 -57)" />
        </g>
      ) : (
        <g>
          <path d="M-12 -42 C-20 -40 -22 -32 -21 -24" stroke="#c8302f" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M12 -42 C20 -40 22 -32 21 -24" stroke="#c8302f" strokeWidth="7" strokeLinecap="round" fill="none" />
          <circle cx="-21" cy="-22" r="4" fill="#1f1a17" />
          <circle cx="21" cy="-22" r="4" fill="#1f1a17" />
        </g>
      )}
      <SantaHead x={0} y={-52} s={1} />
    </g>
  );
}

/** Santa's head, beard and hat. Centered on his nose; about 34 units tall at s=1. */
export function SantaHead({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      <path d="M-11 0 C-12 12 -6 19 0 20 C6 19 12 12 11 0 Z" fill="#f7f4ee" />
      <circle cx="0" cy="-2" r="8.5" fill="#f2c7a5" />
      <circle cx="-5" cy="0" r="2" fill="#e99a8a" opacity="0.7" />
      <circle cx="5" cy="0" r="2" fill="#e99a8a" opacity="0.7" />
      <circle cx="-3" cy="-4" r="1.1" fill="#2a1d18" />
      <circle cx="3" cy="-4" r="1.1" fill="#2a1d18" />
      <ellipse cx="-3.6" cy="2.4" rx="4.2" ry="2.2" fill="#ffffff" />
      <ellipse cx="3.6" cy="2.4" rx="4.2" ry="2.2" fill="#ffffff" />
      <circle cx="0" cy="0.6" r="1.8" fill="#de8f7c" />
      <path d="M-9.5 -7 C-8 -18 6 -22 13 -14 L10 -7 Z" fill="#c8302f" />
      <rect x="-10.5" y="-9.5" width="21" height="4.5" rx="2.2" fill="#f7f1e3" />
      <circle cx="14" cy="-13" r="3.2" fill="#f7f1e3" />
    </g>
  );
}

/** v6.22: the Easter Bunny, standing, for Easter designs. Origin at its feet, about 64 units tall at s=1. */
export function Bunny({ x, y, s = 1, basket = false }: { x: number; y: number; s?: number; basket?: boolean }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      <ellipse cx="-7" cy="-62" rx="4.5" ry="14" fill="#ffffff" stroke="#e6dccf" strokeWidth="1" transform="rotate(-10 -7 -50)" />
      <ellipse cx="7" cy="-62" rx="4.5" ry="14" fill="#ffffff" stroke="#e6dccf" strokeWidth="1" transform="rotate(10 7 -50)" />
      <ellipse cx="-7" cy="-62" rx="2" ry="10" fill="#f6c3cf" transform="rotate(-10 -7 -50)" />
      <ellipse cx="7" cy="-62" rx="2" ry="10" fill="#f6c3cf" transform="rotate(10 7 -50)" />
      <ellipse cx="0" cy="-18" rx="15" ry="18" fill="#ffffff" stroke="#e6dccf" strokeWidth="1" />
      <ellipse cx="0" cy="-14" rx="8" ry="11" fill="#fbf3ea" />
      <circle cx="0" cy="-42" r="12" fill="#ffffff" stroke="#e6dccf" strokeWidth="1" />
      <circle cx="-4.2" cy="-44" r="1.4" fill="#3a2e2a" />
      <circle cx="4.2" cy="-44" r="1.4" fill="#3a2e2a" />
      <path d="M-1.6 -39.5 h3.2 l-1.6 2 z" fill="#e88aa0" />
      <path d="M0 -37.5 q-2.5 2.5 -4.5 1 M0 -37.5 q2.5 2.5 4.5 1" stroke="#c9a9a0" strokeWidth="0.9" fill="none" />
      <circle cx="-7" cy="-39" r="2" fill="#f6c3cf" opacity="0.7" />
      <circle cx="7" cy="-39" r="2" fill="#f6c3cf" opacity="0.7" />
      <ellipse cx="-8" cy="-1" rx="7" ry="3.5" fill="#ffffff" stroke="#e6dccf" strokeWidth="1" />
      <ellipse cx="8" cy="-1" rx="7" ry="3.5" fill="#ffffff" stroke="#e6dccf" strokeWidth="1" />
      <path d="M-9 -30 q-6 6 -2 12" stroke="#e6dccf" strokeWidth="1" fill="none" />
      <rect x="-8" y="-31" width="16" height="3" rx="1.5" fill="#8a6bb8" />
      {basket && (
        <g transform="translate(17 -16)">
          <path d="M-9 -2 C-9 -14 9 -14 9 -2" stroke="#a5743f" strokeWidth="1.8" fill="none" />
          <ellipse cx="-4" cy="-3" rx="3" ry="4" fill="#f6c3cf" />
          <ellipse cx="2" cy="-4" rx="3" ry="4" fill="#bcd9f2" />
          <ellipse cx="6" cy="-2.5" rx="2.6" ry="3.6" fill="#f6dc8a" />
          <path d="M-10 -2 h20 l-3 10 h-14 z" fill="#c89458" />
          <path d="M-9 2 h18 M-8 5 h16" stroke="#a5743f" strokeWidth="0.8" />
        </g>
      )}
    </g>
  );
}

