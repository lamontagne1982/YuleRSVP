import { Scene, Stars, sprinkle, type SceneProps } from "./shared";

/**
 * v6.7 Family tree: a hand-drawn tree whose branches carry paper-lantern leaves
 * in cream, gold and terracotta, on a deep forest dusk. One lantern per branch
 * of the family; a long table of little figures gathers underneath.
 */
export function FamilyTreeArt({ className }: SceneProps) {
  const lanterns: { x: number; y: number; c: string }[] = [
    { x: 58, y: 62, c: "#f6ecd6" },
    { x: 80, y: 44, c: "#c9a227" },
    { x: 104, y: 34, c: "#9a4a22" },
    { x: 128, y: 42, c: "#f6ecd6" },
    { x: 148, y: 60, c: "#c9a227" },
    { x: 46, y: 88, c: "#9a4a22" },
    { x: 72, y: 76, c: "#f6ecd6" },
    { x: 100, y: 62, c: "#c9a227" },
    { x: 126, y: 72, c: "#9a4a22" },
    { x: 154, y: 88, c: "#f6ecd6" },
    { x: 86, y: 98, c: "#c9a227" },
    { x: 116, y: 96, c: "#f6ecd6" },
  ];
  return (
    <Scene label="A family tree hung with paper lanterns in cream, gold and terracotta, with the family gathered at a long table underneath" className={className}>
      <defs>
        <linearGradient id="dz-ft-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#16251b" />
          <stop offset="1" stopColor="#3d5a3a" />
        </linearGradient>
        <radialGradient id="dz-ft-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe6a6" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffe6a6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-ft-bg)" />
      <Stars n={16} seed={211} h={60} />
      {/* hill */}
      <path d="M0 160 Q100 138 200 160 V200 H0 Z" fill="#2d4a35" />
      {/* trunk and branches (hand-drawn strokes) */}
      <g stroke="#5a3a24" strokeLinecap="round" fill="none">
        <path d="M100 160 C98 140 102 124 100 108" strokeWidth="9" />
        <path d="M100 118 C88 108 76 100 58 64" strokeWidth="4" />
        <path d="M100 116 C112 106 126 96 148 62" strokeWidth="4" />
        <path d="M100 108 C98 90 102 70 104 36" strokeWidth="4" />
        <path d="M86 104 C74 98 60 94 46 88" strokeWidth="3" />
        <path d="M114 104 C128 98 142 94 154 88" strokeWidth="3" />
        <path d="M80 94 C82 80 80 60 80 44" strokeWidth="2.5" />
        <path d="M120 92 C124 76 126 58 128 42" strokeWidth="2.5" />
        <path d="M100 100 C92 98 88 98 86 98 M100 100 C108 98 112 98 116 96" strokeWidth="2" />
      </g>
      {/* soft leaves */}
      <g fill="#4f7a4a" opacity="0.55">
        {sprinkle(26, 37, { x: 40, y: 30, w: 120, h: 76 }).map((p, i) => (
          <ellipse key={i} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} rx={(3 + p.r * 3).toFixed(1)} ry={(1.8 + p.r * 1.6).toFixed(1)} transform={`rotate(${Math.round(p.r * 160 - 80)} ${p.x.toFixed(1)} ${p.y.toFixed(1)})`} />
        ))}
      </g>
      {/* lanterns */}
      {lanterns.map((l, i) => (
        <g key={i} transform={`translate(${l.x} ${l.y})`}>
          <circle r="11" fill="url(#dz-ft-glow)" />
          <line x1="0" y1="-9" x2="0" y2="-5" stroke="#2a2016" strokeWidth="0.8" />
          <rect x="-2.2" y="-6" width="4.4" height="1.8" rx="0.6" fill="#2a2016" />
          <ellipse cx="0" cy="0" rx="4.6" ry="5.6" fill={l.c} stroke="#2a2016" strokeOpacity="0.35" strokeWidth="0.6" />
          <path d="M-3.6 -2 Q0 -3.4 3.6 -2 M-4.4 1 Q0 2.4 4.4 1" stroke="#2a2016" strokeOpacity="0.3" strokeWidth="0.5" fill="none" />
          <rect x="-1.8" y="5" width="3.6" height="1.4" rx="0.5" fill="#2a2016" />
        </g>
      ))}
      {/* long table and the family */}
      <rect x="34" y="170" width="132" height="6" rx="2" fill="#f6ecd6" />
      <rect x="42" y="176" width="4" height="16" fill="#5a3a24" />
      <rect x="154" y="176" width="4" height="16" fill="#5a3a24" />
      {[46, 62, 78, 94, 110, 126, 142, 158].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy={i % 2 ? 158 : 160} r={i % 3 === 0 ? 3.4 : 4} fill={["#9a4a22", "#f6ecd6", "#c9a227", "#e9d7b0"][i % 4]} />
          <path d={`M${x - 5} 170 Q${x} ${i % 2 ? 160 : 162} ${x + 5} 170 Z`} fill={["#c9a227", "#9a4a22", "#f6ecd6", "#7d9c6c"][i % 4]} />
        </g>
      ))}
      <g fill="#ffe6a6">
        <circle cx="70" cy="168" r="1.2" />
        <circle cx="100" cy="168" r="1.2" />
        <circle cx="130" cy="168" r="1.2" />
      </g>
    </Scene>
  );
}
