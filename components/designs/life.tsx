import { Scene, Stars, starPoints, type SceneProps } from "./shared";
import { Bg, Candle, Flower, Frame, Glow, Ground, Heart, Leaf } from "./kit";

/** v6.22: Graduation, Retirement, Baby shower, Housewarming, Bar or Bat Mitzvah, Baptism, First Communion, Quinceañera, Going-away, Celebration of Life. */

/* ------------------------------- Graduation ----------------------------- */

function Cap({ x, y, s = 1, rot = 0, tassel = "#e9c46a" }: { x: number; y: number; s?: number; rot?: number; tassel?: string }) {
  return (
    <g transform={"translate(" + x + " " + y + ") rotate(" + rot + ") scale(" + s + ")"}>
      <path d="M-20 4 v12 c0 6 40 6 40 0 v-12" fill="#1f2340" />
      <polygon points="0,-14 36,0 0,14 -36,0" fill="#262b52" />
      <polygon points="0,-14 36,0 0,14 -36,0" fill="none" stroke="#3a4170" strokeWidth="1" />
      <circle cx="0" cy="0" r="2.4" fill={tassel} />
      <path d="M0 0 L26 6 V26" stroke={tassel} strokeWidth="1.8" fill="none" />
      <path d="M23 26 h6 l1 8 h-8 z" fill={tassel} />
    </g>
  );
}

export function GradCapArt({ className }: SceneProps) {
  return (
    <Scene label="A graduation cap with a gold tassel resting on a rolled diploma" className={className}>
      <Bg id="gc-bg" from="#1a2248" to="#2e3a74" />
      <Stars n={26} seed={151} h={200} color="#f2dc9a" />
      <Glow id="gc-glow" cx={100} cy={96} r={80} color="#f2dc9a" opacity={0.18} />
      <g transform="translate(100 148) rotate(-12)">
        <rect x="-60" y="-12" width="120" height="24" rx="12" fill="#f8f5ec" />
        <ellipse cx="60" cy="0" rx="6" ry="12" fill="#e6dfcb" />
        <ellipse cx="60" cy="0" rx="3" ry="7" fill="#d4cbb2" />
        <rect x="-10" y="-13" width="14" height="26" fill="#b5272d" />
        <path d="M-3 13 l-8 18 l6 -4 l4 6 z M-3 13 l8 18 l-6 -4 l-4 6 z" fill="#b5272d" />
      </g>
      <Cap x={100} y={82} s={1.7} rot={-6} />
    </Scene>
  );
}

export function GradTossArt({ className }: SceneProps) {
  return (
    <Scene label="Graduation caps tossed high into a bright blue sky" className={className}>
      <Bg id="gt-bg" from="#4a7fd0" to="#bcd8f6" />
      <circle cx="160" cy="40" r="18" fill="#fff1b8" opacity="0.9" />
      <path d="M20 160 q10 -8 22 -2 q8 -10 20 -2 q14 0 12 8 h-54 z M130 170 q10 -8 22 -2 q8 -10 20 -2 q14 0 12 8 h-54 z" fill="#ffffff" opacity="0.85" />
      <Cap x={56} y={60} s={1.05} rot={-24} />
      <Cap x={128} y={86} s={1.25} rot={18} tassel="#ffffff" />
      <Cap x={78} y={128} s={0.9} rot={8} tassel="#b5272d" />
      <Cap x={160} y={136} s={0.75} rot={-30} />
      <Cap x={38} y={118} s={0.6} rot={34} tassel="#ffffff" />
      {[[100, 30], [30, 30], [180, 96], [110, 160]].map(([x, y], i) => (
        <polygon key={i} transform={"translate(" + x + " " + y + ")"} points={starPoints(4, 0.4)} fill="#fff1b8" />
      ))}
    </Scene>
  );
}

export function GradBooksArt({ className }: SceneProps) {
  const books = [
    { w: 120, c: "#2e5a8a" },
    { w: 108, c: "#b5272d" },
    { w: 126, c: "#2f6b45" },
    { w: 100, c: "#7a4a8a" },
  ];
  return (
    <Scene label="A stack of books with a graduation cap and a diploma on top" className={className}>
      <Bg id="gb-bg" from="#f8f5ec" to="#e8e0cc" />
      <Frame color="#1a2248" opacity={0.4} />
      {books.map((b, i) => (
        <g key={i} transform={"translate(" + (100 + (i % 2 ? 4 : -4)) + " " + (172 - i * 20) + ")"}>
          <rect x={-b.w / 2} y="-18" width={b.w} height="18" rx="2" fill={b.c} />
          <rect x={-b.w / 2 + 4} y="-15" width={b.w - 8} height="3" fill="#ffffff" opacity="0.35" />
          <rect x={b.w / 2 - 8} y="-18" width="8" height="18" fill="#f8f5ec" />
          <path d={"M" + (b.w / 2 - 8) + " -14 h8 M" + (b.w / 2 - 8) + " -9 h8 M" + (b.w / 2 - 8) + " -4 h8"} stroke="#d4cbb2" strokeWidth="0.8" />
        </g>
      ))}
      <Cap x={96} y={74} s={1.3} rot={-4} />
      <g transform="translate(150 98) rotate(-20)">
        <rect x="-26" y="-6" width="52" height="12" rx="6" fill="#ffffff" stroke="#d4cbb2" />
        <rect x="-4" y="-7" width="8" height="14" fill="#e9c46a" />
      </g>
    </Scene>
  );
}

/* ------------------------------- Retirement ----------------------------- */

export function RetireBeachArt({ className }: SceneProps) {
  return (
    <Scene label="A striped beach chair facing a calm ocean at sunset" className={className}>
      <Bg id="rb-bg" from="#f6a96b" mid="#fbd49a" to="#fdeccb" />
      <circle cx="120" cy="104" r="28" fill="#fff1c4" />
      <rect x="0" y="108" width="200" height="40" fill="#5a9ec0" />
      <path d="M90 118 h60 M100 128 h40" stroke="#fff1c4" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      <path d="M0 148 Q100 136 200 148 V200 H0 Z" fill="#f2dcb0" />
      <g transform="translate(70 178)">
        <path d="M-24 0 L-8 -50 M24 0 L8 -14 M-30 -20 L30 -20" stroke="#8a6a4a" strokeWidth="3" strokeLinecap="round" />
        <path d="M-8 -50 L12 -16 L-2 -14 L-20 -46 Z" fill="#2f6b6b" />
        <path d="M-14 -48 L4 -15 M-4 -49 L12 -18" stroke="#ffffff" strokeWidth="3" />
      </g>
      <g transform="translate(150 150)">
        <path d="M0 0 V-58" stroke="#8a6a4a" strokeWidth="2" />
        <path d="M-34 -50 C-20 -72 20 -72 34 -50 Z" fill="#e0532f" />
        <path d="M-12 -66 L-12 -50 M12 -66 L12 -50" stroke="#ffffff" strokeWidth="6" opacity="0.8" />
      </g>
      <path d="M40 60 q4 -4 8 0 q4 -4 8 0 M60 44 q3 -3 6 0 q3 -3 6 0" stroke="#7a4a3a" strokeWidth="1.4" fill="none" />
    </Scene>
  );
}

export function RetireFishingArt({ className }: SceneProps) {
  return (
    <Scene label="A small rowboat with a fishing rod on a calm lake at dawn" className={className}>
      <Bg id="rf-bg" from="#cfe3ec" to="#f6ecd8" />
      <path d="M0 96 l30 -30 l20 18 l26 -34 l30 30 l20 -14 l26 24 l24 -20 l24 26 Z" fill="#7a9a8a" opacity="0.6" />
      <path d="M0 100 l24 -16 l26 10 l30 -20 l34 18 l26 -12 l30 14 l30 -8 v14 Z" fill="#5a7a6a" opacity="0.7" />
      <rect x="0" y="100" width="200" height="100" fill="#6a9ab0" />
      <path d="M20 130 h40 M120 150 h50 M40 176 h60" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      <g transform="translate(96 146)">
        <path d="M-40 -6 h80 l-12 18 h-56 z" fill="#a8562f" />
        <path d="M-40 -6 h80" stroke="#7a3a1f" strokeWidth="3" />
        <path d="M-20 -6 v-6 h40 v6" fill="#7a3a1f" />
        <path d="M10 -10 L64 -70" stroke="#3a2a20" strokeWidth="2" />
        <path d="M64 -70 Q72 -20 76 10" stroke="#3a3a3a" strokeWidth="0.8" fill="none" />
        <circle cx="76" cy="10" r="2.4" fill="#e0532f" />
        <path d="M-50 18 h100" stroke="#ffffff" strokeWidth="1.4" opacity="0.5" />
      </g>
      <circle cx="160" cy="40" r="14" fill="#fff6d8" />
    </Scene>
  );
}

export function RetireGardenArt({ className }: SceneProps) {
  return (
    <Scene label="A garden of flowers with a watering can and a sun hat" className={className}>
      <Bg id="rg-bg" from="#e4f2f2" to="#fbf3e6" />
      <circle cx="166" cy="36" r="16" fill="#ffe08a" />
      <Ground y={150} color="#7a9a4a" back="#9ab866" />
      {[[30, 140, "#e46f94"], [52, 132, "#f2c14e"], [148, 136, "#7a6ad0"], [170, 142, "#e46f94"], [124, 146, "#ffffff"]].map(([x, y, c], i) => (
        <g key={i}>
          <path d={"M" + x + " " + (Number(y) + 4) + " v26"} stroke="#4a7a3a" strokeWidth="2" />
          <Leaf x={Number(x)} y={Number(y) + 22} len={12} w={4} rot={40} color="#5a8a3a" />
          <Flower x={Number(x)} y={Number(y)} r={10} petals={6} color={String(c)} center="#f29b1f" />
        </g>
      ))}
      <g transform="translate(92 150)">
        <path d="M-26 0 v-34 c0 -4 4 -6 8 -6 h28 c4 0 8 2 8 6 v34 z" fill="#2f6b6b" />
        <path d="M18 -30 l30 -20 l4 4 l-30 24 z" fill="#2f6b6b" />
        <ellipse cx="52" cy="-48" rx="5" ry="3" fill="#24566f" transform="rotate(-35 52 -48)" />
        <path d="M-18 -40 c0 -16 28 -16 28 0" stroke="#24566f" strokeWidth="4" fill="none" />
        {[[58, -40], [62, -34], [56, -32]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.6" fill="#8fc0f0" />
        ))}
      </g>
      <g transform="translate(52 74) rotate(-12)">
        <ellipse cx="0" cy="8" rx="34" ry="8" fill="#e8c27a" />
        <path d="M-16 8 c0 -22 32 -22 32 0 z" fill="#f0d08a" />
        <rect x="-16" y="0" width="32" height="5" fill="#2f6b6b" />
      </g>
    </Scene>
  );
}

/* ------------------------------- Baby shower ---------------------------- */

function Onesie({ x, y, c, s = 1 }: { x: number; y: number; c: string; s?: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      <path d="M-14 0 l-10 8 l4 8 l7 -4 v22 c0 6 4 8 8 8 h10 c4 0 8 -2 8 -8 v-22 l7 4 l4 -8 l-10 -8 c-3 5 -8 6 -14 6 c-6 0 -11 -1 -14 -6 z" fill={c} />
      <path d="M-6 0 q6 6 12 0" stroke="#ffffff" strokeWidth="1.6" fill="none" opacity="0.8" />
      <rect x="-3" y="-4" width="2" height="6" fill="#c9a46a" />
    </g>
  );
}

export function OnesiesArt({ className }: SceneProps) {
  return (
    <Scene label="Tiny onesies hung on a clothesline with little hearts and stars" className={className}>
      <Bg id="bo-bg" from="#eaf4f7" to="#f9eef3" />
      <path d="M-4 66 Q100 92 204 66" stroke="#b9a68a" strokeWidth="1.6" fill="none" />
      <Onesie x={44} y={76} c="#a8cfe0" />
      <Onesie x={100} y={84} c="#f6c3cf" s={1.1} />
      <Onesie x={156} y={76} c="#f6e3a3" />
      {[[36, 30], [100, 32], [164, 30]].map(([x, y], i) => (
        <Heart key={i} x={x} y={y} r={6} color={["#f6c3cf", "#a8cfe0", "#f6c3cf"][i]} />
      ))}
      {[[70, 150], [130, 160], [30, 170], [176, 150], [100, 182]].map(([x, y], i) => (
        <polygon key={i} transform={"translate(" + x + " " + y + ")"} points={starPoints(5, 0.45)} fill={i % 2 ? "#f6e3a3" : "#a8cfe0"} />
      ))}
      <Frame color="#7fa9b8" opacity={0.4} />
    </Scene>
  );
}

export function StorkArt({ className }: SceneProps) {
  return (
    <Scene label="A stork carrying a bundle across a soft sky with clouds" className={className}>
      <Bg id="bs-bg" from="#cfe6f2" to="#fbeef2" />
      <path d="M14 150 q12 -10 26 -2 q10 -12 24 -2 q16 0 14 10 h-64 z" fill="#ffffff" />
      <path d="M120 170 q12 -10 26 -2 q10 -12 24 -2 q16 0 14 10 h-64 z" fill="#ffffff" />
      <path d="M150 40 q8 -6 16 0 q8 -6 14 2 h-30 z" fill="#ffffff" opacity="0.8" />
      <g transform="translate(96 84)">
        <path d="M-50 4 C-30 -20 -10 -18 0 -6 C10 -18 30 -26 56 -10 C30 -10 14 -2 6 8 Z" fill="#ffffff" stroke="#d8e2ea" />
        <path d="M30 -16 C40 -20 56 -16 64 -10" stroke="#1f1a17" strokeWidth="3" fill="none" />
        <ellipse cx="2" cy="4" rx="22" ry="10" fill="#ffffff" stroke="#d8e2ea" />
        <path d="M20 0 C30 -6 34 -18 30 -28" stroke="#ffffff" strokeWidth="6" fill="none" strokeLinecap="round" />
        <circle cx="30" cy="-30" r="7" fill="#ffffff" stroke="#d8e2ea" />
        <circle cx="32" cy="-31" r="1.2" fill="#1f1a17" />
        <path d="M36 -30 L58 -24 L36 -26 Z" fill="#f29b4a" />
        <path d="M48 -25 v22" stroke="#c9a46a" strokeWidth="1.4" />
        <path d="M-6 12 l-10 22 M4 12 l-4 20" stroke="#f29b4a" strokeWidth="2" />
        <g transform="translate(48 8)">
          <path d="M-14 -10 C-14 4 14 4 14 -10 C10 -6 -10 -6 -14 -10 Z" fill="#f6c3cf" />
          <path d="M-14 -10 C-6 -16 6 -16 14 -10 L0 -8 Z" fill="#fbdde4" />
          <circle cx="0" cy="-4" r="5" fill="#f2c7a5" />
          <circle cx="-1.6" cy="-5" r="0.7" fill="#3a2a20" />
          <circle cx="1.6" cy="-5" r="0.7" fill="#3a2a20" />
        </g>
      </g>
    </Scene>
  );
}

export function BabyBlocksArt({ className }: SceneProps) {
  const block = (x: number, y: number, c: string, glyph: "heart" | "star" | "moon", rot = 0) => (
    <g transform={"translate(" + x + " " + y + ") rotate(" + rot + ")"}>
      <rect x="-22" y="-22" width="44" height="44" rx="5" fill="#ffffff" />
      <rect x="-18" y="-18" width="36" height="36" rx="4" fill={c} />
      {glyph === "heart" && <Heart x={0} y={-1} r={10} color="#ffffff" />}
      {glyph === "star" && <polygon points={starPoints(12, 0.45)} fill="#ffffff" />}
      {glyph === "moon" && <path d="M4 -12 a12 12 0 1 0 6 22 a10 10 0 1 1 -6 -22 z" fill="#ffffff" />}
    </g>
  );
  return (
    <Scene label="Three soft-colored baby blocks with a heart, a star and a moon" className={className}>
      <Bg id="bk-bg" from="#f4f8fa" to="#f6ecf0" />
      <ellipse cx="100" cy="176" rx="76" ry="8" fill="#dfe6ea" />
      {block(70, 150, "#a8cfe0", "heart")}
      {block(124, 150, "#f6c3cf", "star", 4)}
      {block(96, 104, "#f6e3a3", "moon", -6)}
      <path d="M150 60 q10 -14 24 -4" stroke="#7fa9b8" strokeWidth="1.4" fill="none" />
      <circle cx="40" cy="50" r="12" fill="#f6c3cf" opacity="0.6" />
      <circle cx="58" cy="36" r="9" fill="#a8cfe0" opacity="0.6" />
      <circle cx="160" cy="44" r="10" fill="#f6e3a3" opacity="0.7" />
    </Scene>
  );
}

/* ------------------------------ Housewarming ---------------------------- */

export function WelcomeHomeArt({ className }: SceneProps) {
  return (
    <Scene label="A cozy house with a red door, warm windows and a heart over the door" className={className}>
      <Bg id="hh2-bg" from="#cfe3ee" to="#f4efe4" />
      <circle cx="160" cy="40" r="16" fill="#ffe08a" />
      <Ground y={160} color="#7aa65a" back="#94bb6e" />
      <g transform="translate(100 162)">
        <rect x="-50" y="-66" width="100" height="66" fill="#f6ecd6" />
        <polygon points="-60,-64 0,-110 60,-64" fill="#3f6b5a" />
        <rect x="26" y="-104" width="12" height="26" fill="#8a5a3a" />
        <rect x="-12" y="-40" width="24" height="40" rx="2" fill="#b5352a" />
        <circle cx="7" cy="-20" r="1.8" fill="#f2c14e" />
        {[-36, 22].map((x) => (
          <g key={x}>
            <rect x={x} y="-50" width="16" height="16" fill="#ffd98a" />
            <path d={"M" + (x + 8) + " -50 v16 M" + x + " -42 h16"} stroke="#f6ecd6" strokeWidth="2" />
          </g>
        ))}
        <Heart x={0} y={-56} r={6} color="#b5352a" />
      </g>
      <path d="M86 162 l-8 38 h44 l-8 -38 z" fill="#d9cbb0" />
      <Flower x={40} y={158} r={8} petals={5} color="#e46f94" />
      <Flower x={160} y={156} r={8} petals={5} color="#f2c14e" />
    </Scene>
  );
}

export function HouseKeysArt({ className }: SceneProps) {
  const key = (x: number, y: number, rot: number, c: string) => (
    <g transform={"translate(" + x + " " + y + ") rotate(" + rot + ")"}>
      <circle cx="0" cy="0" r="16" fill={c} />
      <circle cx="0" cy="0" r="6" fill="#f4efe4" />
      <rect x="14" y="-4" width="56" height="8" rx="2" fill={c} />
      <path d={"M52 4 v8 h6 v-4 h4 v6 h6 v-10"} fill={c} />
    </g>
  );
  return (
    <Scene label="Two house keys on a ring with a little house-shaped tag" className={className}>
      <Bg id="hk-bg" from="#f4efe4" to="#e4d8c0" />
      <Frame color="#3f6b5a" opacity={0.45} />
      <circle cx="74" cy="76" r="20" fill="none" stroke="#9aa0a8" strokeWidth="4" />
      {key(80, 100, 30, "#d9b44a")}
      {key(66, 96, 70, "#b9bec6")}
      <g transform="translate(56 58) rotate(-15)">
        <path d="M0 -4 l-2 -14" stroke="#9aa0a8" strokeWidth="2" />
        <path d="M-18 0 L0 -16 L18 0 V24 H-18 Z" fill="#3f6b5a" />
        <Heart x={0} y={6} r={6} color="#f6e7c1" />
      </g>
    </Scene>
  );
}

export function DoormatArt({ className }: SceneProps) {
  return (
    <Scene label="A welcome mat in front of a green door with potted plants on each side" className={className}>
      <Bg id="hd-bg" from="#f6efe2" to="#eadfc8" />
      <rect x="54" y="20" width="92" height="140" rx="4" fill="#2f4f44" />
      <rect x="62" y="28" width="76" height="56" rx="3" fill="none" stroke="#24403a" strokeWidth="2" />
      <rect x="62" y="92" width="76" height="60" rx="3" fill="none" stroke="#24403a" strokeWidth="2" />
      <circle cx="128" cy="96" r="4" fill="#d9b44a" />
      <rect x="44" y="12" width="112" height="10" rx="3" fill="#e4d8c0" />
      <rect x="0" y="160" width="200" height="40" fill="#cbb894" />
      <path d="M50 168 h100 l8 22 h-116 z" fill="#c8964a" />
      <path d="M58 172 h84 l5 14 h-94 z" fill="none" stroke="#8a5a2b" strokeWidth="1.5" />
      <Heart x={100} y={179} r={5} color="#8a5a2b" />
      {[26, 174].map((x) => (
        <g key={x}>
          <path d={"M" + (x - 14) + " 160 l3 -26 h22 l3 26 z"} fill="#c8642a" />
          <Leaf x={x} y={134} len={34} w={9} color="#3f7a4a" />
          <Leaf x={x} y={134} len={28} w={8} rot={-35} color="#4f8a5a" />
          <Leaf x={x} y={134} len={28} w={8} rot={35} color="#4f8a5a" />
        </g>
      ))}
    </Scene>
  );
}

/* --------------------------- Bar or Bat Mitzvah ------------------------- */

export function TorahArt({ className }: SceneProps) {
  return (
    <Scene label="An open Torah scroll with wooden handles under gold stars" className={className}>
      <Bg id="mt2-bg" from="#162e54" to="#24477a" />
      <Stars n={26} seed={161} h={200} color="#ecd27c" />
      <g transform="translate(100 112)">
        <rect x="-50" y="-44" width="100" height="84" fill="#f8f1dc" />
        {Array.from({ length: 9 }, (_, k) => (
          <path key={k} d={"M-40 " + (-34 + k * 8) + " H-6 M6 " + (-34 + k * 8) + " H40"} stroke="#b9ae8a" strokeWidth="2" strokeLinecap="round" />
        ))}
        {[-56, 56].map((x) => (
          <g key={x}>
            <rect x={x - 8} y="-48" width="16" height="92" rx="8" fill="#f0e6c8" />
            <rect x={x - 2} y="-64" width="4" height="124" rx="2" fill="#8a5a2b" />
            <ellipse cx={x} cy="-64" rx="7" ry="4" fill="#d9b44a" />
            <ellipse cx={x} cy="60" rx="7" ry="4" fill="#d9b44a" />
          </g>
        ))}
      </g>
      <g transform="translate(100 30)" fill="none" stroke="#ecd27c" strokeWidth="2">
        <polygon points="0,-12 10.4,6 -10.4,6" />
        <polygon points="0,12 10.4,-6 -10.4,-6" />
      </g>
    </Scene>
  );
}

export function StarOfDavidArt({ className }: SceneProps) {
  return (
    <Scene label="A golden Star of David glowing among stars" className={className}>
      <Bg id="ms2-bg" from="#0c1c36" to="#24477a" />
      <Stars n={40} seed={163} h={200} color="#ecd27c" />
      <Glow id="ms2-glow" cx={100} cy={100} r={78} color="#ecd27c" opacity={0.3} />
      <g transform="translate(100 100)" fill="none" stroke="#e3c04f" strokeWidth="9" strokeLinejoin="round">
        <polygon points="0,-52 45,26 -45,26" />
        <polygon points="0,52 45,-26 -45,-26" />
      </g>
      <g transform="translate(100 100)" fill="none" stroke="#fff1b8" strokeWidth="2" strokeLinejoin="round">
        <polygon points="0,-52 45,26 -45,26" />
        <polygon points="0,52 45,-26 -45,-26" />
      </g>
      <Frame color="#ecd27c" opacity={0.4} />
    </Scene>
  );
}

export function ChairLiftArt({ className }: SceneProps) {
  return (
    <Scene label="A chair lifted high in celebration with streamers and stars" className={className}>
      <Bg id="mc-bg" from="#24477a" to="#3e6aa6" />
      <Stars n={24} seed={167} h={200} color="#ecd27c" />
      {["#ecd27c", "#ffffff", "#8fc0f0"].map((c, i) => (
        <path key={i} d={"M" + (20 + i * 60) + " 0 q20 30 -6 60 q-20 30 8 60"} stroke={c} strokeWidth="2.4" fill="none" opacity="0.6" />
      ))}
      <g transform="translate(100 96) rotate(-8)">
        <rect x="-24" y="-40" width="48" height="8" rx="3" fill="#c9a227" />
        <rect x="-22" y="-34" width="6" height="34" fill="#c9a227" />
        <rect x="16" y="-34" width="6" height="34" fill="#c9a227" />
        <rect x="-28" y="0" width="56" height="8" rx="3" fill="#d9b44a" />
        <rect x="-26" y="8" width="5" height="30" fill="#c9a227" />
        <rect x="21" y="8" width="5" height="30" fill="#c9a227" />
        <rect x="-18" y="-32" width="36" height="30" fill="#2f5a9a" />
      </g>
      {[-1, 1].map((d) => (
        <g key={d} transform={"translate(" + (100 + d * 44) + " 170)"}>
          <circle cx="0" cy="-36" r="9" fill="#f2c7a5" />
          <path d="M-12 0 v-22 c0 -6 24 -6 24 0 v22 z" fill={d < 0 ? "#ffffff" : "#ecd27c"} />
          <path d={"M" + -d * 6 + " -24 L" + -d * 30 + " -60"} stroke="#f2c7a5" strokeWidth="5" strokeLinecap="round" />
        </g>
      ))}
    </Scene>
  );
}

/* ------------------------- Baptism or Christening ----------------------- */

function Dove({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      <path d="M-30 6 C-14 -2 6 -2 16 4 C26 10 30 4 36 0 C34 8 28 16 16 16 C0 18 -18 14 -30 6 Z" fill="#ffffff" stroke="#d8e0ea" />
      <path d="M-6 2 C-18 -20 -6 -40 14 -44 C8 -30 10 -14 6 2 Z" fill="#ffffff" stroke="#d8e0ea" />
      <path d="M0 -4 C-4 -20 4 -32 16 -36" stroke="#d8e0ea" fill="none" />
      <circle cx="28" cy="4" r="1.4" fill="#3a3a3a" />
      <path d="M36 0 l6 1 l-6 2 z" fill="#e8b84a" />
      <path d="M40 4 q8 4 10 12" stroke="#6a9a46" strokeWidth="1.6" fill="none" />
      <Leaf x={46} y={10} len={8} w={3} rot={120} color="#6a9a46" />
      <Leaf x={48} y={14} len={8} w={3} rot={60} color="#6a9a46" />
    </g>
  );
}

export function DoveArt({ className }: SceneProps) {
  return (
    <Scene label="A white dove carrying an olive branch through soft light" className={className}>
      <Bg id="pd-bg" from="#dce9f6" to="#f6f9fc" />
      <Glow id="pd-glow" cx={100} cy={70} r={90} color="#fff6d6" opacity={0.7} />
      {Array.from({ length: 12 }, (_, k) => (
        <path key={k} d={"M100 70 L" + (100 + Math.cos((k * Math.PI) / 6) * 120) + " " + (70 + Math.sin((k * Math.PI) / 6) * 120)} stroke="#f6e7b0" strokeWidth="6" opacity="0.25" />
      ))}
      <Dove x={92} y={100} s={1.6} />
      <Frame color="#8aa6c8" opacity={0.5} />
    </Scene>
  );
}

export function ShellWaterArt({ className }: SceneProps) {
  return (
    <Scene label="A scallop shell pouring a gentle stream of water with drops of light" className={className}>
      <Bg id="pw-bg" from="#eef4fa" to="#dce8f4" />
      <g transform="translate(86 70) rotate(-30)">
        <path d="M0 30 L-34 -6 C-30 -30 30 -30 34 -6 Z" fill="#f6e7d6" stroke="#d9c0a6" />
        {[-24, -12, 0, 12, 24].map((d) => (
          <path key={d} d={"M0 30 L" + d + " -22"} stroke="#d9c0a6" strokeWidth="1.4" />
        ))}
        <path d="M-6 30 h12 l-2 6 h-8 z" fill="#e8d4bc" />
      </g>
      <path d="M112 92 C120 120 116 150 120 176" stroke="#8fc0f0" strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.7" />
      <path d="M112 92 C120 120 116 150 120 176" stroke="#ffffff" strokeWidth="2" fill="none" opacity="0.8" />
      <ellipse cx="120" cy="180" rx="36" ry="7" fill="#a8cfe8" opacity="0.6" />
      <ellipse cx="120" cy="180" rx="20" ry="3.5" fill="#ffffff" opacity="0.7" />
      {[[100, 130], [138, 140], [132, 112], [96, 160]].map(([x, y], i) => (
        <path key={i} d={"M" + x + " " + (y - 5) + " q4 6 0 8 q-4 -2 0 -8 z"} fill="#8fc0f0" opacity="0.8" />
      ))}
      {[[40, 150], [160, 50], [50, 40]].map(([x, y], i) => (
        <polygon key={i} transform={"translate(" + x + " " + y + ")"} points={starPoints(4, 0.4)} fill="#e9cf7a" />
      ))}
    </Scene>
  );
}

function Lily({ x, y, s = 1, rot = 0, c = "#ffffff" }: { x: number; y: number; s?: number; rot?: number; c?: string }) {
  return (
    <g transform={"translate(" + x + " " + y + ") rotate(" + rot + ") scale(" + s + ")"}>
      {[-50, 0, 50, -25, 25].map((a, i) => (
        <path key={i} transform={"rotate(" + a + ")"} d="M0 0 C-6 -10 -6 -24 0 -32 C6 -24 6 -10 0 0 Z" fill={c} stroke="#dfe3e6" strokeWidth="0.8" opacity={i > 2 ? 0.9 : 1} />
      ))}
      <path d="M0 0 v-18 M-3 0 l-4 -16 M3 0 l4 -16" stroke="#c9a46a" strokeWidth="0.9" />
      <circle cx="0" cy="-18" r="1.4" fill="#d98a2a" />
      <circle cx="-7" cy="-16" r="1.4" fill="#d98a2a" />
      <circle cx="7" cy="-16" r="1.4" fill="#d98a2a" />
    </g>
  );
}

export function CrossLiliesArt({ className }: SceneProps) {
  return (
    <Scene label="A simple cross with white lilies at its base" className={className}>
      <Bg id="pc-bg" from="#f3f7fb" to="#e4edf6" />
      <Glow id="pc-glow" cx={100} cy={80} r={70} color="#fff6d6" opacity={0.8} />
      <rect x="92" y="34" width="16" height="110" rx="2" fill="#c9a46a" />
      <rect x="66" y="62" width="68" height="16" rx="2" fill="#c9a46a" />
      <rect x="94" y="36" width="4" height="106" fill="#e4c890" opacity="0.6" />
      <g stroke="#5a8a4a" strokeWidth="2">
        <path d="M70 186 C72 166 76 156 80 146 M130 186 C128 166 124 156 118 146 M100 190 V156" />
      </g>
      <Leaf x={78} y={176} len={22} w={6} rot={-40} color="#6a9a56" />
      <Leaf x={122} y={176} len={22} w={6} rot={40} color="#6a9a56" />
      <Lily x={80} y={150} rot={-30} />
      <Lily x={120} y={150} rot={30} />
      <Lily x={100} y={160} s={1.1} />
    </Scene>
  );
}

/* ----------------------------- First Communion -------------------------- */

export function ChaliceArt({ className }: SceneProps) {
  return (
    <Scene label="A golden chalice with a round host glowing above it" className={className}>
      <Bg id="fc-bg" from="#fbf8f0" to="#efe6d0" />
      <Glow id="fc-glow" cx={100} cy={60} r={70} color="#ffe9a8" opacity={0.7} />
      {Array.from({ length: 16 }, (_, k) => (
        <path key={k} d={"M100 58 L" + (100 + Math.cos((k * Math.PI) / 8) * 60) + " " + (58 + Math.sin((k * Math.PI) / 8) * 60)} stroke="#e9c870" strokeWidth="2" opacity="0.5" />
      ))}
      <circle cx="100" cy="58" r="22" fill="#ffffff" stroke="#e9d8a8" strokeWidth="2" />
      <path d="M100 46 v24 M88 58 h24" stroke="#d9b44a" strokeWidth="2.4" />
      <defs>
        <linearGradient id="fc-gold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b8892a" />
          <stop offset="0.5" stopColor="#f6dc8a" />
          <stop offset="1" stopColor="#b8892a" />
        </linearGradient>
      </defs>
      <path d="M70 92 h60 c0 28 -14 40 -30 42 c-16 -2 -30 -14 -30 -42 z" fill="url(#fc-gold)" />
      <rect x="95" y="132" width="10" height="20" fill="url(#fc-gold)" />
      <ellipse cx="100" cy="142" rx="10" ry="4" fill="#d9b44a" />
      <path d="M74 166 c4 -12 48 -12 52 0 z" fill="url(#fc-gold)" />
      <rect x="70" y="164" width="60" height="6" rx="3" fill="#b8892a" />
      <Frame color="#b8953a" opacity={0.45} />
    </Scene>
  );
}

export function CrossWheatArt({ className }: SceneProps) {
  const stalk = (x: number, rot: number) => (
    <g transform={"translate(" + x + " 180) rotate(" + rot + ")"}>
      <path d="M0 0 V-96" stroke="#c9a04a" strokeWidth="2" />
      {Array.from({ length: 7 }, (_, k) => (
        <g key={k}>
          <ellipse cx="-4" cy={-60 - k * 6} rx="3" ry="6" fill="#e3b85a" transform={"rotate(-25 -4 " + (-60 - k * 6) + ")"} />
          <ellipse cx="4" cy={-62 - k * 6} rx="3" ry="6" fill="#d9a84a" transform={"rotate(25 4 " + (-62 - k * 6) + ")"} />
        </g>
      ))}
    </g>
  );
  return (
    <Scene label="A cross framed by golden stalks of wheat" className={className}>
      <Bg id="fw-bg" from="#fbf8f0" to="#f1e6c8" />
      <Glow id="fw-glow" cx={100} cy={86} r={60} color="#ffffff" opacity={0.9} />
      <rect x="93" y="40" width="14" height="96" rx="2" fill="#ffffff" stroke="#e3d6b0" />
      <rect x="72" y="62" width="56" height="14" rx="2" fill="#ffffff" stroke="#e3d6b0" />
      {stalk(56, -18)}
      {stalk(70, -8)}
      {stalk(144, 18)}
      {stalk(130, 8)}
      <path d="M60 170 q40 -16 80 0" stroke="#b8953a" strokeWidth="4" fill="none" />
    </Scene>
  );
}

export function RosaryArt({ className }: SceneProps) {
  const beads = Array.from({ length: 30 }, (_, i) => {
    const t = (i / 30) * Math.PI * 2;
    return { x: 100 + Math.cos(t) * 54, y: 82 + Math.sin(t) * 44 };
  });
  return (
    <Scene label="A white and gold rosary laid in a soft oval" className={className}>
      <Bg id="fr-bg" from="#f7f3ea" to="#ebe2cc" />
      <Frame color="#b8953a" opacity={0.45} />
      {beads.map((b, i) => (
        <circle key={i} cx={b.x} cy={b.y} r={i % 10 === 0 ? 5 : 3.6} fill={i % 10 === 0 ? "#d9b44a" : "#ffffff"} stroke="#d6cbb0" strokeWidth="0.8" />
      ))}
      <path d="M100 126 V140" stroke="#d6cbb0" strokeWidth="1" />
      {[132, 140, 148].map((y) => (
        <circle key={y} cx="100" cy={y} r="3.6" fill="#ffffff" stroke="#d6cbb0" strokeWidth="0.8" />
      ))}
      <rect x="96" y="154" width="8" height="32" rx="1.5" fill="#d9b44a" />
      <rect x="88" y="162" width="24" height="7" rx="1.5" fill="#d9b44a" />
      <Flower x={100} y={82} r={14} petals={5} color="#ffffff" center="#e9c870" />
    </Scene>
  );
}

/* ------------------------------- Quinceañera ---------------------------- */

export function TiaraArt({ className }: SceneProps) {
  return (
    <Scene label="A sparkling tiara on a satin pillow with pink roses" className={className}>
      <Bg id="qt-bg" from="#521c4a" to="#8a2f72" />
      <Stars n={30} seed={171} h={200} color="#fbe3f0" />
      <path d="M30 160 C30 130 170 130 170 160 C170 184 30 184 30 160 Z" fill="#f6c3d9" />
      <path d="M40 158 C60 146 140 146 160 158" stroke="#ffffff" strokeWidth="2" fill="none" opacity="0.6" />
      <g transform="translate(100 138)">
        <path d="M-50 0 L-40 -30 L-24 -12 L-12 -44 L0 -18 L12 -44 L24 -12 L40 -30 L50 0 Z" fill="#e8e4f0" stroke="#c9c2d8" strokeWidth="1.5" />
        <path d="M-50 0 Q0 10 50 0" stroke="#c9c2d8" strokeWidth="3" fill="none" />
        {[[-40, -30], [-12, -44], [12, -44], [40, -30]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3.6" fill="#f6c3d9" />
        ))}
        <path d="M0 -22 l5 8 l-5 8 l-5 -8 z" fill="#c94f8a" />
        <circle cx="-24" cy="-14" r="2.6" fill="#8fc0f0" />
        <circle cx="24" cy="-14" r="2.6" fill="#8fc0f0" />
      </g>
      {[[44, 170], [156, 170]].map(([x, y], i) => (
        <g key={i}>
          <Leaf x={x} y={y} len={16} w={5} rot={i ? 60 : -60} color="#4a7a3a" />
          <circle cx={x} cy={y - 4} r="9" fill="#e46f94" />
          <path d={"M" + (x - 5) + " " + (y - 4) + " a5 5 0 1 1 10 0"} stroke="#c94f7a" strokeWidth="1.4" fill="none" />
        </g>
      ))}
    </Scene>
  );
}

export function BallGownArt({ className }: SceneProps) {
  return (
    <Scene label="A full pink ball gown with sparkles on a dress form" className={className}>
      <Bg id="qg-bg" from="#fff1f6" to="#f6d6e6" />
      {Array.from({ length: 16 }, (_, i) => (
        <polygon key={i} transform={"translate(" + ((i * 53) % 190 + 5) + " " + ((i * 37) % 150 + 10) + ")"} points={starPoints(2.6, 0.4)} fill="#d9b44a" />
      ))}
      <rect x="98" y="20" width="4" height="16" fill="#8a6a5a" />
      <path d="M86 36 h28 l-4 38 h-20 z" fill="#c94f8a" />
      <path d="M86 36 q14 8 28 0" stroke="#ffffff" strokeWidth="2" fill="none" opacity="0.6" />
      <rect x="88" y="70" width="24" height="6" rx="3" fill="#d9b44a" />
      <path d="M90 76 C70 110 40 150 34 182 h132 C160 150 130 110 110 76 Z" fill="#e46f9e" />
      <path d="M100 76 C92 120 70 160 64 182 M100 76 C108 120 130 160 136 182 M100 76 V182" stroke="#c94f8a" strokeWidth="1.4" fill="none" opacity="0.6" />
      <path d="M34 182 q22 -10 44 0 q22 -10 44 0 q22 -10 44 0" stroke="#ffffff" strokeWidth="2" fill="none" opacity="0.7" />
    </Scene>
  );
}

export function FifteenRosesArt({ className }: SceneProps) {
  return (
    <Scene label="A golden number fifteen surrounded by pink roses" className={className}>
      <Bg id="qr-bg" from="#521c4a" to="#7a2f6a" />
      <Stars n={24} seed={173} h={200} color="#fbe3f0" />
      <text x="100" y="128" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontSize="92" fontWeight="700" fill="#f6d27a">
        15
      </text>
      {[[40, 150], [60, 166], [100, 172], [140, 166], [160, 150], [30, 60], [170, 56]].map(([x, y], i) => (
        <g key={i}>
          <Leaf x={x} y={y + 8} len={14} w={5} rot={i % 2 ? 50 : -50} color="#4a7a3a" />
          <circle cx={x} cy={y} r={i > 4 ? 7 : 10} fill={i % 2 ? "#f6c3d9" : "#e46f94"} />
          <path d={"M" + (x - 5) + " " + y + " a5 5 0 1 1 10 0 a3 3 0 1 1 -6 0"} stroke="#c94f7a" strokeWidth="1.2" fill="none" />
        </g>
      ))}
    </Scene>
  );
}

/* ------------------------------ Going-away party ------------------------ */

export function SuitcaseArt({ className }: SceneProps) {
  return (
    <Scene label="A vintage suitcase covered in travel stickers" className={className}>
      <Bg id="ga-bg" from="#cfe6f6" to="#eef6fb" />
      <path d="M20 50 q12 -10 26 -2 q10 -12 24 -2 q16 0 14 10 h-64 z" fill="#ffffff" />
      <path d="M130 36 q12 -10 26 -2 q10 -12 24 -2 q16 0 14 10 h-64 z" fill="#ffffff" />
      <g transform="translate(100 140)">
        <path d="M-14 -50 v-12 h28 v12" stroke="#5a3a22" strokeWidth="5" fill="none" />
        <rect x="-60" y="-50" width="120" height="78" rx="10" fill="#b5703f" />
        <rect x="-60" y="-50" width="120" height="78" rx="10" fill="none" stroke="#8a4f28" strokeWidth="2" />
        <rect x="-40" y="-50" width="8" height="78" fill="#8a4f28" />
        <rect x="32" y="-50" width="8" height="78" fill="#8a4f28" />
        <circle cx="-14" cy="-24" r="12" fill="#2f6fa8" />
        <path d="M-20 -24 h12 M-14 -30 v12" stroke="#ffffff" strokeWidth="1.6" />
        <rect x="2" y="-6" width="26" height="16" rx="2" fill="#f6cf6b" transform="rotate(-8 15 2)" />
        <polygon transform="translate(-10 12)" points={starPoints(7, 0.45)} fill="#e0532f" />
        <rect x="8" y="-38" width="18" height="12" rx="6" fill="#ffffff" />
        <rect x="-62" y="28" width="12" height="6" rx="2" fill="#3a2a20" />
        <rect x="50" y="28" width="12" height="6" rx="2" fill="#3a2a20" />
      </g>
    </Scene>
  );
}

export function PlaneCloudsArt({ className }: SceneProps) {
  return (
    <Scene label="A small plane flying over soft clouds trailing a dotted path" className={className}>
      <Bg id="gp-bg" from="#6aa8e0" to="#d4eafa" />
      <path d="M10 170 C50 120 90 160 120 120 S170 70 150 60" stroke="#ffffff" strokeWidth="2.4" fill="none" strokeDasharray="4 6" opacity="0.9" />
      <g transform="translate(150 58) rotate(-24)">
        <path d="M-30 0 C-30 -6 20 -8 32 -2 C36 0 36 2 32 4 C20 8 -30 6 -30 0 Z" fill="#ffffff" />
        <path d="M-4 -2 L-16 -26 L-8 -26 L12 -2 Z" fill="#e0532f" />
        <path d="M-4 4 L-16 26 L-8 26 L12 4 Z" fill="#e0532f" />
        <path d="M-26 -1 L-34 -14 L-28 -14 L-18 -1 Z" fill="#e0532f" />
        {[-14, -6, 2, 10, 18].map((x) => (
          <circle key={x} cx={x} cy="-1" r="1.6" fill="#6aa8e0" />
        ))}
      </g>
      <path d="M0 176 q20 -18 44 -8 q14 -20 40 -8 q20 -14 40 0 q20 -16 40 0 q20 -6 36 6 V200 H0 Z" fill="#ffffff" />
      <path d="M20 120 q10 -8 22 -2 q8 -10 20 -2 q14 0 12 8 h-54 z" fill="#ffffff" opacity="0.85" />
    </Scene>
  );
}

export function MapPinArt({ className }: SceneProps) {
  return (
    <Scene label="A folded map with a dotted route and a red pin" className={className}>
      <Bg id="gm-bg" from="#dfeef8" to="#c3e0f4" />
      <g transform="translate(100 104)">
        <path d="M-70 -50 L-24 -60 L24 -50 L70 -60 V54 L24 64 L-24 54 L-70 64 Z" fill="#f8f2e0" />
        <path d="M-24 -60 V54 M24 -50 V64" stroke="#e0d4b0" strokeWidth="2" />
        <path d="M-70 -50 L-24 -60 V54 L-70 64 Z" fill="#eadfc0" />
        <path d="M24 -50 L70 -60 V54 L24 64 Z" fill="#eadfc0" />
        <path d="M-60 20 C-50 -10 -40 30 -20 -4 C-4 -30 10 14 30 -10 C40 -22 50 -24 54 -30" stroke="#2f6fa8" strokeWidth="2.4" fill="none" strokeDasharray="4 4" />
        <path d="M-56 -30 q10 -6 20 0 q-4 10 -20 0 z M30 30 q12 -8 24 0 q-6 10 -24 0 z" fill="#9fcf8a" opacity="0.7" />
        <circle cx="-60" cy="20" r="4" fill="#2f6fa8" />
        <g transform="translate(54 -30)">
          <path d="M0 0 C-12 -14 -10 -30 0 -30 C10 -30 12 -14 0 0 Z" fill="#e0532f" />
          <circle cx="0" cy="-20" r="4" fill="#ffffff" />
        </g>
      </g>
    </Scene>
  );
}

/* --------------------------- Celebration of Life ------------------------ */

export function MemorialCandleArt({ className }: SceneProps) {
  return (
    <Scene label="A single white candle glowing softly beside a sprig of greenery" className={className}>
      <Bg id="cc-bg" from="#3e4c46" to="#5f7268" />
      <Glow id="cc-glow" cx={100} cy={74} r={80} color="#ffe8b0" opacity={0.35} />
      <rect x="0" y="160" width="200" height="40" fill="#34403b" />
      <ellipse cx="100" cy="162" rx="44" ry="6" fill="#2a3430" />
      <Candle x={100} y={160} h={78} w={30} color="#f7f4ec" drip="#ebe6da" flame={1.9} />
      <Leaf x={58} y={162} len={30} w={8} rot={-60} color="#7a8f7a" />
      <Leaf x={64} y={162} len={24} w={7} rot={-30} color="#8fa38f" />
      <Leaf x={142} y={162} len={30} w={8} rot={60} color="#7a8f7a" />
      <Frame color="#e6dcc0" opacity={0.35} />
    </Scene>
  );
}

export function WhiteLiliesArt({ className }: SceneProps) {
  return (
    <Scene label="White lilies with soft green leaves on a pale background" className={className}>
      <Bg id="cl-bg" from="#f4f6f4" to="#e3e9e5" />
      <g stroke="#7a8f7a" strokeWidth="2" fill="none">
        <path d="M100 196 C98 160 92 120 76 92 M100 196 C102 150 110 110 126 84 M100 196 V100" />
      </g>
      <Leaf x={96} y={170} len={38} w={8} rot={-30} color="#8fa38f" />
      <Leaf x={104} y={160} len={38} w={8} rot={30} color="#7a8f7a" />
      <Lily x={76} y={92} s={1.5} rot={-30} />
      <Lily x={126} y={84} s={1.5} rot={28} />
      <Lily x={100} y={100} s={1.25} rot={0} c="#fbfbf8" />
      <Frame color="#5f7268" opacity={0.35} />
    </Scene>
  );
}

export function QuietSunsetArt({ className }: SceneProps) {
  return (
    <Scene label="A calm sunset over still water in soft, muted colors" className={className}>
      <Bg id="cs-bg" from="#c9cfd6" mid="#e8d9c8" to="#f2e6d6" />
      <circle cx="100" cy="112" r="30" fill="#f6e2c0" />
      <rect x="0" y="112" width="200" height="88" fill="#8fa0a8" />
      <path d="M72 124 h56 M80 136 h40 M88 148 h24" stroke="#f6e2c0" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      <path d="M0 112 l30 -14 l24 8 l30 -12 l40 10 l30 -8 l46 12 Z" fill="#7a8a88" opacity="0.7" />
      <path d="M40 60 q4 -4 8 0 q4 -4 8 0" stroke="#6a7a78" strokeWidth="1.4" fill="none" />
    </Scene>
  );
}
