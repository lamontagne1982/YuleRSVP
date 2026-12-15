import { Scene, Stars, starPoints, type SceneProps } from "./shared";
import { Bg, Bunting, Candle, Clip, Flower, Frame, Glow, Ground, Heart, Leaf } from "./kit";

/** v6.22: Passover, Rosh Hashanah, Halloween, Fourth of July, Memorial Day, Labor Day, Mother's Day, Father's Day, Other holiday. */

/* ------------------------------- Passover ------------------------------- */

export function SederPlateArt({ className }: SceneProps) {
  const items = [
    { a: -90, c: "#f4efe2", k: "egg" },
    { a: -30, c: "#7aa65a", k: "herb" },
    { a: 30, c: "#a0623a", k: "charoset" },
    { a: 90, c: "#e9e2cf", k: "root" },
    { a: 150, c: "#8fbf6a", k: "lettuce" },
    { a: 210, c: "#c99a7a", k: "bone" },
  ];
  return (
    <Scene label="A Seder plate with six symbolic foods on a blue tablecloth" className={className}>
      <Bg id="ps-bg" from="#2c4c80" to="#1a3058" />
      <Stars n={14} seed={61} h={60} color="#dfe8fb" />
      <ellipse cx="100" cy="112" rx="78" ry="74" fill="#132544" opacity="0.5" />
      <circle cx="100" cy="106" r="74" fill="#f7f4ec" />
      <circle cx="100" cy="106" r="66" fill="none" stroke="#2c5aa0" strokeWidth="3" />
      <circle cx="100" cy="106" r="61" fill="none" stroke="#2c5aa0" strokeWidth="1" strokeDasharray="2 4" />
      {items.map((it, i) => {
        const r = (it.a * Math.PI) / 180;
        const x = 100 + Math.cos(r) * 40;
        const y = 106 + Math.sin(r) * 40;
        return (
          <g key={i}>
            <circle cx={x} cy={y} r="14" fill="#ffffff" stroke="#c8d3e6" strokeWidth="1.5" />
            {it.k === "egg" && <ellipse cx={x} cy={y} rx="6" ry="8" fill={it.c} stroke="#d9cfb6" />}
            {it.k === "herb" && [-4, 0, 4].map((d) => <ellipse key={d} cx={x + d} cy={y} rx="2.6" ry="7" fill={it.c} transform={"rotate(" + d * 6 + " " + (x + d) + " " + y + ")"} />)}
            {it.k === "charoset" && <ellipse cx={x} cy={y + 1} rx="9" ry="6" fill={it.c} />}
            {it.k === "root" && <path d={"M" + (x - 6) + " " + (y - 4) + " q6 -4 12 0 l-5 12 h-2 z"} fill={it.c} stroke="#cfc6ae" />}
            {it.k === "lettuce" && <path d={"M" + (x - 8) + " " + (y + 4) + " q8 -16 16 0 q-8 6 -16 0 z"} fill={it.c} />}
            {it.k === "bone" && <rect x={x - 8} y={y - 2.5} width="16" height="5" rx="2.5" fill={it.c} />}
          </g>
        );
      })}
      <polygon transform="translate(100 106)" points={starPoints(13, 0.55)} fill="#2c5aa0" opacity="0.85" />
    </Scene>
  );
}

export function MatzahWineArt({ className }: SceneProps) {
  return (
    <Scene label="A stack of matzah and a silver cup of wine with two candles" className={className}>
      <Bg id="pm-bg" from="#f6f1e4" to="#e7dcc2" />
      <Glow id="pm-glow" cx={150} cy={60} r={60} color="#ffe39a" />
      <rect x="0" y="150" width="200" height="50" fill="#d9e3f2" />
      <path d="M0 150 H200" stroke="#2c5aa0" strokeWidth="3" />
      <Candle x={140} y={150} h={58} w={9} color="#ffffff" drip="#f1ece0" />
      <Candle x={168} y={150} h={58} w={9} color="#ffffff" drip="#f1ece0" />
      {[0, 1, 2].map((k) => (
        <g key={k} transform={"translate(" + (22 + k * 3) + " " + (126 - k * 14) + ") rotate(" + (k - 1) * 3 + ")"}>
          <rect width="78" height="40" rx="3" fill="#e9cf9c" stroke="#c9a46a" />
          {[8, 16, 24, 32].map((y) => (
            <path key={y} d={"M4 " + y + " H74"} stroke="#b88a4a" strokeWidth="1" strokeDasharray="1 3" />
          ))}
          <circle cx="20" cy="12" r="2.4" fill="#a5743f" opacity="0.6" />
          <circle cx="54" cy="26" r="3" fill="#a5743f" opacity="0.5" />
        </g>
      ))}
      <path d="M20 150 h86 l-6 -10 h-74 z" fill="#2c5aa0" />
      <g transform="translate(118 150)">
        <path d="M-14 -62 h28 c0 22 -6 32 -14 34 c-8 -2 -14 -12 -14 -34 z" fill="#c9ced8" stroke="#8a93a3" />
        <path d="M-12 -56 h24 c-1 16 -5 23 -12 25 c-7 -2 -11 -9 -12 -25 z" fill="#6b1f3a" />
        <rect x="-2" y="-28" width="4" height="20" fill="#aab1bf" />
        <ellipse cx="0" cy="-6" rx="12" ry="4" fill="#c9ced8" stroke="#8a93a3" />
      </g>
      <Frame color="#2c5aa0" opacity={0.4} />
    </Scene>
  );
}

export function PassoverBlossomsArt({ className }: SceneProps) {
  const blooms = [[52, 58], [78, 44], [104, 62], [126, 40], [150, 56], [64, 86], [138, 82], [172, 34]];
  return (
    <Scene label="A spring branch of pale blossoms over a table with a cup and matzah" className={className}>
      <Bg id="pb-bg" from="#dce9f7" to="#f6f1e6" />
      <path d="M-4 30 C40 50 90 52 130 46 S190 30 210 22" stroke="#7a5a44" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M60 46 C62 62 64 76 64 86 M120 48 C128 60 134 72 138 82" stroke="#7a5a44" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {blooms.map(([x, y], i) => (
        <Flower key={i} x={x} y={y} r={11 + (i % 3) * 2} petals={5} color={i % 2 ? "#f6d6e0" : "#fbe7ee"} center="#e9b44a" rot={i * 17} />
      ))}
      <Leaf x={92} y={50} len={14} w={5} rot={-40} color="#8fb87a" />
      <Leaf x={160} y={40} len={14} w={5} rot={30} color="#8fb87a" />
      <rect x="0" y="150" width="200" height="50" fill="#ffffff" />
      <path d="M0 150 H200 M0 158 H200" stroke="#2c5aa0" strokeWidth="2" opacity="0.7" />
      <rect x="40" y="128" width="62" height="24" rx="2" fill="#e9cf9c" stroke="#c9a46a" />
      <path d="M44 136 H98 M44 144 H98" stroke="#b88a4a" strokeWidth="1" strokeDasharray="1 3" />
      <path d="M126 106 h22 c0 18 -5 26 -11 28 c-6 -2 -11 -10 -11 -28 z" fill="#c9ced8" stroke="#8a93a3" />
      <path d="M128 110 h18 c-1 12 -4 18 -9 19 c-5 -1 -8 -7 -9 -19 z" fill="#6b1f3a" />
      <rect x="135.5" y="134" width="3" height="12" fill="#aab1bf" />
      <ellipse cx="137" cy="148" rx="10" ry="3" fill="#c9ced8" />
    </Scene>
  );
}

/* ----------------------------- Rosh Hashanah ---------------------------- */

function Apple({ x, y, r = 22, c = "#c8302f" }: { x: number; y: number; r?: number; c?: string }) {
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <path d={"M0 " + -r * 0.75 + " C" + r * 1.1 + " " + -r * 1.2 + " " + r * 1.25 + " " + r * 0.6 + " 0 " + r + " C" + -r * 1.25 + " " + r * 0.6 + " " + -r * 1.1 + " " + -r * 1.2 + " 0 " + -r * 0.75 + " Z"} fill={c} />
      <path d={"M0 " + -r * 0.72 + " q2 -8 6 -11"} stroke="#5e3b1c" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <Leaf x={4} y={-r * 0.85} len={r * 0.6} w={r * 0.22} rot={50} color="#5a8a3a" />
      <ellipse cx={-r * 0.45} cy={-r * 0.2} rx={r * 0.16} ry={r * 0.3} fill="#ffffff" opacity="0.35" />
    </g>
  );
}

export function ApplesHoneyArt({ className }: SceneProps) {
  return (
    <Scene label="Red apples beside a pot of honey with a wooden dipper" className={className}>
      <Bg id="ra-bg" from="#7e2a27" to="#4a1517" />
      <Stars n={18} seed={71} h={80} color="#f6d98a" />
      <ellipse cx="100" cy="176" rx="90" ry="14" fill="#2e0c0d" opacity="0.5" />
      <g transform="translate(116 168)">
        <path d="M-30 0 C-40 -20 -38 -52 -26 -60 H26 C38 -52 40 -20 30 0 Z" fill="#f2b33a" />
        <path d="M-26 -60 H26 C24 -52 -24 -52 -26 -60 Z" fill="#c98a1f" />
        <rect x="-30" y="-68" width="60" height="9" rx="4" fill="#e8a62a" />
        <path d="M-26 -60 c0 10 6 12 6 18 c0 4 -5 4 -5 0 c0 -4 -6 -6 -6 -12" fill="#ffd15c" />
        <path d="M-22 -40 H22 M-24 -26 H24" stroke="#c98a1f" strokeWidth="1.4" opacity="0.6" />
        <path d="M8 -66 L40 -96" stroke="#a5743f" strokeWidth="4" strokeLinecap="round" />
        <g transform="translate(6 -62) rotate(-40)">
          {[-6, -2, 2, 6].map((d) => (
            <ellipse key={d} cx="0" cy={d} rx="8" ry="2" fill="#c89458" />
          ))}
        </g>
      </g>
      <Apple x={52} y={150} r={26} />
      <Apple x={78} y={168} r={16} c="#d9483a" />
      <Frame color="#f2c14e" opacity={0.5} />
    </Scene>
  );
}

export function ShofarArt({ className }: SceneProps) {
  return (
    <Scene label="A golden shofar under a sky of stars" className={className}>
      <Bg id="rs-bg" from="#3d1215" to="#7a2526" />
      <Stars n={34} seed={73} h={200} color="#f6d98a" />
      <Glow id="rs-glow" cx={100} cy={100} r={80} color="#f4c24f" opacity={0.25} />
      <defs>
        <linearGradient id="rs-horn" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7a4a1f" />
          <stop offset="0.5" stopColor="#d9a54a" />
          <stop offset="1" stopColor="#f6dc8a" />
        </linearGradient>
      </defs>
      <path d="M40 132 C46 92 80 70 120 74 C150 77 166 60 168 40 C178 48 184 66 176 86 C166 108 132 110 108 112 C80 114 62 122 52 140 Z" fill="url(#rs-horn)" />
      <path d="M52 140 C46 140 38 136 40 132 C44 128 52 132 52 140 Z" fill="#5e3415" />
      <path d="M168 40 C176 36 186 46 186 56 C184 52 176 46 168 40 Z" fill="#f6e3a8" />
      {[0, 1, 2, 3, 4].map((k) => (
        <path key={k} d={"M" + (70 + k * 20) + " " + (96 - k * 2) + " q4 8 2 16"} stroke="#7a4a1f" strokeWidth="1.2" fill="none" opacity="0.5" />
      ))}
      <path d="M150 150 q20 -6 34 4 M146 162 q22 -2 36 10" stroke="#f6d98a" strokeWidth="1.6" fill="none" opacity="0.6" strokeLinecap="round" />
      <Frame color="#f2c14e" opacity={0.45} />
    </Scene>
  );
}

function Pomegranate({ x, y, r, open = false }: { x: number; y: number; r: number; open?: boolean }) {
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <circle r={r} fill="#b3262b" />
      <path d={"M" + -r * 0.3 + " " + -r * 0.95 + " l" + r * 0.1 + " " + -r * 0.35 + " l" + r * 0.1 + " " + r * 0.2 + " l" + r * 0.1 + " " + -r * 0.2 + " l" + r * 0.1 + " " + r * 0.2 + " l" + r * 0.1 + " " + -r * 0.2 + " l" + r * 0.1 + " " + r * 0.35 + " z"} fill="#8a1c20" />
      {open ? (
        <g>
          <circle r={r * 0.72} fill="#f6e1c4" />
          {Array.from({ length: 22 }, (_, i) => {
            const a = i * 2.4;
            const d = (r * 0.62 * ((i * 37) % 22)) / 22;
            return <ellipse key={i} cx={Math.cos(a) * d} cy={Math.sin(a) * d} rx="2.6" ry="3.2" fill={i % 3 ? "#d6283a" : "#e8495a"} />;
          })}
        </g>
      ) : (
        <ellipse cx={-r * 0.4} cy={-r * 0.3} rx={r * 0.18} ry={r * 0.32} fill="#ffffff" opacity="0.3" />
      )}
    </g>
  );
}

export function PomegranateArt({ className }: SceneProps) {
  return (
    <Scene label="Three pomegranates, one cut open, with green leaves on cream" className={className}>
      <Bg id="rp-bg" from="#fbf5e8" to="#efe1c4" />
      <Leaf x={70} y={96} len={34} w={10} rot={-60} color="#5a8a3a" />
      <Leaf x={130} y={92} len={34} w={10} rot={60} color="#4a7a2f" />
      <Leaf x={100} y={80} len={30} w={9} rot={0} color="#6a9a46" />
      <Pomegranate x={64} y={128} r={32} />
      <Pomegranate x={138} y={124} r={30} />
      <Pomegranate x={102} y={150} r={30} open />
      <Frame color="#9b2c2a" opacity={0.45} />
    </Scene>
  );
}

/* ------------------------------- Halloween ------------------------------ */

function Bat({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <path transform={"translate(" + x + " " + y + ") scale(" + s + ")"} d="M0 0 C-4 -6 -10 -6 -16 -2 C-12 -2 -10 2 -11 5 C-8 2 -5 3 -4 5 C-2 2 2 2 4 5 C5 3 8 2 11 5 C10 2 12 -2 16 -2 C10 -6 4 -6 0 0 Z M-2 -1 l-1 -3 l2 1 z M2 -1 l1 -3 l-2 1 z" fill="#1a1028" />;
}

export function JackOLanternArt({ className }: SceneProps) {
  return (
    <Scene label="A glowing jack-o'-lantern under a full moon with bats" className={className}>
      <Bg id="hj-bg" from="#1f1433" to="#3f2a5e" />
      <Stars n={24} seed={81} h={110} color="#f3e6ff" />
      <circle cx="150" cy="46" r="24" fill="#fbecc0" />
      <circle cx="142" cy="40" r="4" fill="#efd99a" />
      <Bat x={58} y={44} s={1.1} />
      <Bat x={92} y={30} s={0.7} />
      <Ground y={176} color="#1a1028" />
      <Glow id="hj-glow" cx={100} cy={130} r={70} color="#ff9a2e" opacity={0.35} />
      <g transform="translate(100 136)">
        <rect x="-4" y="-50" width="8" height="14" rx="3" fill="#4f6b2a" />
        <ellipse cx="-26" cy="0" rx="30" ry="38" fill="#e0731f" />
        <ellipse cx="26" cy="0" rx="30" ry="38" fill="#e0731f" />
        <ellipse cx="0" cy="0" rx="30" ry="40" fill="#f08a2a" />
        <path d="M-24 -10 l10 -14 l10 14 z M4 -10 l10 -14 l10 14 z" fill="#ffd25a" />
        <path d="M-6 2 l6 -9 l6 9 z" fill="#ffd25a" />
        <path d="M-30 14 q30 26 60 0 l-8 2 l-4 8 l-6 -6 l-6 8 l-6 -8 l-6 8 l-6 -8 l-6 6 l-4 -8 z" fill="#ffd25a" />
      </g>
    </Scene>
  );
}

export function SpookyHouseArt({ className }: SceneProps) {
  return (
    <Scene label="A spooky house on a hill under a big moon with a bare tree" className={className}>
      <Bg id="hh-bg" from="#2a1c46" to="#6b3d6e" />
      <circle cx="100" cy="76" r="54" fill="#fbe8b8" />
      <circle cx="84" cy="64" r="8" fill="#f0d59a" />
      <circle cx="118" cy="92" r="6" fill="#f0d59a" />
      <Bat x={40} y={40} s={0.9} />
      <Bat x={164} y={58} s={0.8} />
      <Bat x={150} y={30} s={0.6} />
      <path d="M0 178 Q60 140 130 150 T200 146 V200 H0 Z" fill="#1a1028" />
      <g fill="#1a1028">
        <rect x="76" y="106" width="56" height="48" />
        <polygon points="70,108 104,80 138,108" />
        <rect x="112" y="84" width="8" height="18" />
        <rect x="60" y="120" width="20" height="34" />
        <polygon points="56,122 70,104 84,122" />
      </g>
      <g fill="#ffc94a">
        <rect x="84" y="116" width="10" height="10" />
        <rect x="112" y="116" width="10" height="10" />
        <rect x="66" y="128" width="8" height="8" />
        <path d="M99 154 v-14 a5 5 0 0 1 10 0 v14 z" />
      </g>
      <path d="M170 166 C168 140 172 120 166 98 M168 122 l14 -12 M167 110 l-12 -10 M166 98 l6 -12" stroke="#1a1028" strokeWidth="4" fill="none" strokeLinecap="round" />
    </Scene>
  );
}

function Ghost({ x, y, s = 1, tilt = 0 }: { x: number; y: number; s?: number; tilt?: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ") rotate(" + tilt + ") scale(" + s + ")"}>
      <path d="M-18 20 V-6 C-18 -30 18 -30 18 -6 V20 l-6 -5 l-6 5 l-6 -5 l-6 5 l-6 -5 z" fill="#ffffff" />
      <ellipse cx="-6" cy="-6" rx="2.6" ry="3.6" fill="#2a1d3a" />
      <ellipse cx="6" cy="-6" rx="2.6" ry="3.6" fill="#2a1d3a" />
      <ellipse cx="0" cy="3" rx="3" ry="2.4" fill="#2a1d3a" />
      <circle cx="-11" cy="0" r="2.2" fill="#f6c3cf" opacity="0.7" />
      <circle cx="11" cy="0" r="2.2" fill="#f6c3cf" opacity="0.7" />
    </g>
  );
}

export function GhostsArt({ className }: SceneProps) {
  return (
    <Scene label="Three friendly ghosts floating among stars and candy corn" className={className}>
      <Bg id="hg-bg" from="#2b1d4a" to="#5a3a7a" />
      <Stars n={30} seed={83} h={200} color="#f3e6ff" />
      <path d="M150 38 a16 16 0 1 0 12 26 a13 13 0 1 1 -12 -26 z" fill="#fbecc0" />
      <Ghost x={62} y={92} s={1.25} tilt={-8} />
      <Ghost x={128} y={74} s={1.05} tilt={6} />
      <Ghost x={110} y={140} s={0.9} tilt={-3} />
      {[[34, 164], [58, 176], [160, 160], [176, 178], [150, 112]].map(([x, y], i) => (
        <g key={i} transform={"translate(" + x + " " + y + ") rotate(" + (i * 33 - 40) + ")"}>
          <path d="M-6 6 L0 -9 L6 6 Z" fill="#f6f1e3" />
          <path d="M-6 6 L-3.6 0 H3.6 L6 6 Z" fill="#f08a2a" />
          <path d="M-3.6 0 L-1.6 -5 H1.6 L3.6 0 Z" fill="#ffd25a" />
        </g>
      ))}
    </Scene>
  );
}

/* ----------------------------- Fourth of July --------------------------- */

function Burst({ x, y, r, c, n = 14, dot }: { x: number; y: number; r: number; c: string; n?: number; dot?: string }) {
  return (
    <g>
      {Array.from({ length: n }, (_, k) => {
        const a = (k * Math.PI * 2) / n;
        return <line key={k} x1={x + Math.cos(a) * r * 0.25} y1={y + Math.sin(a) * r * 0.25} x2={x + Math.cos(a) * r} y2={y + Math.sin(a) * r} stroke={c} strokeWidth="2.2" strokeLinecap="round" />;
      })}
      {dot &&
        Array.from({ length: n }, (_, k) => {
          const a = ((k + 0.5) * Math.PI * 2) / n;
          return <circle key={"d" + k} cx={x + Math.cos(a) * r * 1.12} cy={y + Math.sin(a) * r * 1.12} r="1.6" fill={dot} />;
        })}
    </g>
  );
}

export function J4FireworksArt({ className }: SceneProps) {
  return (
    <Scene label="Red, white and blue fireworks over a city skyline" className={className}>
      <Bg id="jf-bg" from="#0d1a36" to="#26406f" />
      <Stars n={20} seed={91} h={120} />
      <Burst x={62} y={58} r={34} c="#e04a4a" dot="#ffd1d1" />
      <Burst x={138} y={50} r={30} c="#ffffff" dot="#cfe0ff" n={16} />
      <Burst x={112} y={102} r={24} c="#6aa0ff" dot="#ffffff" n={12} />
      <Burst x={170} y={104} r={16} c="#e04a4a" n={10} />
      <Burst x={30} y={110} r={14} c="#ffffff" n={10} />
      <g fill="#0a1328">
        <rect x="0" y="150" width="22" height="50" />
        <rect x="20" y="136" width="18" height="64" />
        <rect x="38" y="158" width="26" height="42" />
        <rect x="62" y="128" width="16" height="72" />
        <polygon points="70,128 70,112 72,112 72,128" />
        <rect x="78" y="148" width="30" height="52" />
        <rect x="106" y="138" width="20" height="62" />
        <rect x="126" y="160" width="28" height="40" />
        <rect x="152" y="132" width="18" height="68" />
        <rect x="170" y="152" width="30" height="48" />
      </g>
      <g fill="#ffd98a" opacity="0.7">
        {[[26, 146], [30, 160], [66, 140], [70, 156], [112, 150], [116, 166], [158, 144], [160, 160], [84, 160], [180, 164]].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="3" height="4" />
        ))}
      </g>
    </Scene>
  );
}

export function J4BuntingArt({ className }: SceneProps) {
  const fan = (cx: number, cy: number, r: number) => (
    <g>
      {[0, 1, 2, 3, 4, 5].map((k) => {
        const a0 = Math.PI * (k / 6);
        const a1 = Math.PI * ((k + 1) / 6);
        const c = ["#b5272d", "#ffffff", "#b5272d", "#ffffff", "#b5272d", "#ffffff"][k];
        return <path key={k} d={"M" + cx + " " + cy + " L" + (cx + Math.cos(a0) * r) + " " + (cy + Math.sin(a0) * r) + " A" + r + " " + r + " 0 0 1 " + (cx + Math.cos(a1) * r) + " " + (cy + Math.sin(a1) * r) + " Z"} fill={c} stroke="#e8e2d6" strokeWidth="0.6" />;
      })}
      <path d={"M" + (cx - r * 0.42) + " " + cy + " A" + r * 0.42 + " " + r * 0.42 + " 0 0 0 " + (cx + r * 0.42) + " " + cy + " Z"} fill="#1f3a6e" />
      {[-0.22, 0, 0.22].map((d, i) => (
        <polygon key={i} transform={"translate(" + (cx + d * r) + " " + (cy + r * (i === 1 ? 0.24 : 0.14)) + ")"} points={starPoints(r * 0.07)} fill="#ffffff" />
      ))}
      <rect x={cx - r} y={cy - 3} width={r * 2} height="6" fill="#1f3a6e" />
    </g>
  );
  return (
    <Scene label="Red, white and blue fan bunting on a white porch" className={className}>
      <Bg id="jb-bg" from="#fbf8f1" to="#ece6d8" />
      <g stroke="#ddd5c4" strokeWidth="1">
        {Array.from({ length: 12 }, (_, k) => (
          <path key={k} d={"M0 " + (k * 17 + 8) + " H200"} />
        ))}
      </g>
      {fan(100, 28, 70)}
      <rect x="26" y="150" width="148" height="10" rx="2" fill="#ffffff" stroke="#d9d0bd" />
      {[40, 70, 100, 130, 160].map((x) => (
        <rect key={x} x={x - 3} y="160" width="6" height="40" fill="#ffffff" stroke="#d9d0bd" />
      ))}
      {[[40, 118], [160, 118], [100, 128]].map(([x, y], i) => (
        <polygon key={i} transform={"translate(" + x + " " + y + ")"} points={starPoints(i === 2 ? 9 : 7)} fill={i === 2 ? "#b5272d" : "#1f3a6e"} />
      ))}
    </Scene>
  );
}

export function J4PicnicArt({ className }: SceneProps) {
  return (
    <Scene label="A red checkered picnic blanket with watermelon and a small flag" className={className}>
      <Bg id="jp-bg" from="#9fd0f2" to="#e4f3fb" />
      <circle cx="160" cy="36" r="18" fill="#ffe08a" />
      <Ground y={104} color="#7cbf5a" back="#9fd47a" />
      <path d="M20 128 L180 118 L196 186 L4 196 Z" fill="#ffffff" />
      <Clip id="jp-cl">
        <g opacity="0.85" fill="#d23a3a">
          {Array.from({ length: 8 }, (_, k) => (
            <path key={"v" + k} d={"M" + (20 + k * 22) + " " + (127 - k * 1.2) + " l" + (-2 - k * 0.5) + " 72 h10 l" + (2 + k * 0.5) + " -72 z"} />
          ))}
          {[0, 1, 2, 3].map((k) => (
            <path key={"h" + k} d={"M" + (18 - k * 4) + " " + (132 + k * 17) + " L" + (182 + k * 4) + " " + (122 + k * 17) + " l1 8 L" + (17 - k * 4) + " " + (141 + k * 17) + " z"} opacity="0.6" />
          ))}
        </g>
      </Clip>
      {[[70, 150, -10], [104, 160, 8], [138, 146, -4]].map(([x, y, r], i) => (
        <g key={i} transform={"translate(" + x + " " + y + ") rotate(" + r + ")"}>
          <path d="M-18 0 A18 18 0 0 0 18 0 Z" fill="#3f8a3a" />
          <path d="M-15 0 A15 15 0 0 0 15 0 Z" fill="#f2f6d8" />
          <path d="M-13 0 A13 13 0 0 0 13 0 Z" fill="#e8455a" />
          {[-7, -2, 3, 8].map((d) => (
            <ellipse key={d} cx={d} cy={4 + Math.abs(d) * 0.1} rx="0.9" ry="1.6" fill="#2a1d18" />
          ))}
        </g>
      ))}
      <g transform="translate(44 150)">
        <rect x="-1" y="-46" width="2" height="48" fill="#8a6a4a" />
        <rect x="1" y="-46" width="26" height="16" fill="#ffffff" />
        {[0, 2, 4, 6].map((k) => (
          <rect key={k} x="1" y={-46 + k * 2.3} width="26" height="1.2" fill="#b5272d" />
        ))}
        <rect x="1" y="-46" width="11" height="9" fill="#1f3a6e" />
      </g>
    </Scene>
  );
}

/* ------------------------------ Memorial Day ---------------------------- */

function SmallFlag({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      <rect x="-0.8" y="-30" width="1.6" height="32" fill="#8a7a66" />
      <path d="M0.8 -30 q8 -2 16 0 t16 0 v16 q-8 -2 -16 0 t-16 0 z" fill="#ffffff" />
      {[0, 1, 2, 3].map((k) => (
        <path key={k} d={"M0.8 " + (-30 + k * 4.2) + " q8 -2 16 0 t16 0 v2 q-8 -2 -16 0 t-16 0 z"} fill="#b5272d" />
      ))}
      <path d="M0.8 -30 q6 -1.5 13 0 v8.5 q-6 -1.5 -13 0 z" fill="#1f3a6e" />
    </g>
  );
}

export function MemFlagsArt({ className }: SceneProps) {
  return (
    <Scene label="Rows of small flags on a green lawn under a calm blue sky" className={className}>
      <Bg id="mf-bg" from="#a9c8e6" to="#e9f1f8" />
      <path d="M20 60 q10 -8 22 -2 q8 -10 20 -2 q14 0 12 8 h-54 z" fill="#ffffff" opacity="0.8" />
      <path d="M130 44 q10 -8 22 -2 q8 -10 20 -2 q14 0 12 8 h-54 z" fill="#ffffff" opacity="0.7" />
      <Ground y={112} color="#5f9a4a" back="#7cb35f" />
      {[0, 1, 2].map((row) =>
        Array.from({ length: 6 - row }, (_, i) => {
          const s = 0.6 + row * 0.22;
          const x = 22 + row * 12 + i * (30 + row * 6);
          const y = 126 + row * 26;
          return <SmallFlag key={row + "-" + i} x={x} y={y} s={s} />;
        }),
      )}
    </Scene>
  );
}

export function MemPoppiesArt({ className }: SceneProps) {
  const poppy = (x: number, y: number, r: number, rot: number) => (
    <g transform={"translate(" + x + " " + y + ") rotate(" + rot + ")"}>
      {[0, 90, 180, 270].map((a) => (
        <ellipse key={a} cx="0" cy={-r * 0.55} rx={r * 0.62} ry={r * 0.6} fill={a % 180 ? "#c8302f" : "#de3f34"} transform={"rotate(" + a + ")"} />
      ))}
      <circle r={r * 0.3} fill="#1f1a17" />
      {Array.from({ length: 8 }, (_, k) => (
        <circle key={k} cx={Math.cos(k) * r * 0.36} cy={Math.sin(k) * r * 0.36} r="1" fill="#1f1a17" />
      ))}
    </g>
  );
  return (
    <Scene label="Red poppies on tall stems against soft cream" className={className}>
      <Bg id="mp-bg" from="#f7f2e6" to="#ebe0c8" />
      <g stroke="#5a7a3a" strokeWidth="2.2" fill="none" strokeLinecap="round">
        <path d="M60 196 C62 160 54 130 58 92" />
        <path d="M104 196 C102 150 110 110 106 64" />
        <path d="M146 196 C148 164 140 134 146 104" />
        <path d="M84 196 C86 176 80 160 82 140" />
      </g>
      <Leaf x={70} y={170} len={26} w={7} rot={40} color="#6a8a46" />
      <Leaf x={112} y={160} len={26} w={7} rot={-40} color="#6a8a46" />
      <Leaf x={140} y={176} len={24} w={6} rot={-30} color="#6a8a46" />
      {poppy(58, 88, 26, 10)}
      {poppy(106, 60, 30, -8)}
      {poppy(146, 100, 22, 20)}
      <g transform="translate(82 138)">
        <ellipse cx="0" cy="0" rx="5" ry="8" fill="#6a8a46" />
      </g>
      <Frame color="#8f2a2e" opacity={0.4} />
    </Scene>
  );
}

export function MemStarArt({ className }: SceneProps) {
  return (
    <Scene label="An American flag waving on a pole above green hills" className={className}>
      <Bg id="ms-bg" from="#c9dbee" to="#f3f6fa" />
      <Ground y={170} color="#5f9a4a" back="#86b86a" />
      <rect x="44" y="24" width="4" height="150" fill="#9a8a72" />
      <circle cx="46" cy="22" r="4" fill="#d9b44a" />
      <Clip id="ms-cl">
        <g>
          {Array.from({ length: 13 }, (_, k) => (
            <path key={k} d={"M48 " + (30 + k * 6) + " q30 -8 60 0 t60 0 v6.2 q-30 8 -60 0 t-60 0 z"} fill={k % 2 ? "#ffffff" : "#b5272d"} />
          ))}
          <path d="M48 30 q24 -7 48 -1.5 v42 q-24 -5.5 -48 1.5 z" fill="#1f3a6e" />
          {Array.from({ length: 12 }, (_, k) => (
            <polygon key={k} transform={"translate(" + (55 + (k % 4) * 11) + " " + (38 + Math.floor(k / 4) * 11 - (k % 4) * 1.2) + ")"} points={starPoints(3)} fill="#ffffff" />
          ))}
        </g>
      </Clip>
    </Scene>
  );
}

/* ------------------------------- Labor Day ------------------------------ */

export function LaborPicnicArt({ className }: SceneProps) {
  return (
    <Scene label="A picnic table at sunset with a pitcher of lemonade" className={className}>
      <Bg id="lp-bg" from="#f6b26b" mid="#f8d48e" to="#fbe8bf" />
      <circle cx="140" cy="92" r="30" fill="#fff1c4" />
      <Ground y={128} color="#8aa65a" back="#a8bf6a" />
      <path d="M24 132 h152 l8 12 h-168 z" fill="#b5703f" />
      <rect x="16" y="144" width="168" height="8" fill="#8f532a" />
      <path d="M40 152 l-10 40 M160 152 l10 40 M70 152 l-4 40 M130 152 l4 40" stroke="#8f532a" strokeWidth="6" strokeLinecap="round" />
      <path d="M64 132 v-36 c0 -6 4 -8 8 -8 h20 c4 0 8 2 8 8 v36 z" fill="#ffffff" opacity="0.85" stroke="#d9c9a8" />
      <path d="M66 132 v-26 h32 v26 z" fill="#ffe26b" opacity="0.9" />
      <path d="M100 98 q12 2 10 14 q-2 10 -10 10" stroke="#d9c9a8" strokeWidth="3" fill="none" />
      <circle cx="78" cy="112" r="4" fill="#f4e04a" stroke="#e0b82a" />
      <rect x="116" y="110" width="16" height="22" rx="2" fill="#ffffff" opacity="0.85" />
      <rect x="117.5" y="116" width="13" height="15" fill="#ffe26b" opacity="0.9" />
      <rect x="138" y="110" width="16" height="22" rx="2" fill="#ffffff" opacity="0.85" />
      <rect x="139.5" y="116" width="13" height="15" fill="#ffe26b" opacity="0.9" />
    </Scene>
  );
}

export function LaborLakeArt({ className }: SceneProps) {
  return (
    <Scene label="A quiet lake at sunset with a wooden dock and a canoe" className={className}>
      <Bg id="ll-bg" from="#f08a5d" mid="#f6b98a" to="#fbe1c0" />
      <circle cx="100" cy="104" r="26" fill="#ffe7b0" />
      <path d="M0 96 l18 -26 l14 20 l14 -30 l18 26 l10 -14 l12 24 Z" fill="#4a5a4a" opacity="0.6" />
      <path d="M120 100 l16 -28 l12 18 l14 -26 l16 22 l22 -2 v16 Z" fill="#4a5a4a" opacity="0.6" />
      <rect x="0" y="104" width="200" height="96" fill="#4f7fa6" />
      <path d="M78 116 h44 M84 126 h32 M90 136 h20" stroke="#ffe7b0" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      <path d="M0 150 h96 v6 h-96 z" fill="#8f5a32" />
      {[12, 40, 68, 92].map((x) => (
        <rect key={x} x={x} y="156" width="5" height="30" fill="#6b4024" />
      ))}
      <path d="M118 172 q30 12 64 0 l-6 6 q-26 8 -52 0 z" fill="#c8402f" />
      <path d="M130 172 l22 -6 l2 4" stroke="#8a6a4a" strokeWidth="2" fill="none" />
    </Scene>
  );
}

export function LaborHardhatArt({ className }: SceneProps) {
  return (
    <Scene label="A yellow hard hat, a lunch box and a thermos on a wooden bench" className={className}>
      <Bg id="lh-bg" from="#2c4f6e" to="#3f6a8c" />
      <Stars n={10} seed={93} h={60} color="#ffe7a3" />
      <rect x="0" y="146" width="200" height="54" fill="#a8703f" />
      <path d="M0 146 h200 M0 166 h200 M0 184 h200" stroke="#8a5a30" strokeWidth="2" />
      <g transform="translate(66 146)">
        <path d="M-38 0 C-38 -40 38 -40 38 0 Z" fill="#f2c230" />
        <path d="M-6 -36 h12 v34 h-12 z" fill="#e0ad1f" />
        <path d="M-48 0 h96 c0 6 -4 8 -8 8 h-80 c-4 0 -8 -2 -8 -8 z" fill="#e0ad1f" />
        <path d="M-26 -18 c4 -10 10 -14 16 -16" stroke="#fff1a8" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.7" />
      </g>
      <g transform="translate(140 146)">
        <path d="M-26 0 v-30 c0 -8 6 -12 12 -12 h28 c6 0 12 4 12 12 v30 z" fill="#2f6b8a" />
        <rect x="-26" y="-28" width="52" height="4" fill="#24566f" />
        <path d="M-10 -42 v-8 h20 v8" stroke="#1f1a17" strokeWidth="3" fill="none" />
        <rect x="-5" y="-26" width="10" height="6" rx="1" fill="#c9ced8" />
      </g>
      <g transform="translate(180 146)">
        <rect x="-8" y="-46" width="16" height="46" rx="3" fill="#b5352a" />
        <rect x="-9" y="-52" width="18" height="8" rx="2" fill="#c9ced8" />
      </g>
    </Scene>
  );
}

/* ------------------------------ Mother's Day ---------------------------- */

export function MomBouquetArt({ className }: SceneProps) {
  return (
    <Scene label="A bouquet of pink and peach flowers wrapped in paper with a ribbon" className={className}>
      <Bg id="mb-bg" from="#fdeff2" to="#f6d8e0" />
      <g stroke="#5a8a4a" strokeWidth="2.4" strokeLinecap="round">
        <path d="M100 150 L76 74 M100 150 L100 60 M100 150 L126 72 M100 150 L58 98 M100 150 L144 96" />
      </g>
      <Leaf x={80} y={108} len={24} w={8} rot={-50} color="#6a9a56" />
      <Leaf x={122} y={106} len={24} w={8} rot={50} color="#6a9a56" />
      <Flower x={76} y={72} r={18} petals={7} color="#f39ab4" center="#fbe08a" />
      <Flower x={100} y={56} r={20} petals={8} color="#f7c6a3" center="#e9a33a" rot={10} />
      <Flower x={126} y={70} r={18} petals={6} color="#e46f94" center="#fbe08a" rot={20} />
      <Flower x={58} y={98} r={13} petals={5} color="#ffffff" center="#f2c14e" />
      <Flower x={144} y={96} r={13} petals={5} color="#fbd3df" center="#f2c14e" />
      <path d="M62 112 L100 188 L138 112 Z" fill="#fbf3e4" stroke="#e8d6b8" />
      <path d="M62 112 L100 150 L138 112" fill="none" stroke="#e8d6b8" />
      <path d="M84 150 q16 8 32 0 l-4 8 q-12 4 -24 0 z" fill="#c2577a" />
      <path d="M100 154 l-14 18 M100 154 l14 18" stroke="#c2577a" strokeWidth="4" strokeLinecap="round" />
    </Scene>
  );
}

export function MomTrayArt({ className }: SceneProps) {
  return (
    <Scene label="A breakfast tray with tea, a croissant and a little vase of flowers" className={className}>
      <Bg id="mt-bg" from="#fff6f2" to="#f6dfe2" />
      <path d="M20 132 h160 l-10 34 h-140 z" fill="#e9c9a8" />
      <path d="M14 124 h172 v10 h-172 z" fill="#d9b088" />
      <path d="M24 124 h-10 q-4 -10 6 -12 M176 124 h10 q4 -10 -6 -12" stroke="#c99a70" strokeWidth="3" fill="none" />
      <ellipse cx="62" cy="122" rx="28" ry="6" fill="#ffffff" stroke="#ead8d2" />
      <path d="M44 104 h36 c0 14 -8 20 -18 20 c-10 0 -18 -6 -18 -20 z" fill="#ffffff" stroke="#ead8d2" />
      <path d="M46 106 h32" stroke="#c97a5a" strokeWidth="3" />
      <path d="M80 108 q10 0 8 8 q-2 6 -10 4" stroke="#ead8d2" strokeWidth="3" fill="none" />
      <path d="M54 96 q-4 -8 2 -14 M64 96 q-4 -8 2 -14" stroke="#d9c4c0" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M100 122 q4 -20 22 -22 q18 2 22 22 q-22 6 -44 0 z" fill="#e8a64a" />
      <path d="M108 116 q6 -10 14 -12 M124 104 q8 2 12 12" stroke="#c9822a" strokeWidth="1.4" fill="none" />
      <path d="M156 122 v-18 c0 -4 2 -6 6 -6 h4 c4 0 6 2 6 6 v18 z" fill="#cfe3ef" opacity="0.9" />
      <path d="M164 98 v-20 M160 100 l-6 -16 M168 100 l6 -18" stroke="#5a8a4a" strokeWidth="1.6" />
      <Flower x={164} y={76} r={9} petals={6} color="#f39ab4" />
      <Flower x={154} y={84} r={7} petals={5} color="#ffffff" />
      <Flower x={174} y={82} r={7} petals={5} color="#f7c6a3" />
      <Heart x={100} y={44} r={12} color="#e46f94" />
    </Scene>
  );
}

export function MomHeartArt({ className }: SceneProps) {
  const pts = Array.from({ length: 22 }, (_, i) => {
    const t = (i / 22) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    return { x: 100 + x * 4.2, y: 98 + y * 4.2 };
  });
  const colors = ["#f39ab4", "#ffffff", "#f7c6a3", "#e46f94", "#fbd3df"];
  return (
    <Scene label="A heart made of small pink, peach and white flowers" className={className}>
      <Bg id="mh-bg" from="#fff7f8" to="#f9e2e8" />
      {pts.map((p, i) => (
        <Leaf key={"l" + i} x={p.x} y={p.y} len={14} w={5} rot={i * 37} color="#7aa66a" />
      ))}
      {pts.map((p, i) => (
        <Flower key={i} x={p.x} y={p.y} r={8 + (i % 3) * 2} petals={i % 2 ? 5 : 6} color={colors[i % colors.length]} center="#f2c14e" rot={i * 21} />
      ))}
      <Heart x={100} y={98} r={10} color="#e46f94" />
      <Frame color="#c2577a" opacity={0.35} />
    </Scene>
  );
}

/* ------------------------------ Father's Day ---------------------------- */

export function DadTieArt({ className }: SceneProps) {
  return (
    <Scene label="A crisp shirt collar with a striped necktie" className={className}>
      <Bg id="dt-bg" from="#dfe8ef" to="#c6d5e0" />
      <path d="M30 200 V70 C60 56 80 50 100 50 C120 50 140 56 170 70 V200 Z" fill="#ffffff" />
      <path d="M100 52 L70 40 L58 84 L100 66 Z" fill="#f4f6f8" stroke="#d6dde4" />
      <path d="M100 52 L130 40 L142 84 L100 66 Z" fill="#f4f6f8" stroke="#d6dde4" />
      <path d="M90 62 h20 l-4 16 h-12 z" fill="#2f5568" />
      <path d="M94 78 h12 l14 86 l-20 22 l-20 -22 z" fill="#2f5568" />
      <defs>
        <clipPath id="dt-tie">
          <path d="M94 78 h12 l14 86 l-20 22 l-20 -22 z M90 62 h20 l-4 16 h-12 z" />
        </clipPath>
      </defs>
      <g clipPath="url(#dt-tie)" stroke="#f2d58a" strokeWidth="4">
        {Array.from({ length: 10 }, (_, k) => (
          <path key={k} d={"M60 " + (60 + k * 16) + " l80 -40"} />
        ))}
      </g>
    </Scene>
  );
}

export function DadToolsArt({ className }: SceneProps) {
  return (
    <Scene label="A red toolbox with a wrench, hammer and screwdriver" className={className}>
      <Bg id="dk-bg" from="#2f5568" to="#1f3b4d" />
      <g stroke="#ffffff" strokeOpacity="0.06" strokeWidth="1">
        {Array.from({ length: 10 }, (_, k) => (
          <path key={k} d={"M" + k * 22 + " 0 V200"} />
        ))}
      </g>
      <g transform="translate(100 160)">
        <rect x="-62" y="-50" width="124" height="54" rx="6" fill="#c8302f" />
        <rect x="-62" y="-50" width="124" height="12" rx="4" fill="#a8261f" />
        <rect x="-10" y="-34" width="20" height="8" rx="2" fill="#c9ced8" />
        <path d="M-30 -50 v-16 h60 v16" stroke="#3a3a3a" strokeWidth="6" fill="none" strokeLinejoin="round" />
      </g>
      <g transform="translate(64 66) rotate(-30)">
        <rect x="-4" y="0" width="8" height="54" rx="3" fill="#aab1bf" />
        <path d="M-12 -6 a12 12 0 1 1 24 0 h-6 v8 h-12 v-8 z" fill="#aab1bf" />
      </g>
      <g transform="translate(136 62) rotate(28)">
        <rect x="-4" y="0" width="8" height="56" rx="3" fill="#a5743f" />
        <path d="M-18 -10 h30 c4 0 6 2 6 6 v6 h-36 z" fill="#5a6070" />
      </g>
      <g transform="translate(100 56)">
        <rect x="-5" y="0" width="10" height="26" rx="4" fill="#f2c230" />
        <rect x="-1.5" y="26" width="3" height="26" fill="#c9ced8" />
      </g>
    </Scene>
  );
}

export function DadCoffeeArt({ className }: SceneProps) {
  return (
    <Scene label="A mug of coffee, a folded newspaper and reading glasses" className={className}>
      <Bg id="dc-bg" from="#f4eee4" to="#e3d6c2" />
      <path d="M22 170 l20 -60 h96 l-20 60 z" fill="#ffffff" stroke="#d6cbb8" />
      <path d="M48 124 h70 M44 136 h50 M40 148 h66 M36 160 h40" stroke="#b9ae9a" strokeWidth="3" strokeLinecap="round" />
      <rect x="98" y="132" width="22" height="18" fill="#cfc6b4" />
      <g transform="translate(146 160)">
        <path d="M-24 0 v-44 h48 v44 c0 6 -4 10 -10 10 h-28 c-6 0 -10 -4 -10 -10 z" fill="#2f5568" />
        <path d="M24 -36 h6 c8 0 10 6 10 12 s-4 12 -10 12 h-6" stroke="#2f5568" strokeWidth="6" fill="none" />
        <ellipse cx="0" cy="-44" rx="24" ry="4" fill="#5a3a22" />
        <path d="M-8 -54 q-6 -10 2 -18 q6 -6 0 -14 M6 -54 q-6 -10 2 -18" stroke="#b9ae9a" strokeWidth="2" fill="none" strokeLinecap="round" />
        <rect x="-10" y="-30" width="20" height="10" rx="2" fill="#f2d58a" />
      </g>
      <g transform="translate(70 92)" stroke="#3a3a3a" strokeWidth="2.6" fill="#cfe3ef" fillOpacity="0.4">
        <circle cx="-14" cy="0" r="11" />
        <circle cx="14" cy="0" r="11" />
        <path d="M-3 0 q3 -4 6 0 M-25 -2 l-14 -8 M25 -2 l14 -8" fill="none" />
      </g>
    </Scene>
  );
}

/* ------------------------------ Other holiday --------------------------- */

export function HolGarlandArt({ className }: SceneProps) {
  const bulbs = Array.from({ length: 9 }, (_, i) => i);
  return (
    <Scene label="A garland draped across the top with glowing lights" className={className}>
      <Bg id="og-bg" from="#1c2a44" to="#33486c" />
      <Stars n={30} seed={101} h={200} color="#f4e7c0" />
      {[0, 1].map((row) => (
        <g key={row}>
          <path d={"M-6 " + (30 + row * 70) + " Q100 " + (90 + row * 70) + " 206 " + (30 + row * 70)} stroke="#2f6b45" strokeWidth="10" fill="none" />
          <path d={"M-6 " + (30 + row * 70) + " Q100 " + (90 + row * 70) + " 206 " + (30 + row * 70)} stroke="#4a8a5a" strokeWidth="4" fill="none" strokeDasharray="3 4" />
          {bulbs.map((i) => {
            const t = (i + 0.5) / 9;
            const x = -6 + 212 * t;
            const y = 30 + row * 70 + (1 - Math.pow(2 * t - 1, 2)) * 30 + 8;
            const c = ["#f4d78a", "#e46f6f", "#8fc0f0", "#f6a347", "#b38ae0"][(i + row) % 5];
            return (
              <g key={i}>
                <circle cx={x} cy={y + 4} r="9" fill={c} opacity="0.25" />
                <rect x={x - 2} y={y - 6} width="4" height="4" fill="#5a6070" />
                <ellipse cx={x} cy={y + 3} rx="4" ry="6" fill={c} />
              </g>
            );
          })}
        </g>
      ))}
      <polygon transform="translate(100 170)" points={starPoints(12, 0.45)} fill="#f4d78a" />
    </Scene>
  );
}

export function HolCalendarArt({ className }: SceneProps) {
  return (
    <Scene label="A calendar page with one date circled and a gold star" className={className}>
      <Bg id="oc-bg" from="#7a3b5c" to="#4f2440" />
      <Stars n={16} seed={103} h={200} color="#f4d78a" />
      <g transform="translate(100 108)">
        <rect x="-62" y="-62" width="124" height="128" rx="10" fill="#ffffff" />
        <rect x="-62" y="-62" width="124" height="30" rx="10" fill="#c94f6a" />
        <rect x="-62" y="-42" width="124" height="10" fill="#c94f6a" />
        <rect x="-36" y="-72" width="8" height="20" rx="4" fill="#5a6070" />
        <rect x="28" y="-72" width="8" height="20" rx="4" fill="#5a6070" />
        {Array.from({ length: 20 }, (_, i) => (
          <rect key={i} x={-52 + (i % 5) * 22} y={-22 + Math.floor(i / 5) * 20} width="14" height="10" rx="2" fill="#efe6dc" />
        ))}
        <circle cx="13" cy="-17" r="14" fill="none" stroke="#c94f6a" strokeWidth="3" />
        <polygon transform="translate(13 -17)" points={starPoints(7)} fill="#e9b33a" />
      </g>
    </Scene>
  );
}

export function HolStarsArt({ className }: SceneProps) {
  return (
    <Scene label="A ribbon banner under a sky of gold stars" className={className}>
      <Bg id="os-bg" from="#24354f" to="#4a5f86" />
      <Stars n={40} seed={107} h={200} color="#f4e7c0" />
      {[[48, 46, 14], [150, 40, 18], [100, 70, 10], [30, 120, 8], [172, 116, 10]].map(([x, y, r], i) => (
        <polygon key={i} transform={"translate(" + x + " " + y + ") rotate(" + i * 9 + ")"} points={starPoints(r, 0.45)} fill="#f4d78a" />
      ))}
      <path d="M20 134 h24 l-8 12 l8 12 h-30 z" fill="#5a2a44" />
      <path d="M180 134 h-24 l8 12 l-8 12 h30 z" fill="#5a2a44" />
      <path d="M36 122 Q100 108 164 122 V150 Q100 136 36 150 Z" fill="#7a3b5c" />
      <path d="M44 128 Q100 116 156 128" stroke="#f4d78a" strokeWidth="1.4" fill="none" strokeDasharray="2 3" />
      <path d="M44 144 Q100 132 156 144" stroke="#f4d78a" strokeWidth="1.4" fill="none" strokeDasharray="2 3" />
      <polygon transform="translate(100 129)" points={starPoints(7)} fill="#f4d78a" />
      <Bunting y={176} sag={6} colors={["#f4d78a", "#c94f6a", "#8fc0f0"]} n={11} size={9} />
    </Scene>
  );
}
