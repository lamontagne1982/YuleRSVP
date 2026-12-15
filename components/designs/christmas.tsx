import { Santa, SantaHead, Scene, Snow, Stars, starPoints, type SceneProps } from "./shared";

export function WreathArt({ className }: SceneProps) {
  const leaves = Array.from({ length: 28 }, (_, i) => (i / 28) * Math.PI * 2);
  return (
    <Scene label="An evergreen wreath with red berries and a velvet bow on a green door" className={className}>
      <defs>
        <linearGradient id="dz-wreath-door" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24523d" />
          <stop offset="1" stopColor="#163a2a" />
        </linearGradient>
        <radialGradient id="dz-wreath-glow" cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#f6e3a1" stopOpacity="0.35" />
          <stop offset="1" stopColor="#f6e3a1" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-wreath-door)" />
      <g stroke="#0f2c20" strokeWidth="2" fill="none" opacity="0.55">
        <rect x="26" y="18" width="148" height="76" rx="6" />
        <rect x="26" y="106" width="148" height="80" rx="6" />
      </g>
      <rect width="200" height="200" rx="16" fill="url(#dz-wreath-glow)" />
      <path d="M100 8 L100 46" stroke="#a83232" strokeWidth="3" />
      <g transform="translate(100 104)">
        {leaves.map((a, i) => {
          const r = 50 + (i % 2) * 6;
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r;
          const deg = (a * 180) / Math.PI + 90;
          return (
            <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${deg.toFixed(1)})`}>
              <ellipse rx="9" ry="20" fill={i % 3 === 0 ? "#2f7a4f" : i % 3 === 1 ? "#23633f" : "#3a8c5c"} />
              <path d="M0 -18 L0 18" stroke="#1a4a30" strokeWidth="1" />
            </g>
          );
        })}
        {leaves.filter((_, i) => i % 3 === 0).map((a, i) => (
          <g key={`b${i}`}>
            <circle cx={(Math.cos(a + 0.2) * 46).toFixed(1)} cy={(Math.sin(a + 0.2) * 46).toFixed(1)} r="4.2" fill="#c0392b" />
            <circle cx={(Math.cos(a + 0.28) * 52).toFixed(1)} cy={(Math.sin(a + 0.28) * 52).toFixed(1)} r="3.4" fill="#e04a3a" />
            <circle cx={(Math.cos(a + 0.2) * 46 - 1.3).toFixed(1)} cy={(Math.sin(a + 0.2) * 46 - 1.3).toFixed(1)} r="1.1" fill="#fff" opacity="0.7" />
          </g>
        ))}
        {/* pine cones */}
        <ellipse cx="-38" cy="34" rx="6" ry="9" fill="#7a5233" transform="rotate(-30 -38 34)" />
        <ellipse cx="40" cy="30" rx="6" ry="9" fill="#7a5233" transform="rotate(35 40 30)" />
        {/* bow */}
        <g transform="translate(0 -52)">
          <path d="M0 0 C-22 -18 -34 -4 -26 8 C-18 18 -6 8 0 0 Z" fill="#b3262b" />
          <path d="M0 0 C22 -18 34 -4 26 8 C18 18 6 8 0 0 Z" fill="#b3262b" />
          <path d="M-2 2 L-16 34 L-8 30 L-4 38 Z" fill="#951d22" />
          <path d="M2 2 L16 34 L8 30 L4 38 Z" fill="#951d22" />
          <rect x="-6" y="-6" width="12" height="12" rx="4" fill="#d1343a" />
          <path d="M-20 -2 C-14 -8 -8 -6 -3 -2" stroke="#e86a6a" strokeWidth="1.5" fill="none" />
        </g>
      </g>
    {/* v6.22: Santa in the middle of the wreath */}
      <circle cx="100" cy="106" r="30" fill="#1b4532" />
      <SantaHead x={100} y={110} s={1.45} />
      </Scene>
  );
}

export function VillageArt({ className }: SceneProps) {
  const houses = [
    { x: 14, w: 40, h: 40, roof: 22, c: "#8a3b34" },
    { x: 50, w: 34, h: 52, roof: 20, c: "#39506b" },
    { x: 86, w: 30, h: 66, roof: 26, c: "#eadfc6", church: true },
    { x: 118, w: 38, h: 46, roof: 22, c: "#5a6b3c" },
    { x: 154, w: 34, h: 36, roof: 18, c: "#7a4a6b" },
  ];
  return (
    <Scene label="A snowy village with glowing windows under a bright star" className={className}>
      <defs>
        <linearGradient id="dz-village-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d1b3d" />
          <stop offset="0.7" stopColor="#2a3f74" />
          <stop offset="1" stopColor="#5a6fa6" />
        </linearGradient>
        <radialGradient id="dz-village-star" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff6c8" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff6c8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-village-sky)" />
      <Stars n={40} seed={11} h={110} />
      <circle cx="150" cy="38" r="26" fill="url(#dz-village-star)" />
      <polygon transform="translate(150 38)" points={starPoints(9, 0.35)} fill="#fff3b8" />
      <path d="M150 18 L150 58 M130 38 L170 38" stroke="#fff3b8" strokeWidth="0.8" opacity="0.8" />
      <path d="M0 150 Q50 128 100 142 T200 136 L200 200 L0 200 Z" fill="#c9d6ea" />
      {houses.map((h, i) => {
        const base = 168;
        const top = base - h.h;
        return (
          <g key={i}>
            <rect x={h.x} y={top} width={h.w} height={h.h} fill={h.c} />
            <polygon points={`${h.x - 4},${top} ${h.x + h.w / 2},${top - h.roof} ${h.x + h.w + 4},${top}`} fill="#f4f7fc" />
            <polygon points={`${h.x},${top + 2} ${h.x + h.w / 2},${top - h.roof + 6} ${h.x + h.w},${top + 2}`} fill="#3a2a2a" opacity="0.25" />
            {h.church ? (
              <>
                <rect x={h.x + h.w / 2 - 1} y={top - h.roof - 14} width="2" height="14" fill="#eadfc6" />
                <rect x={h.x + h.w / 2 - 5} y={top - h.roof - 10} width="10" height="2" fill="#eadfc6" />
                <path d={`M${h.x + 8} ${top + 22} a7 7 0 0 1 14 0 v14 h-14 z`} fill="#ffcf6b" />
              </>
            ) : (
              <>
                <rect x={h.x + 6} y={top + 10} width="9" height="10" rx="1" fill="#ffcf6b" />
                <rect x={h.x + h.w - 15} y={top + 10} width="9" height="10" rx="1" fill="#ffd98a" />
                {h.h > 44 && <rect x={h.x + 6} y={top + 28} width="9" height="10" rx="1" fill="#ffcf6b" />}
              </>
            )}
            <rect x={h.x + h.w / 2 - 4} y={base - 14} width="8" height="14" rx="1" fill="#2a1d1a" />
          </g>
        );
      })}
      <path d="M0 166 Q60 156 120 166 T200 162 L200 200 L0 200 Z" fill="#ffffff" />
      <path d="M20 182 Q70 174 120 184 T190 180" stroke="#dfe8f5" strokeWidth="3" fill="none" />
      <Snow n={22} seed={5} opacity={0.75} />
    {/* v6.22: Santa's sleigh over the village */}
      <g transform="translate(18 52) rotate(-8)">
        {[0, 1].map((k) => (
          <g key={k} transform={"translate(" + (k * 16) + " 0)"} fill="#8a5a36">
            <ellipse cx="0" cy="0" rx="6" ry="2.8" />
            <path d="M4 -1 l3 -4 l1.5 .6 l-2 4.4 z" />
            <circle cx="8" cy="-5" r="1.8" />
            <path d="M8 -6.5 l-1.5 -3.5 M8 -6.5 l2 -3.5" stroke="#8a5a36" strokeWidth="0.8" />
            <path d="M-4 1.5 l-2.5 3.5 M3 1.5 l2 3.5" stroke="#8a5a36" strokeWidth="1" strokeLinecap="round" />
          </g>
        ))}
        <path d="M14 -1 Q24 2 34 -2" stroke="#f2d97a" strokeWidth="0.6" fill="none" />
        <path d="M30 -4 h22 c4 0 5 3 5 7 v2 h-27 z" fill="#c8302f" />
        <path d="M28 7 h28 c4 0 5 -2 5 -5" stroke="#e3c04f" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <SantaHead x={40} y={-10} s={0.55} />
      </g>
      </Scene>
  );
}

export function GingerbreadArt({ className }: SceneProps) {
  return (
    <Scene label="A gingerbread house with white icing and candy" className={className}>
      <defs>
        <linearGradient id="dz-ginger-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6e1d3" />
          <stop offset="1" stopColor="#efcdb9" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-ginger-bg)" />
      <g opacity="0.5">
        {[24, 60, 100, 140, 176].map((x, i) => (
          <circle key={i} cx={x} cy={20 + (i % 2) * 14} r="3" fill="#ffffff" />
        ))}
      </g>
      <ellipse cx="100" cy="178" rx="84" ry="12" fill="#ffffff" />
      <rect x="42" y="96" width="116" height="80" rx="4" fill="#b8733f" />
      <rect x="42" y="96" width="116" height="80" rx="4" fill="none" stroke="#8d5328" strokeWidth="2" />
      <polygon points="30,100 100,40 170,100" fill="#a5612f" />
      <path d="M30 100 L100 40 L170 100" stroke="#ffffff" strokeWidth="7" strokeLinejoin="round" fill="none" />
      <path d="M38 104 q8 10 16 0 q8 10 16 0 q8 10 16 0 q8 10 16 0 q8 10 16 0 q8 10 16 0 q8 10 16 0 q8 10 16 0" stroke="#ffffff" strokeWidth="4" fill="none" strokeLinecap="round" />
      {[[70, 72], [100, 58], [130, 72], [84, 86], [116, 86]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="5" fill={["#d83a4a", "#3aa66b", "#f2c14e", "#3a7fd8", "#d83a4a"][i]} stroke="#fff" strokeWidth="1.5" />
      ))}
      <path d="M86 176 v-34 a14 14 0 0 1 28 0 v34 z" fill="#7d4a24" />
      <path d="M86 176 v-34 a14 14 0 0 1 28 0 v34" stroke="#ffffff" strokeWidth="3" fill="none" />
      <circle cx="108" cy="158" r="2" fill="#f2c14e" />
      {[52, 128].map((x) => (
        <g key={x}>
          <rect x={x} y="116" width="22" height="20" rx="2" fill="#ffd98a" />
          <path d={`M${x + 11} 116 v20 M${x} 126 h22`} stroke="#ffffff" strokeWidth="2.5" />
          <rect x={x} y="116" width="22" height="20" rx="2" fill="none" stroke="#ffffff" strokeWidth="3" />
        </g>
      ))}
      {/* candy canes */}
      {[[28, 176], [172, 176]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y}) ${i ? "scale(-1 1)" : ""}`}>
          <path d="M0 0 V-40 a8 8 0 0 1 16 0" stroke="#ffffff" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M0 0 V-40 a8 8 0 0 1 16 0" stroke="#d83a4a" strokeWidth="6" fill="none" strokeLinecap="round" strokeDasharray="5 5" />
        </g>
      ))}
      <rect x="128" y="50" width="14" height="30" fill="#a5612f" />
      <rect x="126" y="46" width="18" height="6" rx="2" fill="#ffffff" />
    {/* v6.22: Santa at the front door */}
      <Santa x={100} y={180} s={0.56} wave />
      </Scene>
  );
}

export function OrnamentsArt({ className }: SceneProps) {
  const balls = [
    { x: 52, len: 60, r: 26, c1: "#c9a227", c2: "#8a6b10" },
    { x: 102, len: 92, r: 32, c1: "#b3262b", c2: "#6e1216" },
    { x: 152, len: 54, r: 24, c1: "#2f7a5a", c2: "#174a35" },
  ];
  return (
    <Scene label="Three glass ornaments hanging on ribbons" className={className}>
      <defs>
        <linearGradient id="dz-orn-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#11203d" />
          <stop offset="1" stopColor="#1d3560" />
        </linearGradient>
        {balls.map((b, i) => (
          <radialGradient key={i} id={`dz-orn-${i}`} cx="0.35" cy="0.3" r="0.75">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
            <stop offset="0.18" stopColor={b.c1} />
            <stop offset="1" stopColor={b.c2} />
          </radialGradient>
        ))}
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-orn-bg)" />
      <Stars n={30} seed={21} h={200} color="#d8e4ff" />
      <path d="M0 10 Q100 30 200 10" stroke="#1c4a35" strokeWidth="12" fill="none" />
      <path d="M0 10 Q100 30 200 10" stroke="#2f7a4f" strokeWidth="6" fill="none" strokeDasharray="3 5" />
      {balls.map((b, i) => (
        <g key={i}>
          <path d={`M${b.x} 18 V${18 + b.len}`} stroke="#d9b44a" strokeWidth="1.5" />
          <rect x={b.x - 6} y={18 + b.len - 2} width="12" height="9" rx="2" fill="#d9b44a" />
          <circle cx={b.x} cy={18 + b.len + 7 + b.r} r={b.r} fill={`url(#dz-orn-${i})`} />
          <path
            d={`M${b.x - b.r * 0.9} ${18 + b.len + 7 + b.r} q${b.r * 0.45} ${-b.r * 0.3} ${b.r * 0.9} 0 t${b.r * 0.9} 0`}
            stroke="#f6e3a1"
            strokeWidth="1.6"
            fill="none"
            opacity="0.8"
          />
          <path
            d={`M${b.x - b.r * 0.75} ${18 + b.len + 7 + b.r + b.r * 0.4} h${b.r * 1.5}`}
            stroke="#f6e3a1"
            strokeWidth="1"
            strokeDasharray="1.5 3"
            opacity="0.7"
          />
        </g>
      ))}
    {/* v6.22: Santa painted on the middle ornament */}
      <circle cx="102" cy="150" r="20" fill="#f7f1e3" opacity="0.95" />
      <SantaHead x={102} y={153} s={1.05} />
      </Scene>
  );
}

export function FireplaceArt({ className }: SceneProps) {
  return (
    <Scene label="Three stockings hung by a crackling fireplace" className={className}>
      <defs>
        <linearGradient id="dz-fire-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b2a2a" />
          <stop offset="1" stopColor="#3f1c1c" />
        </linearGradient>
        <radialGradient id="dz-fire-glow" cx="0.5" cy="0.78" r="0.55">
          <stop offset="0" stopColor="#ffb347" stopOpacity="0.6" />
          <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-fire-wall)" />
      <g opacity="0.18" stroke="#2a1010" strokeWidth="1">
        {Array.from({ length: 9 }, (_, r) => (
          <path key={r} d={`M0 ${r * 22 + 8} H200`} />
        ))}
      </g>
      <rect width="200" height="200" rx="16" fill="url(#dz-fire-glow)" />
      <rect x="22" y="70" width="156" height="14" rx="3" fill="#e9dcc3" />
      <rect x="32" y="84" width="136" height="100" fill="#cdbb9c" />
      <path d="M58 184 V128 a42 34 0 0 1 84 0 V184 Z" fill="#1b0e0b" />
      {/* fire */}
      <ellipse cx="100" cy="178" rx="34" ry="5" fill="#6b3b1f" />
      <path d="M80 176 C78 156 92 152 90 138 C100 150 104 140 102 128 C116 144 122 160 120 176 Z" fill="#ff8a2a" />
      <path d="M90 176 C88 162 98 160 98 150 C106 160 110 166 108 176 Z" fill="#ffd25a" />
      {/* garland */}
      <path d="M22 72 Q61 90 100 72 T178 72" stroke="#2f6b45" strokeWidth="7" fill="none" />
      {[40, 70, 100, 130, 160].map((x, i) => (
        <circle key={i} cx={x} cy={i % 2 ? 82 : 78} r="2.6" fill={i % 2 ? "#f2c14e" : "#e04a3a"} />
      ))}
      {/* stockings */}
      {[
        { x: 44, c: "#b3262b" },
        { x: 92, c: "#2f6b45" },
        { x: 140, c: "#b3262b" },
      ].map((s, i) => (
        <g key={i} transform={`translate(${s.x} 84)`}>
          <path d="M2 0 h20 v30 c0 10 -6 16 -16 16 h-6 c-6 0 -8 -8 -2 -10 l4 -2 z" fill={s.c} />
          <rect x="0" y="0" width="24" height="9" rx="2" fill="#f7f1e3" />
          <path d="M6 16 h12 M6 22 h12" stroke="#f7f1e3" strokeWidth="1.5" strokeDasharray="2 2" opacity="0.7" />
        </g>
      ))}
    {/* v6.22: Santa by the fire with his sack */}
      <Santa x={168} y={194} s={0.56} />
      </Scene>
  );
}

export function SleighArt({ className }: SceneProps) {
  return (
    <Scene label="Santa's sleigh and reindeer flying across a full moon" className={className}>
      <defs>
        <linearGradient id="dz-sleigh-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1530" />
          <stop offset="1" stopColor="#24386a" />
        </linearGradient>
        <radialGradient id="dz-sleigh-moon" cx="0.45" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#fffbea" />
          <stop offset="1" stopColor="#f1e3b4" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-sleigh-sky)" />
      <Stars n={36} seed={31} h={200} />
      <circle cx="112" cy="84" r="58" fill="#f6eac0" opacity="0.15" />
      <circle cx="112" cy="84" r="46" fill="url(#dz-sleigh-moon)" />
      <circle cx="96" cy="70" r="6" fill="#e8d8a4" opacity="0.6" />
      <circle cx="126" cy="98" r="9" fill="#e8d8a4" opacity="0.5" />
      <g fill="#13203f">
        {/* reindeer */}
        {[0, 1, 2].map((k) => (
          <g key={k} transform={`translate(${44 + k * 26} ${96 - k * 10}) rotate(-14)`}>
            <ellipse cx="0" cy="0" rx="10" ry="4.5" />
            <path d="M8 -2 l6 -6 l2 1 l-4 7 z" />
            <circle cx="15" cy="-8" r="2.6" />
            <path d="M15 -10 l-2 -6 M15 -10 l3 -6 M13 -14 l-3 -1 M17 -15 l3 -1" stroke="#13203f" strokeWidth="1.2" />
            <path d="M-7 2 l-5 6 M-3 3 l-2 7 M5 3 l3 6 M8 2 l6 4" stroke="#13203f" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        ))}
        <path d="M60 92 Q100 100 128 90" stroke="#13203f" strokeWidth="0.8" fill="none" />
        {/* sleigh */}
        <g transform="translate(140 98) rotate(-14)">
          <path d="M-18 -10 h26 c6 0 8 4 8 10 v4 h-32 z" />
          <path d="M-22 8 h40 c6 0 8 -4 8 -8" stroke="#13203f" strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx="-6" cy="-16" r="5" />
          <path d="M-10 -12 h10 v6 h-10 z" />
          <path d="M2 -14 l10 -6 l2 8 z" />
        </g>
      </g>
      <path d="M0 170 Q50 150 100 166 T200 158 V200 H0 Z" fill="#dfe8f5" />
      <path d="M0 182 Q60 168 120 182 T200 176 V200 H0 Z" fill="#ffffff" />
      {[[26, 162], [44, 158], [170, 156]].map(([x, y], i) => (
        <polygon key={i} points={`${x},${y - 26} ${x - 10},${y} ${x + 10},${y}`} fill="#1d3a2b" />
      ))}
    </Scene>
  );
}

export function PoinsettiaArt({ className }: SceneProps) {
  const petals = Array.from({ length: 8 }, (_, i) => i * 45);
  const inner = Array.from({ length: 6 }, (_, i) => i * 60 + 30);
  return (
    <Scene label="A red poinsettia with gold berries on cream linen" className={className}>
      <defs>
        <linearGradient id="dz-poin-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbf6ea" />
          <stop offset="1" stopColor="#efe4c8" />
        </linearGradient>
        <linearGradient id="dz-poin-petal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2443f" />
          <stop offset="1" stopColor="#9c1d22" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-poin-bg)" />
      <rect x="10" y="10" width="180" height="180" rx="10" fill="none" stroke="#c9a227" strokeWidth="1.2" opacity="0.6" />
      <g transform="translate(100 102)">
        {[20, 110, 200, 290].map((d) => (
          <g key={d} transform={`rotate(${d})`}>
            <path d="M0 0 C14 -30 10 -62 0 -78 C-10 -62 -14 -30 0 0 Z" fill="#2f6b45" />
            <path d="M0 -6 V-72" stroke="#1d4a2f" strokeWidth="1" />
          </g>
        ))}
        {petals.map((d) => (
          <g key={d} transform={`rotate(${d})`}>
            <path d="M0 0 C16 -24 12 -52 0 -66 C-12 -52 -16 -24 0 0 Z" fill="url(#dz-poin-petal)" />
            <path d="M0 -4 V-58" stroke="#7a1418" strokeWidth="1" opacity="0.7" />
          </g>
        ))}
        {inner.map((d) => (
          <g key={d} transform={`rotate(${d}) scale(0.62)`}>
            <path d="M0 0 C16 -24 12 -52 0 -66 C-12 -52 -16 -24 0 0 Z" fill="#cf3236" />
          </g>
        ))}
        {[0, 72, 144, 216, 288].map((d) => (
          <circle key={d} cx={(Math.cos((d * Math.PI) / 180) * 6).toFixed(1)} cy={(Math.sin((d * Math.PI) / 180) * 6).toFixed(1)} r="3.6" fill="#e9c44a" stroke="#a3801d" strokeWidth="1" />
        ))}
        <circle r="3" fill="#7fae4a" />
      </g>
    {/* v6.22: a little Santa gift tag */}
      <path d="M150 150 L166 164" stroke="#c9a227" strokeWidth="1" />
      <circle cx="168" cy="168" r="17" fill="#fbf6ea" stroke="#c9a227" strokeWidth="1.5" />
      <SantaHead x={168} y={171} s={0.8} />
      </Scene>
  );
}
