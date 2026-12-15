import type { ReactNode } from "react";

/** v6.22: small drawing helpers shared by the new designs. Plain SVG, safe on the server. */

/** Full-tile background: a vertical gradient (or a solid color when "to" is omitted). */
export function Bg({ id, from, to, mid }: { id: string; from: string; to?: string; mid?: string }) {
  if (!to) return <rect width="200" height="200" rx="16" fill={from} />;
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={from} />
          {mid && <stop offset="0.6" stopColor={mid} />}
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill={"url(#" + id + ")"} />
    </>
  );
}

/** A soft round glow (sun, moon, candlelight). */
export function Glow({ id, cx, cy, r, color, opacity = 0.55 }: { id: string; cx: number; cy: number; r: number; color: string; opacity?: number }) {
  return (
    <>
      <defs>
        <radialGradient id={id} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={color} stopOpacity={opacity} />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={"url(#" + id + ")"} />
    </>
  );
}

/** Thin inner border, like the poinsettia and gingerbread cards. */
export function Frame({ color = "#c9a227", opacity = 0.6 }: { color?: string; opacity?: number }) {
  return <rect x="10" y="10" width="180" height="180" rx="10" fill="none" stroke={color} strokeWidth="1.2" opacity={opacity} />;
}

/** A string of triangle flags hanging across the top. */
export function Bunting({ y = 18, sag = 16, colors, n = 9, x0 = -4, x1 = 204, size = 13 }: { y?: number; sag?: number; colors: string[]; n?: number; x0?: number; x1?: number; size?: number }) {
  const pts = Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    const x = x0 + (x1 - x0) * t;
    const yy = y + Math.sin(Math.PI * t) * sag;
    return { x, y: yy };
  });
  return (
    <g>
      <path d={"M" + x0 + " " + y + " Q100 " + (y + sag * 2) + " " + x1 + " " + y} stroke="#ffffff" strokeOpacity="0.8" strokeWidth="1.2" fill="none" />
      {pts.map((p, i) => (
        <path key={i} d={"M" + (p.x - size / 2).toFixed(1) + " " + (p.y - 1).toFixed(1) + " h" + size + " l" + (-size / 2) + " " + (size * 1.25).toFixed(1) + " z"} fill={colors[i % colors.length]} />
      ))}
    </g>
  );
}

/** A candle with a flame. (x, y) is the bottom center. */
export function Candle({ x, y, h, w = 8, color, lit = true, drip, flame }: { x: number; y: number; h: number; w?: number; color: string; lit?: boolean; drip?: string; flame?: number }) {
  return (
    <g>
      <rect x={x - w / 2} y={y - h} width={w} height={h} rx={w / 4} fill={color} />
      {drip && <path d={"M" + (x - w / 2) + " " + (y - h + 2) + " h" + w + " v3 q-" + w / 4 + " 4 -" + w / 2 + " 0 q-" + w / 4 + " 3 -" + w / 2 + " 0 z"} fill={drip} />}
      <rect x={x - 0.6} y={y - h - 3} width="1.2" height="3" fill="#3a2a20" />
      {lit && <Flame x={x} y={y - h - 2} s={flame ?? w / 8} />}
    </g>
  );
}

/** A small teardrop flame. (x, y) is its base. */
export function Flame({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      <ellipse cx="0" cy="-8" rx="9" ry="11" fill="#ffd66b" opacity="0.18" />
      <path d="M0 0 C-5 -3 -5 -9 0 -16 C5 -9 5 -3 0 0 Z" fill="#ffb63b" />
      <path d="M0 -1 C-2.5 -3 -2.5 -7 0 -11 C2.5 -7 2.5 -3 0 -1 Z" fill="#fff1b8" />
    </g>
  );
}

/** A simple flower: round petals around a center. */
export function Flower({ x, y, r = 10, petals = 6, color, center = "#f2c14e", rot = 0 }: { x: number; y: number; r?: number; petals?: number; color: string; center?: string; rot?: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ") rotate(" + rot + ")"}>
      {Array.from({ length: petals }, (_, i) => (
        <ellipse key={i} cx="0" cy={-r * 0.62} rx={r * 0.42} ry={r * 0.62} fill={color} transform={"rotate(" + (i * 360) / petals + ")"} />
      ))}
      <circle r={r * 0.34} fill={center} />
    </g>
  );
}

/** A leaf pointing up from (x, y). */
export function Leaf({ x, y, len = 18, w = 7, rot = 0, color = "#3f7a4a" }: { x: number; y: number; len?: number; w?: number; rot?: number; color?: string }) {
  return (
    <path
      transform={"translate(" + x + " " + y + ") rotate(" + rot + ")"}
      d={"M0 0 C" + w + " " + -len * 0.3 + " " + w + " " + -len * 0.75 + " 0 " + -len + " C" + -w + " " + -len * 0.75 + " " + -w + " " + -len * 0.3 + " 0 0 Z"}
      fill={color}
    />
  );
}

/** Heart centered on (x, y), about 2r wide. */
export function Heart({ x, y, r = 10, color }: { x: number; y: number; r?: number; color: string }) {
  return (
    <path
      transform={"translate(" + x + " " + y + ") scale(" + r / 10 + ")"}
      d="M0 8 C-12 0 -14 -8 -8 -11 C-4 -13 -1 -11 0 -8 C1 -11 4 -13 8 -11 C14 -8 12 0 0 8 Z"
      fill={color}
    />
  );
}

/** Rolling ground across the bottom. */
export function Ground({ y = 160, color, back }: { y?: number; color: string; back?: string }) {
  return (
    <g>
      {back && <path d={"M0 " + (y - 8) + " Q50 " + (y - 26) + " 100 " + (y - 12) + " T200 " + (y - 16) + " V200 H0 Z"} fill={back} />}
      <path d={"M0 " + y + " Q60 " + (y - 14) + " 120 " + (y - 2) + " T200 " + (y - 6) + " V200 H0 Z"} fill={color} />
    </g>
  );
}

/** A clip to the rounded tile, for scenes whose shapes reach the edge. */
export function Clip({ id, children }: { id: string; children: ReactNode }) {
  return (
    <>
      <defs>
        <clipPath id={id}>
          <rect width="200" height="200" rx="16" />
        </clipPath>
      </defs>
      <g clipPath={"url(#" + id + ")"}>{children}</g>
    </>
  );
}
