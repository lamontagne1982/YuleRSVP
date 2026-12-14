import { Scene, Stars, type SceneProps } from "@/components/designs/shared";

/** v6.21: Ramadan and Eid designs. Crescent, lanterns, emerald and gold. */

function Lantern({ x, y, s = 1, id }: { x: number; y: number; s?: number; id: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <line x1="0" y1="-26" x2="0" y2="-12" stroke="#e3c976" strokeWidth="1.4" />
      <path d="M-5 -12 h10 l3 4 h-16 z" fill={`url(#${id})`} />
      <path d="M-8 -8 h16 l-2 24 h-12 z" fill={`url(#${id})`} stroke="#8a6516" strokeWidth="0.8" />
      <path d="M-6 -4 h12 v16 h-12 z" fill="#fff3c4" opacity="0.75" />
      <path d="M-7 16 h14 l-2 4 h-10 z" fill={`url(#${id})`} />
      <line x1="0" y1="20" x2="0" y2="26" stroke="#e3c976" strokeWidth="1.2" />
    </g>
  );
}

function Gold(id: string) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#f6dc8a" />
      <stop offset="1" stopColor="#b8892a" />
    </linearGradient>
  );
}

export function RamadanLanternsArt({ className }: SceneProps) {
  return (
    <Scene label="A golden crescent moon with hanging lanterns over an emerald night sky" className={className}>
      <defs>
        <linearGradient id="rm-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#062e24" />
          <stop offset="1" stopColor="#0f5a43" />
        </linearGradient>
        {Gold("rm-gold")}
        <radialGradient id="rm-glow" cx="0.5" cy="0.3" r="0.5">
          <stop offset="0" stopColor="#ffe7a3" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffe7a3" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#rm-bg)" />
      <Stars n={30} seed={17} h={150} color="#f6e7b8" />
      <rect width="200" height="200" rx="16" fill="url(#rm-glow)" />
      <path d="M118 24 a44 44 0 1 0 22 78 a36 36 0 1 1 -22 -78 z" fill="url(#rm-gold)" />
      <Lantern x={48} y={70} s={1.1} id="rm-gold" />
      <Lantern x={160} y={120} s={0.8} id="rm-gold" />
      <path d="M0 176 q50 -22 100 0 t100 0 v24 h-200 z" fill="#07382b" />
      <path d="M30 190 q10 -26 20 0 z M92 192 q12 -30 24 0 z M150 190 q10 -26 20 0 z" fill="#0a4636" stroke="#e3c976" strokeWidth="0.8" />
    </Scene>
  );
}

export function EidMoonArt({ className }: SceneProps) {
  return (
    <Scene label="A crescent moon above a mosque silhouette, emerald and gold, for Eid" className={className}>
      <defs>
        <linearGradient id="eid-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b3d2e" />
          <stop offset="1" stopColor="#14684d" />
        </linearGradient>
        {Gold("eid-gold")}
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#eid-bg)" />
      <Stars n={26} seed={55} h={120} color="#f6e7b8" />
      <path d="M112 22 a34 34 0 1 0 18 60 a28 28 0 1 1 -18 -60 z" fill="url(#eid-gold)" />
      <g fill="#05281f" stroke="#e3c976" strokeWidth="1">
        <path d="M60 186 v-40 q0 -30 40 -34 q40 4 40 34 v40 z" />
        <rect x="30" y="110" width="12" height="76" />
        <rect x="158" y="110" width="12" height="76" />
        <path d="M30 110 l6 -12 l6 12 z M158 110 l6 -12 l6 12 z" fill="url(#eid-gold)" />
      </g>
      <path d="M88 186 v-22 a12 12 0 0 1 24 0 v22 z" fill="#e3c976" opacity="0.85" />
      <rect x="0" y="186" width="200" height="14" fill="#05281f" />
    </Scene>
  );
}
