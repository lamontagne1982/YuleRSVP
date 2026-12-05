import { Scene, Stars, sprinkle, starPoints, type SceneProps } from "./shared";

const SERIF = "Georgia, 'Times New Roman', serif";
const CONFETTI = ["#ff6b8b", "#ffd166", "#06d6a0", "#4cc9f0", "#9b5de5", "#f15bb5"];

function Confetti({ n = 26, seed = 9, h = 200 }: { n?: number; seed?: number; h?: number }) {
  return (
    <g>
      {sprinkle(n, seed, { x: 0, y: 0, w: 200, h }).map((p, i) =>
        i % 3 === 0 ? (
          <circle key={i} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r={(1.4 + p.r * 1.6).toFixed(1)} fill={CONFETTI[i % CONFETTI.length]} />
        ) : (
          <rect
            key={i}
            x={p.x.toFixed(1)}
            y={p.y.toFixed(1)}
            width="6"
            height="2.6"
            rx="1"
            fill={CONFETTI[i % CONFETTI.length]}
            transform={`rotate(${Math.round(p.r * 180)} ${p.x.toFixed(1)} ${p.y.toFixed(1)})`}
          />
        ),
      )}
    </g>
  );
}

function AgeText({ age, x, y, size, fill, stroke }: { age: number; x: number; y: number; size: number; fill: string; stroke?: string }) {
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      fontFamily={SERIF}
      fontWeight="700"
      fontSize={size}
      fill={fill}
      stroke={stroke}
      strokeWidth={stroke ? 3 : 0}
      paintOrder="stroke"
    >
      {age}
    </text>
  );
}

export function CakeArt({ className, age }: SceneProps) {
  const candles = age != null && age > 0 && age <= 9 ? age : 5;
  return (
    <Scene label={age != null ? `A layer cake with candles for a ${age}th birthday` : "A layer cake with lit candles"} className={className}>
      <defs>
        <linearGradient id="dz-cake-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9f0" />
          <stop offset="1" stopColor="#ffd3e1" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-cake-bg)" />
      <Confetti n={18} seed={4} h={90} />
      <path d="M0 26 Q50 46 100 26 T200 26" stroke="#ffffff" strokeWidth="2" fill="none" opacity="0.8" />
      {[18, 50, 82, 118, 150, 182].map((x, i) => (
        <polygon key={i} points={`${x - 8},${26 + (i % 2 ? 4 : 10)} ${x + 8},${26 + (i % 2 ? 4 : 10)} ${x},${44 + (i % 2 ? 4 : 10)}`} fill={CONFETTI[i]} />
      ))}
      <ellipse cx="100" cy="182" rx="74" ry="9" fill="#e7b8c8" />
      <rect x="34" y="132" width="132" height="44" rx="10" fill="#f7c6d4" />
      <rect x="34" y="132" width="132" height="12" rx="6" fill="#ffffff" />
      <path d="M40 144 q6 10 12 0 q6 10 12 0 q6 10 12 0 q6 10 12 0 q6 10 12 0 q6 10 12 0 q6 10 12 0 q6 10 12 0 q6 10 12 0 q6 10 12 0 q6 10 12 0" fill="#ffffff" />
      <rect x="52" y="96" width="96" height="38" rx="9" fill="#9b6bd6" />
      <rect x="52" y="96" width="96" height="10" rx="5" fill="#ffffff" />
      <path d="M56 106 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0" fill="#ffffff" />
      {[60, 80, 100, 120, 140].map((x, i) => (
        <circle key={i} cx={x} cy="158" r="3" fill={CONFETTI[i]} />
      ))}
      {Array.from({ length: candles }, (_, i) => {
        const x = 100 + (i - (candles - 1) / 2) * Math.min(14, 80 / candles);
        return (
          <g key={i}>
            <rect x={x - 2.5} y="74" width="5" height="22" rx="1.5" fill={CONFETTI[i % CONFETTI.length]} />
            <path d={`M${x} 60 c5 6 4 12 0 13 c-4 -1 -5 -7 0 -13 z`} fill="#ffb703" />
            <path d={`M${x} 65 c2 3 2 6 0 7 c-2 -1 -2 -4 0 -7 z`} fill="#fff3b0" />
          </g>
        );
      })}
      {age != null && age > 9 && (
        <g>
          <rect x="74" y="40" width="52" height="30" rx="8" fill="#ffffff" stroke="#9b6bd6" strokeWidth="2" />
          <AgeText age={age} x={100} y={63} size={24} fill="#9b6bd6" />
        </g>
      )}
    </Scene>
  );
}

export function BalloonsArt({ className, age }: SceneProps) {
  const balloons = [
    { x: 66, y: 66, c: "#ff6b8b" },
    { x: 104, y: 48, c: "#ffd166" },
    { x: 140, y: 72, c: "#4cc9f0" },
    { x: 86, y: 98, c: "#9b5de5" },
    { x: 124, y: 104, c: "#06d6a0" },
  ];
  return (
    <Scene label="A bunch of shiny balloons tied with ribbon" className={className}>
      <defs>
        <linearGradient id="dz-bal-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe7ff" />
          <stop offset="1" stopColor="#fff4dc" />
        </linearGradient>
        <radialGradient id="dz-bal-shine" cx="0.32" cy="0.28" r="0.5">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-bal-bg)" />
      <g fill="#ffffff" opacity="0.9">
        <ellipse cx="34" cy="40" rx="18" ry="8" />
        <ellipse cx="48" cy="36" rx="12" ry="8" />
        <ellipse cx="168" cy="30" rx="16" ry="7" />
      </g>
      {balloons.map((b, i) => (
        <path key={`s${i}`} d={`M${b.x} ${b.y + 26} Q${(b.x + 104) / 2 + (i % 2 ? 8 : -8)} ${(b.y + 160) / 2} 104 162`} stroke="#8a8a8a" strokeWidth="1" fill="none" />
      ))}
      {balloons.map((b, i) => (
        <g key={i}>
          <ellipse cx={b.x} cy={b.y} rx="22" ry="26" fill={b.c} />
          <ellipse cx={b.x} cy={b.y} rx="22" ry="26" fill="url(#dz-bal-shine)" />
          <polygon points={`${b.x - 4},${b.y + 27} ${b.x + 4},${b.y + 27} ${b.x},${b.y + 22}`} fill={b.c} />
        </g>
      ))}
      {age != null && <AgeText age={age} x={104} y={60} size={24} fill="#ffffff" stroke="#c99a00" />}
      <path d="M96 162 q8 -6 16 0 q-8 6 -16 0 z" fill="#ff6b8b" />
      <path d="M104 162 l-8 22 M104 162 l8 20" stroke="#ff6b8b" strokeWidth="2" />
      <rect x="0" y="178" width="200" height="22" rx="0" fill="#ffe7b0" opacity="0.6" />
    </Scene>
  );
}

export function NumberArt({ className, age }: SceneProps) {
  const label = age != null ? String(age) : "★";
  return (
    <Scene label={age != null ? `A big golden ${age} with confetti` : "A big golden star with confetti"} className={className}>
      <defs>
        <linearGradient id="dz-num-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b1d4a" />
          <stop offset="1" stopColor="#4a2a6b" />
        </linearGradient>
        <linearGradient id="dz-num-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1b5" />
          <stop offset="0.45" stopColor="#f3c94b" />
          <stop offset="1" stopColor="#b8861b" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-num-bg)" />
      <Confetti n={40} seed={13} />
      <text
        x="100"
        y={label.length > 2 ? 132 : 146}
        textAnchor="middle"
        fontFamily={SERIF}
        fontWeight="700"
        fontSize={label.length > 2 ? 78 : label.length === 2 ? 112 : 128}
        fill="url(#dz-num-gold)"
        stroke="#7a5a10"
        strokeWidth="1.5"
      >
        {label}
      </text>
      <text x="100" y="182" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="15" fill="#f8e7ff">
        Happy birthday
      </text>
    </Scene>
  );
}

export function HatsArt({ className, age }: SceneProps) {
  const hats = [
    { x: 58, y: 150, s: 1, c: "#ff6b8b", d: "#ffd166", r: -12 },
    { x: 102, y: 142, s: 1.2, c: "#4cc9f0", d: "#ffffff", r: 0 },
    { x: 146, y: 150, s: 1, c: "#9b5de5", d: "#06d6a0", r: 12 },
  ];
  return (
    <Scene label="Three striped party hats with pom-poms and streamers" className={className}>
      <defs>
        <linearGradient id="dz-hat-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff5e1" />
          <stop offset="1" stopColor="#ffe2c2" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-hat-bg)" />
      <path d="M10 40 C40 20 60 60 90 38 S150 20 190 44" stroke="#ff6b8b" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M10 62 C50 46 70 84 110 60 S160 50 190 70" stroke="#4cc9f0" strokeWidth="3" fill="none" strokeLinecap="round" />
      <Confetti n={16} seed={17} h={90} />
      {hats.map((h, i) => (
        <g key={i} transform={`translate(${h.x} ${h.y}) rotate(${h.r}) scale(${h.s})`}>
          <polygon points="-24,0 24,0 0,-70" fill={h.c} />
          <path d="M-18 -14 L18 -14 M-12 -32 L12 -32 M-6 -50 L6 -50" stroke={h.d} strokeWidth="5" />
          <circle cx="0" cy="-72" r="7" fill={h.d} stroke={h.c} strokeWidth="1.5" />
          <rect x="-26" y="-3" width="52" height="7" rx="3.5" fill="#ffffff" opacity="0.9" />
        </g>
      ))}
      <ellipse cx="102" cy="168" rx="80" ry="6" fill="#f0c99c" />
      {age != null && (
        <g>
          <rect x="66" y="172" width="68" height="22" rx="11" fill="#ffffff" />
          <text x="100" y="188" textAnchor="middle" fontFamily={SERIF} fontWeight="700" fontSize="14" fill="#c2336b">
            Turning {age}
          </text>
        </g>
      )}
    </Scene>
  );
}

export function CupcakeArt({ className, age }: SceneProps) {
  return (
    <Scene label="A frosted cupcake with sprinkles and a single candle" className={className}>
      <defs>
        <linearGradient id="dz-cup-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9f3ec" />
          <stop offset="1" stopColor="#bfe8dc" />
        </linearGradient>
        <linearGradient id="dz-cup-liner" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff8fab" />
          <stop offset="0.5" stopColor="#ffb3c6" />
          <stop offset="1" stopColor="#ff8fab" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-cup-bg)" />
      <g fill="#ffffff" opacity="0.65">
        {[[30, 40], [168, 52], [40, 150], [170, 160]].map(([x, y], i) => (
          <polygon key={i} transform={`translate(${x} ${y})`} points={starPoints(6)} />
        ))}
      </g>
      <path d="M58 118 L72 178 H128 L142 118 Z" fill="url(#dz-cup-liner)" />
      {[70, 84, 100, 116, 130].map((x, i) => (
        <path key={i} d={`M${x} 120 L${x + (x - 100) * 0.1} 176`} stroke="#e86a8f" strokeWidth="2" />
      ))}
      <path d="M50 120 C44 100 64 92 72 96 C70 78 92 70 100 80 C108 70 130 78 128 96 C136 92 156 100 150 120 Z" fill="#fff2f6" />
      <path d="M62 104 C70 92 84 92 92 100 C100 88 116 90 122 100 C130 94 140 100 138 110" stroke="#ffd1dc" strokeWidth="5" fill="none" strokeLinecap="round" />
      {sprinkle(16, 23, { x: 58, y: 84, w: 86, h: 32 }).map((p, i) => (
        <rect key={i} x={p.x.toFixed(1)} y={p.y.toFixed(1)} width="5" height="1.8" rx="0.9" fill={CONFETTI[i % CONFETTI.length]} transform={`rotate(${Math.round(p.r * 180)} ${p.x.toFixed(1)} ${p.y.toFixed(1)})`} />
      ))}
      <rect x="97" y="52" width="6" height="28" rx="2" fill="#4cc9f0" />
      <path d="M97 58 l6 -4 M97 66 l6 -4 M97 74 l6 -4" stroke="#ffffff" strokeWidth="1.5" />
      <path d="M100 34 c6 8 5 15 0 16 c-5 -1 -6 -8 0 -16 z" fill="#ffb703" />
      <path d="M100 40 c2.5 3 2.5 7 0 8 c-2.5 -1 -2.5 -5 0 -8 z" fill="#fff3b0" />
      {age != null && <AgeText age={age} x={160} y={110} size={30} fill="#c2336b" stroke="#ffffff" />}
    </Scene>
  );
}

export function GardenArt({ className, age, name }: SceneProps) {
  const flowers = [
    { x: 70, y: 84, c: "#f4a7b9", r: 16 },
    { x: 104, y: 70, c: "#f7d36b", r: 18 },
    { x: 136, y: 88, c: "#c8a2e8", r: 15 },
    { x: 88, y: 112, c: "#ffffff", r: 13 },
    { x: 122, y: 114, c: "#f4a7b9", r: 13 },
  ];
  return (
    <Scene label="A garden bouquet of peonies and daisies" className={className}>
      <defs>
        <linearGradient id="dz-gar-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8f2e6" />
          <stop offset="1" stopColor="#efe5cf" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-gar-bg)" />
      <rect x="12" y="12" width="176" height="176" rx="10" fill="none" stroke="#b89b5e" strokeWidth="1" opacity="0.7" />
      <g stroke="#5f8a5a" strokeWidth="2.5" fill="none">
        {flowers.map((f, i) => (
          <path key={i} d={`M${f.x} ${f.y} Q${(f.x + 104) / 2} ${(f.y + 160) / 2} 104 160`} />
        ))}
      </g>
      {[[64, 128, -40], [146, 126, 40], [84, 148, -20], [126, 146, 25]].map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx="16" ry="6" fill="#7fa86f" transform={`rotate(${r} ${x} ${y})`} />
      ))}
      {flowers.map((f, i) => (
        <g key={i} transform={`translate(${f.x} ${f.y})`}>
          {Array.from({ length: 8 }, (_, k) => (
            <ellipse key={k} cx="0" cy={-f.r * 0.55} rx={f.r * 0.36} ry={f.r * 0.6} fill={f.c} stroke="#e7d7c4" strokeWidth="0.6" transform={`rotate(${k * 45})`} />
          ))}
          <circle r={f.r * 0.28} fill={i === 1 ? "#d9902a" : "#f2c14e"} />
        </g>
      ))}
      <path d="M90 158 h28 l-4 12 h-20 z" fill="#d9b3a0" />
      <path d="M92 160 q12 6 24 0" stroke="#b5654f" strokeWidth="2" fill="none" />
      <text x="100" y="40" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="15" fill="#6b5a3a">
        {name ? `Happy birthday, ${name.split(" ")[0]}` : "Happy birthday"}
      </text>
      {age != null && (
        <text x="100" y="186" textAnchor="middle" fontFamily={SERIF} fontSize="12" letterSpacing="3" fill="#8a7448">
          {`CELEBRATING ${age}`}
        </text>
      )}
    </Scene>
  );
}

export function WishStarArt({ className, age }: SceneProps) {
  return (
    <Scene label="A shooting star over a dreamy night sky" className={className}>
      <defs>
        <linearGradient id="dz-wish-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b2a5a" />
          <stop offset="0.6" stopColor="#5a4a9a" />
          <stop offset="1" stopColor="#f2a6c2" />
        </linearGradient>
        <linearGradient id="dz-wish-tail" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" rx="16" fill="url(#dz-wish-bg)" />
      <Stars n={50} seed={41} h={150} />
      <path d="M20 120 Q90 70 140 54" stroke="url(#dz-wish-tail)" strokeWidth="6" fill="none" strokeLinecap="round" />
      <polygon transform="translate(146 52)" points={starPoints(14, 0.45)} fill="#fff3c4" />
      <g fill="#ffffff" opacity="0.9">
        <ellipse cx="50" cy="176" rx="50" ry="18" />
        <ellipse cx="110" cy="182" rx="56" ry="18" />
        <ellipse cx="170" cy="176" rx="44" ry="16" />
      </g>
      {age != null && <AgeText age={age} x={100} y={128} size={44} fill="#fff3c4" />}
    </Scene>
  );
}

