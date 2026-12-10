import { Scene, Stars, sprinkle, starPoints, type SceneProps } from "./shared";

export function FireworksArt({ className }: SceneProps) {
  const bursts = [
    { x: 62, y: 62, r: 34, c: "#f2c14e" },
    { x: 140, y: 48, r: 28, c: "#ff6b8b" },
    { x: 128, y: 108, r: 22, c: "#7ad3ff" },
  ];
  return (
    <Scene label="Gold and pink fireworks over a city skyline at midnight" className={className}>
      <defs>
        <linearGradient id="dz-fw-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#090b1f" />
          <stop offset="1" stopColor="#232a5c" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-fw-bg)" />
      <Stars n={30} seed={51} h={140} />
      {bursts.map((b, i) => (
        <g key={i} transform={`translate(${b.x} ${b.y})`}>
          {Array.from({ length: 16 }, (_, k) => {
            const a = (k / 16) * Math.PI * 2;
            const x1 = Math.cos(a) * b.r * 0.25;
            const y1 = Math.sin(a) * b.r * 0.25;
            const x2 = Math.cos(a) * b.r;
            const y2 = Math.sin(a) * b.r;
            return (
              <g key={k}>
                <line x1={x1.toFixed(1)} y1={y1.toFixed(1)} x2={x2.toFixed(1)} y2={y2.toFixed(1)} stroke={b.c} strokeWidth="1.6" strokeLinecap="round" opacity="0.9" />
                <circle cx={(x2 * 1.08).toFixed(1)} cy={(y2 * 1.08).toFixed(1)} r="1.6" fill="#ffffff" />
              </g>
            );
          })}
          <circle r="3" fill="#ffffff" />
        </g>
      ))}
      <g fill="#0b0e24">
        <rect x="0" y="150" width="200" height="50" />
        {[[6, 132, 18], [26, 120, 16], [44, 140, 22], [68, 112, 14], [84, 128, 20], [106, 104, 12], [120, 134, 18], [140, 118, 16], [158, 138, 20], [180, 126, 20]].map(([x, y, w], i) => (
          <rect key={i} x={x} y={y} width={w} height={200 - y} />
        ))}
      </g>
      <g fill="#f2c14e" opacity="0.8">
        {sprinkle(30, 61, { x: 6, y: 118, w: 190, h: 60 }).map((p, i) => (
          <rect key={i} x={p.x.toFixed(1)} y={p.y.toFixed(1)} width="2" height="2.4" />
        ))}
      </g>
      <text x="100" y="186" textAnchor="middle" fontFamily="Georgia, serif" fontSize="14" letterSpacing="4" fill="#f2c14e">
        HAPPY NEW YEAR
      </text>
    </Scene>
  );
}

export function ChampagneArt({ className }: SceneProps) {
  return (
    <Scene label="Two champagne glasses clinking with bubbles and gold streamers" className={className}>
      <defs>
        <linearGradient id="dz-ch-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#141733" />
          <stop offset="1" stopColor="#2d2550" />
        </linearGradient>
        <linearGradient id="dz-ch-wine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff0b8" />
          <stop offset="1" stopColor="#e6b84a" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-ch-bg)" />
      <path d="M0 30 C40 10 60 50 100 26 S160 10 200 34" stroke="#e9c46a" strokeWidth="2" fill="none" />
      <path d="M0 52 C50 36 80 70 120 48 S170 40 200 58" stroke="#c0a2ff" strokeWidth="2" fill="none" opacity="0.7" />
      <Stars n={20} seed={71} h={200} color="#e9c46a" />
      {[{ x: 76, r: -16 }, { x: 124, r: 16 }].map((g, i) => (
        <g key={i} transform={`translate(${g.x} 120) rotate(${g.r})`}>
          <path d="M-18 -50 L18 -50 L12 4 Q0 12 -12 4 Z" fill="url(#dz-ch-wine)" opacity="0.95" />
          <path d="M-18 -50 L18 -50 L12 4 Q0 12 -12 4 Z" fill="none" stroke="#ffffff" strokeWidth="1.5" opacity="0.8" />
          <path d="M-17 -40 L17 -40" stroke="#ffffff" strokeWidth="1" opacity="0.6" />
          <rect x="-1.5" y="8" width="3" height="40" fill="#e8e8f0" />
          <ellipse cx="0" cy="50" rx="16" ry="4" fill="#e8e8f0" />
          {[-8, 2, 7, -3].map((bx, k) => (
            <circle key={k} cx={bx} cy={-10 - k * 9} r="1.6" fill="#ffffff" opacity="0.9" />
          ))}
        </g>
      ))}
      <g fill="#fff3c4">
        <polygon transform="translate(100 64)" points={starPoints(8, 0.4)} />
        <circle cx="88" cy="54" r="2" />
        <circle cx="112" cy="50" r="1.6" />
      </g>
    </Scene>
  );
}

export function MenorahArt({ className }: SceneProps) {
  const arms = [-4, -3, -2, -1, 1, 2, 3, 4];
  return (
    <Scene label="A lit menorah glowing against deep blue" className={className}>
      <defs>
        <linearGradient id="dz-men-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#14305e" />
          <stop offset="1" stopColor="#2a5ea8" />
        </linearGradient>
        <radialGradient id="dz-men-glow" cx="0.5" cy="0.35" r="0.55">
          <stop offset="0" stopColor="#ffe29a" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffe29a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="dz-men-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6dc8a" />
          <stop offset="1" stopColor="#b8892a" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-men-bg)" />
      <Stars n={26} seed={81} h={90} color="#dfe9ff" />
      <rect width="200" height="200" rx="16" fill="url(#dz-men-glow)" />
      <g stroke="url(#dz-men-gold)" strokeWidth="5" fill="none" strokeLinecap="round">
        {arms.map((k) => {
          const r = Math.abs(k) * 15;
          return <path key={k} d={`M${100 + (k < 0 ? -r : r)} 82 V100 a${r} ${r} 0 0 ${k < 0 ? 0 : 1} ${k < 0 ? r : -r} ${r}`} />;
        })}
        <path d="M100 74 V156" />
      </g>
      <path d="M78 156 h44 l6 12 h-56 z" fill="url(#dz-men-gold)" />
      {[...arms.map((k) => 100 + k * 15), 100].map((x, i) => {
        const top = x === 100 ? 54 : 62;
        return (
          <g key={i}>
            <rect x={x - 3} y={top} width="6" height="18" rx="1.5" fill="#f4f6fb" />
            <path d={`M${x} ${top - 14} c5 6 4 12 0 13 c-4 -1 -5 -7 0 -13 z`} fill="#ffb703" />
            <path d={`M${x} ${top - 9} c2 3 2 6 0 7 c-2 -1 -2 -4 0 -7 z`} fill="#fff6c8" />
          </g>
        );
      })}
      <text x="100" y="190" textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize="14" fill="#f3d27a">
        Happy Hanukkah
      </text>
    </Scene>
  );
}

export function DreidelArt({ className }: SceneProps) {
  return (
    <Scene label="Two dreidels and gold coins" className={className}>
      <defs>
        <linearGradient id="dz-dr-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eaf1fb" />
          <stop offset="1" stopColor="#cfdcf1" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-dr-bg)" />
      <g opacity="0.22">
        {sprinkle(14, 91).map((p, i) => (
          <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(0.5)`} fill="none" stroke="#2a5ea8" strokeWidth="2">
            <polygon points="0,-10 8.66,5 -8.66,5" />
            <polygon points="0,10 8.66,-5 -8.66,-5" />
          </g>
        ))}
      </g>
      {[{ x: 74, y: 104, r: -14, c: "#2a5ea8", l: "#4a82d0" }, { x: 132, y: 96, r: 12, c: "#c9a227", l: "#e6c65a" }].map((d, i) => (
        <g key={i} transform={`translate(${d.x} ${d.y}) rotate(${d.r})`}>
          <rect x="-4" y="-56" width="8" height="18" rx="2" fill="#7a5a33" />
          <path d="M-24 -38 H24 V12 L0 40 L-24 12 Z" fill={d.c} />
          <path d="M0 -38 H24 V12 L0 40 Z" fill={d.l} opacity="0.55" />
          <text x="-10" y="-2" textAnchor="middle" fontFamily="Georgia, serif" fontSize="20" fill="#ffffff">
            {i ? "ג" : "נ"}
          </text>
        </g>
      ))}
      {[[50, 168], [74, 172], [130, 170], [152, 166], [102, 176]].map(([x, y], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y} rx="12" ry="5" fill="#b8892a" />
          <ellipse cx={x} cy={y - 2} rx="12" ry="5" fill="#f3d27a" />
          <ellipse cx={x} cy={y - 2} rx="7" ry="2.6" fill="none" stroke="#b8892a" strokeWidth="1" />
        </g>
      ))}
    </Scene>
  );
}

export function AutumnWreathArt({ className }: SceneProps) {
  const leaves = Array.from({ length: 20 }, (_, i) => (i / 20) * Math.PI * 2);
  const colors = ["#c8551f", "#e0892a", "#a33a1a", "#d9a63a", "#8a5a2a"];
  return (
    <Scene label="An autumn wreath of maple leaves with a cream ribbon" className={className}>
      <defs>
        <linearGradient id="dz-aw-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbf3e6" />
          <stop offset="1" stopColor="#f1dfc2" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-aw-bg)" />
      <g transform="translate(100 96)">
        {leaves.map((a, i) => {
          const r = 54 + (i % 2) * 6;
          return (
            <g key={i} transform={`translate(${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}) rotate(${((a * 180) / Math.PI + 90).toFixed(0)}) scale(0.9)`}>
              <path d="M0 -18 L5 -8 L14 -10 L9 -2 L16 4 L6 5 L4 14 L0 8 L-4 14 L-6 5 L-16 4 L-9 -2 L-14 -10 L-5 -8 Z" fill={colors[i % colors.length]} />
              <path d="M0 -14 V14" stroke="#6b3a1a" strokeWidth="0.8" />
            </g>
          );
        })}
        {[0.6, 2.2, 3.8, 5.3].map((a, i) => (
          <g key={i} transform={`translate(${(Math.cos(a) * 48).toFixed(1)} ${(Math.sin(a) * 48).toFixed(1)})`}>
            <ellipse rx="7" ry="5" fill="#d9a63a" />
            <path d="M0 -5 V-9" stroke="#6b4a2a" strokeWidth="1.5" />
          </g>
        ))}
        <text y="6" textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize="16" fill="#7a3a16">
          Give thanks
        </text>
      </g>
      <path d="M84 156 q16 10 32 0 l6 26 l-10 -6 l-6 8 l-6 -18 l-6 18 l-6 -8 l-10 6 z" fill="#f6e7c1" stroke="#d9c49a" strokeWidth="1" />
    </Scene>
  );
}

export function PumpkinsArt({ className }: SceneProps) {
  return (
    <Scene label="Harvest pumpkins and wheat on a wooden table" className={className}>
      <defs>
        <linearGradient id="dz-pk-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6d6a8" />
          <stop offset="1" stopColor="#e9b07a" />
        </linearGradient>
        <radialGradient id="dz-pk-o" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#ffb25a" />
          <stop offset="1" stopColor="#d86a1f" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-pk-bg)" />
      {[30, 46, 160, 174].map((x, i) => (
        <g key={i} stroke="#b8862a" strokeWidth="1.6" fill="#d9a63a">
          <path d={`M${x} 150 Q${x + (i % 2 ? 6 : -6)} 100 ${x + (i % 2 ? 10 : -10)} 60`} fill="none" />
          {[0, 1, 2, 3].map((k) => (
            <ellipse key={k} cx={x + (i % 2 ? 8 : -8) - (i % 2 ? 1 : -1) * k} cy={66 + k * 9} rx="3" ry="6" transform={`rotate(${i % 2 ? 20 : -20} ${x} ${66 + k * 9})`} />
          ))}
        </g>
      ))}
      <rect x="0" y="150" width="200" height="50" fill="#8a5a33" />
      <path d="M0 150 H200" stroke="#6b4423" strokeWidth="3" />
      <path d="M0 168 H200 M0 186 H200" stroke="#7a4e2c" strokeWidth="1" />
      {[{ x: 70, y: 132, rx: 38, ry: 28, c: "url(#dz-pk-o)" }, { x: 132, y: 138, rx: 28, ry: 22, c: "#efe3c8" }, { x: 104, y: 146, rx: 18, ry: 13, c: "#c8551f" }].map((p, i) => (
        <g key={i}>
          <ellipse cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill={p.c} />
          {[-0.5, 0, 0.5].map((k) => (
            <ellipse key={k} cx={p.x + k * p.rx} cy={p.y} rx={p.rx * 0.32} ry={p.ry} fill="none" stroke="#00000022" strokeWidth="1.5" />
          ))}
          <path d={`M${p.x} ${p.y - p.ry} q-2 -10 6 -14`} stroke="#5a7a2a" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      ))}
      <path d="M86 104 q-10 -14 4 -20 q4 12 -4 20" fill="#6b8a3a" />
    </Scene>
  );
}

export function LanternsArt({ className }: SceneProps) {
  const bulbs = Array.from({ length: 11 }, (_, i) => i);
  return (
    <Scene label="Warm string lights over a dusky garden table" className={className}>
      <defs>
        <linearGradient id="dz-lan-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b3a55" />
          <stop offset="0.7" stopColor="#6a5a7a" />
          <stop offset="1" stopColor="#e8a87c" />
        </linearGradient>
        <radialGradient id="dz-lan-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe3a1" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ffe3a1" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-lan-bg)" />
      <Stars n={18} seed={101} h={70} />
      {[{ y: 30, d: 30 }, { y: 70, d: 26 }].map((row, r) => (
        <g key={r}>
          <path d={`M-4 ${row.y} Q100 ${row.y + row.d * 2} 204 ${row.y}`} stroke="#1b1b24" strokeWidth="1.2" fill="none" />
          {bulbs.map((i) => {
            const t = (i + 0.5) / bulbs.length;
            const x = -4 + t * 208;
            const y = (1 - t) * (1 - t) * row.y + 2 * (1 - t) * t * (row.y + row.d * 2) + t * t * row.y;
            return (
              <g key={i}>
                <circle cx={x.toFixed(1)} cy={(y + 8).toFixed(1)} r="9" fill="url(#dz-lan-glow)" />
                <rect x={(x - 1.5).toFixed(1)} y={(y + 1).toFixed(1)} width="3" height="3" fill="#2a2a2a" />
                <ellipse cx={x.toFixed(1)} cy={(y + 8).toFixed(1)} rx="3.2" ry="4.4" fill="#ffe7a8" />
              </g>
            );
          })}
        </g>
      ))}
      <path d="M0 164 H200 V200 H0 Z" fill="#3b2a2a" />
      <rect x="30" y="150" width="140" height="10" rx="3" fill="#f3ead6" />
      <rect x="40" y="160" width="6" height="30" fill="#5a3a2a" />
      <rect x="154" y="160" width="6" height="30" fill="#5a3a2a" />
      {[64, 100, 136].map((x, i) => (
        <g key={i}>
          <rect x={x - 3} y="132" width="6" height="18" rx="1" fill="#fbf6ea" />
          <path d={`M${x} 120 c4 5 3 10 0 11 c-3 -1 -4 -6 0 -11 z`} fill="#ffb703" />
        </g>
      ))}
      <path d="M80 150 q6 -10 12 0 M108 150 q6 -10 12 0" stroke="#7fa86f" strokeWidth="3" fill="none" />
    </Scene>
  );
}

export function FloralsArt({ className }: SceneProps) {
  const roses = [
    { x: 40, y: 40, r: 22, c: "#e8a0a8" },
    { x: 160, y: 46, r: 20, c: "#f3c6a5" },
    { x: 34, y: 160, r: 20, c: "#f3c6a5" },
    { x: 166, y: 158, r: 24, c: "#e8a0a8" },
  ];
  return (
    <Scene label="Watercolor roses framing a cream card" className={className}>
      <defs>
        <linearGradient id="dz-fl-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fdfaf3" />
          <stop offset="1" stopColor="#f3ecdd" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-fl-bg)" />
      {roses.map((r, i) => (
        <g key={i}>
          {[-50, 40, 140, 220].map((d, k) => (
            <ellipse key={k} cx={r.x + Math.cos((d * Math.PI) / 180) * r.r * 1.2} cy={r.y + Math.sin((d * Math.PI) / 180) * r.r * 1.2} rx={r.r * 0.75} ry={r.r * 0.32} fill="#8fb08a" opacity="0.8" transform={`rotate(${d} ${r.x + Math.cos((d * Math.PI) / 180) * r.r * 1.2} ${r.y + Math.sin((d * Math.PI) / 180) * r.r * 1.2})`} />
          ))}
          <circle cx={r.x} cy={r.y} r={r.r} fill={r.c} />
          <circle cx={r.x} cy={r.y} r={r.r * 0.72} fill="none" stroke="#ffffff" strokeWidth="2" opacity="0.5" />
          <path d={`M${r.x - r.r * 0.5} ${r.y} a${r.r * 0.5} ${r.r * 0.5} 0 1 1 ${r.r * 0.6} ${r.r * 0.4}`} stroke="#c97a84" strokeWidth="2" fill="none" />
          <circle cx={r.x} cy={r.y} r={r.r * 0.22} fill="#c97a84" />
        </g>
      ))}
      <rect x="46" y="62" width="108" height="76" rx="6" fill="#ffffff" stroke="#d9c49a" strokeWidth="1" />
      <text x="100" y="98" textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize="17" fill="#6b5a3a">
        Join us
      </text>
      <path d="M72 110 H128" stroke="#d9c49a" strokeWidth="1" />
      <polygon transform="translate(100 122)" points={starPoints(4)} fill="#d9b44a" />
    </Scene>
  );
}

/** v6.13 Easter: painted eggs in a basket, with a little bunny peeking over. */
export function EasterEggsArt({ className }: SceneProps) {
  const eggs = [
    { x: 64, y: 128, c: "#f4a7b9", s: "#ffffff" },
    { x: 90, y: 122, c: "#a9d6f5", s: "#f6d77a" },
    { x: 116, y: 124, c: "#f6d77a", s: "#8a6bb8" },
    { x: 140, y: 130, c: "#b9e3a8", s: "#ffffff" },
  ];
  return (
    <Scene label="Painted Easter eggs in a basket, with a bunny peeking over" className={className}>
      <defs>
        <linearGradient id="dz-ea-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eef6ff" />
          <stop offset="1" stopColor="#f3f8e8" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-ea-bg)" />
      <ellipse cx="100" cy="182" rx="96" ry="22" fill="#b9d99a" />
      {/* bunny */}
      <ellipse cx="84" cy="52" rx="7" ry="24" fill="#ffffff" stroke="#e7dfe8" />
      <ellipse cx="84" cy="54" rx="3.5" ry="17" fill="#f7c6d2" />
      <ellipse cx="114" cy="50" rx="7" ry="24" fill="#ffffff" stroke="#e7dfe8" transform="rotate(12 114 50)" />
      <ellipse cx="114" cy="52" rx="3.5" ry="17" fill="#f7c6d2" transform="rotate(12 114 52)" />
      <circle cx="99" cy="92" r="24" fill="#ffffff" stroke="#e7dfe8" />
      <circle cx="91" cy="88" r="2.6" fill="#3b2b3b" />
      <circle cx="107" cy="88" r="2.6" fill="#3b2b3b" />
      <ellipse cx="99" cy="96" rx="3.2" ry="2.4" fill="#f29bb0" />
      {/* basket */}
      <path d="M40 120 Q100 70 160 120" stroke="#b9854d" strokeWidth="5" fill="none" />
      {eggs.map((e, i) => (
        <g key={i} transform={"rotate(" + (i - 1.5) * 9 + " " + e.x + " " + e.y + ")"}>
          <ellipse cx={e.x} cy={e.y} rx="13" ry="17" fill={e.c} />
          <path d={"M" + (e.x - 12) + " " + e.y + " q6 -5 12 0 t12 0"} stroke={e.s} strokeWidth="2.4" fill="none" />
        </g>
      ))}
      <path d="M36 128 H164 L152 170 Q100 180 48 170 Z" fill="#d9a466" stroke="#b9854d" strokeWidth="2" />
      <path d="M44 142 H156 M48 156 H152" stroke="#b9854d" strokeWidth="2" opacity="0.7" />
      <text x="100" y="30" textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize="15" fill="#6f8f4e">
        Happy Easter
      </text>
    </Scene>
  );
}
