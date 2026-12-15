import { Bunny, Scene, Snow, Stars, type SceneProps } from "./shared";
import { Bg, Candle, Flower, Glow, Ground, Leaf } from "./kit";

/** v6.22: extra designs for kinds that had fewer than three. */

export function MidnightClockArt({ className }: SceneProps) {
  return (
    <Scene label="A clock about to strike midnight with gold confetti and stars" className={className}>
      <Bg id="nyc-bg" from="#0f1838" to="#24305e" />
      <Stars n={30} seed={201} h={200} />
      <Glow id="nyc-g" cx={100} cy={96} r={74} color="#f2d27a" opacity={0.35} />
      <circle cx="100" cy="96" r="54" fill="#fbf4e2" stroke="#c9a227" strokeWidth="6" />
      {Array.from({ length: 12 }, (_, k) => {
        const a = (k * Math.PI) / 6;
        return <path key={k} d={"M" + (100 + Math.sin(a) * 42) + " " + (96 - Math.cos(a) * 42) + " L" + (100 + Math.sin(a) * 48) + " " + (96 - Math.cos(a) * 48)} stroke="#2a2a3a" strokeWidth={k % 3 ? 2 : 3.6} strokeLinecap="round" />;
      })}
      <path d="M100 96 L100 56" stroke="#2a2a3a" strokeWidth="4" strokeLinecap="round" />
      <path d="M100 96 L96 62" stroke="#2a2a3a" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="100" cy="96" r="4" fill="#c9a227" />
      {Array.from({ length: 22 }, (_, i) => (
        <rect key={i} x={(i * 37) % 196} y={150 + ((i * 13) % 44)} width="5" height="2.4" rx="1" fill={["#f2d27a", "#ffffff", "#e8a6c8"][i % 3]} transform={"rotate(" + (i * 41) + " " + ((i * 37) % 196) + " " + (150 + ((i * 13) % 44)) + ")"} />
      ))}
    </Scene>
  );
}

export function MenorahWindowArt({ className }: SceneProps) {
  return (
    <Scene label="A lit menorah in a window on a snowy night" className={className}>
      <Bg id="hw2-bg" from="#13234a" to="#20386a" />
      <Snow n={22} seed={203} />
      <rect x="30" y="30" width="140" height="130" rx="6" fill="#2a4a7a" stroke="#e8dcc0" strokeWidth="6" />
      <rect x="36" y="36" width="128" height="118" fill="#f6e2b0" opacity="0.25" />
      <path d="M100 36 V68 M36 96 H62 M138 96 H164" stroke="#e8dcc0" strokeWidth="4" opacity="0.8" />
      <Glow id="hw2-g" cx={100} cy={100} r={60} color="#ffd66b" opacity={0.45} />
      <path d="M100 96 v40 M70 136 h60" stroke="#c9a227" strokeWidth="4" strokeLinecap="round" />
      {[-4, -3, -2, -1, 1, 2, 3, 4].map((k) => (
        <path key={k} d={"M100 132 Q" + (100 + k * 7) + " 132 " + (100 + k * 7) + " 96"} stroke="#c9a227" strokeWidth="2.4" fill="none" />
      ))}
      {[-4, -3, -2, -1, 1, 2, 3, 4].map((k) => (
        <Candle key={k} x={100 + k * 7} y={96} h={12} w={4} color="#7aa6e0" flame={0.5} />
      ))}
      <Candle x={100} y={86} h={12} w={4} color="#f6efe2" flame={0.5} />
      <rect x="22" y="158" width="156" height="10" rx="3" fill="#e8dcc0" />
      <path d="M24 158 q20 -8 40 0 q20 -8 40 0 q20 -8 40 0 q16 -6 32 0" fill="#ffffff" />
    </Scene>
  );
}

export function HarvestTableArt({ className }: SceneProps) {
  return (
    <Scene label="A harvest table with a pie, pumpkins, wheat and autumn leaves" className={className}>
      <Bg id="ht-bg" from="#f6dcb4" to="#e8b884" />
      {[[30, 30, 20], [170, 40, -30], [150, 20, 60], [44, 60, -50]].map(([x, y, r], i) => (
        <Leaf key={i} x={x} y={y} len={16} w={8} rot={r} color={["#c8642a", "#a8401f", "#d99a2a", "#8a5a1f"][i]} />
      ))}
      <rect x="0" y="120" width="200" height="80" fill="#8a5a2b" />
      <path d="M0 120 H200" stroke="#6b4320" strokeWidth="3" />
      <g transform="translate(100 120)">
        <ellipse cx="0" cy="0" rx="40" ry="11" fill="#e6c08a" />
        <path d="M-40 0 a40 11 0 0 0 80 0 v8 a40 11 0 0 1 -80 0 z" fill="#c8964a" />
        <ellipse cx="0" cy="-1" rx="34" ry="8" fill="#c8642a" />
        {[-24, -12, 0, 12, 24].map((d) => (
          <path key={d} d={"M" + d + " -6 q3 5 0 10"} stroke="#e6c08a" strokeWidth="2" fill="none" />
        ))}
      </g>
      {[[38, 112, 18, "#e07a2a"], [160, 108, 22, "#d9862a"], [178, 120, 12, "#f2a03a"]].map(([x, y, r, c], i) => (
        <g key={i}>
          <ellipse cx={Number(x)} cy={Number(y)} rx={Number(r)} ry={Number(r) * 0.8} fill={String(c)} />
          <path d={"M" + x + " " + (Number(y) - Number(r) * 0.8) + " v-6"} stroke="#5a3a1a" strokeWidth="3" strokeLinecap="round" />
          <path d={"M" + (Number(x) - Number(r) / 3) + " " + (Number(y) - Number(r) * 0.7) + " v" + Number(r) * 1.4 + " M" + (Number(x) + Number(r) / 3) + " " + (Number(y) - Number(r) * 0.7) + " v" + Number(r) * 1.4} stroke="#000000" strokeWidth="1" opacity="0.15" />
        </g>
      ))}
      {[-8, 0, 8].map((d) => (
        <g key={d} transform={"translate(" + (64 + d) + " 116) rotate(" + d * 2 + ")"}>
          <path d="M0 0 V-46" stroke="#d9a84a" strokeWidth="1.6" />
          {[0, 1, 2, 3].map((k) => (
            <ellipse key={k} cx={k % 2 ? 3 : -3} cy={-30 - k * 5} rx="2.4" ry="4" fill="#e8bc5a" />
          ))}
        </g>
      ))}
    </Scene>
  );
}

export function OakPicnicArt({ className }: SceneProps) {
  return (
    <Scene label="A family picnic blanket under a big oak tree" className={className}>
      <Bg id="op-bg" from="#cfeaf6" to="#fff4d6" />
      <Ground y={140} color="#7aa65a" back="#9cc27a" />
      <path d="M58 140 C62 110 60 92 56 76 M58 112 q-14 -10 -22 -20 M60 100 q14 -8 22 -18" stroke="#6b4320" strokeWidth="9" fill="none" strokeLinecap="round" />
      {[[56, 56, 34], [30, 72, 22], [86, 66, 26], [60, 34, 22], [36, 46, 18], [84, 42, 18]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? "#4f8a3a" : "#5c9a44"} />
      ))}
      <path d="M90 156 L180 146 L196 178 L100 190 Z" fill="#c8302f" />
      <g stroke="#ffffff" strokeWidth="3" opacity="0.7">
        <path d="M112 154 L122 188 M134 152 L144 186 M156 150 L166 184 M94 168 L188 158 M98 180 L192 170" />
      </g>
      <g transform="translate(142 150)">
        <rect x="-18" y="-16" width="36" height="20" rx="3" fill="#c89a5a" />
        <path d="M-12 -16 q12 -16 24 0" stroke="#8a5a2b" strokeWidth="3" fill="none" />
        <path d="M-18 -8 h36" stroke="#8a5a2b" strokeWidth="1.4" />
      </g>
      <circle cx="172" cy="34" r="16" fill="#ffd66b" />
    </Scene>
  );
}

export function FamilyPhotosArt({ className }: SceneProps) {
  const frames = [
    { x: 28, y: 36, w: 64, h: 52, r: -6, sky: "#bfe3f6" },
    { x: 104, y: 30, w: 70, h: 56, r: 5, sky: "#ffd9b0" },
    { x: 60, y: 104, w: 80, h: 62, r: -2, sky: "#d6ecc8" },
  ];
  return (
    <Scene label="Three framed family photos on a warm wall" className={className}>
      <Bg id="fp-bg" from="#f4e4cc" to="#ead2b0" />
      {frames.map((f, i) => (
        <g key={i} transform={"rotate(" + f.r + " " + (f.x + f.w / 2) + " " + (f.y + f.h / 2) + ")"}>
          <rect x={f.x - 5} y={f.y - 5} width={f.w + 10} height={f.h + 10} rx="3" fill="#8a5a2b" />
          <rect x={f.x} y={f.y} width={f.w} height={f.h} fill={f.sky} />
          <rect x={f.x} y={f.y + f.h * 0.7} width={f.w} height={f.h * 0.3} fill="#8ab86a" />
          {Array.from({ length: i + 2 }, (_, k) => {
            const n = i + 2;
            const cx = f.x + (f.w / (n + 1)) * (k + 1);
            const big = k % 2 === 0;
            return (
              <g key={k}>
                <circle cx={cx} cy={f.y + f.h * (big ? 0.42 : 0.52)} r={big ? 6 : 4.6} fill={["#e0b48a", "#a8714a", "#f0c8a0", "#7a4a2a"][k % 4]} />
                <path d={"M" + (cx - (big ? 8 : 6)) + " " + (f.y + f.h) + " q" + (big ? 8 : 6) + " -" + (f.h * (big ? 0.5 : 0.38)) + " " + (big ? 16 : 12) + " 0 z"} fill={["#c8302f", "#2f5a9a", "#5a9a3a", "#c9a227"][(k + i) % 4]} />
              </g>
            );
          })}
        </g>
      ))}
      <path d="M0 186 H200" stroke="#c8a87a" strokeWidth="6" />
    </Scene>
  );
}

export function MeadowBunnyArt({ className }: SceneProps) {
  return (
    <Scene label="The Easter Bunny in a spring meadow full of flowers" className={className}>
      <Bg id="em-bg" from="#d8f0fb" to="#fff6e0" />
      <circle cx="160" cy="36" r="16" fill="#ffe28a" />
      <Ground y={140} color="#8cc86a" back="#a8d888" />
      {[[24, 160, "#f39ab4"], [48, 176, "#f6d26a"], [150, 166, "#b8a0e8"], [176, 150, "#f39ab4"], [176, 182, "#ffffff"], [20, 186, "#b8a0e8"]].map(([x, y, c], i) => (
        <g key={i}>
          <path d={"M" + x + " " + y + " v14"} stroke="#4f8a3a" strokeWidth="1.6" />
          <Flower x={Number(x)} y={Number(y)} r={6} petals={5} color={String(c)} />
        </g>
      ))}
      <Bunny x={100} y={150} s={1.15} basket />
    </Scene>
  );
}

export function EggHuntArt({ className }: SceneProps) {
  const eggs = [[30, 168, "#f39ab4", -10], [70, 182, "#8fd0f0", 8], [146, 176, "#f6d26a", -6], [178, 160, "#b8a0e8", 12], [52, 150, "#9ae08a", 4]];
  return (
    <Scene label="The Easter Bunny peeking out from the grass during an egg hunt" className={className}>
      <Bg id="eh-bg" from="#e8f6d8" to="#fff6e0" />
      <path d="M0 50 q20 -16 40 0 q20 -16 40 0" stroke="#ffffff" strokeWidth="10" fill="none" opacity="0.6" />
      <Ground y={130} color="#7ab85a" back="#9cd07a" />
      <Bunny x={112} y={140} s={1.05} />
      {Array.from({ length: 30 }, (_, i) => (
        <path key={i} d={"M" + (i * 7) + " 200 l3 -" + (14 + (i % 4) * 4) + " l3 " + (14 + (i % 4) * 4)} fill="#5a9a3a" />
      ))}
      {eggs.map(([x, y, c, r], i) => (
        <g key={i} transform={"rotate(" + r + " " + x + " " + y + ")"}>
          <ellipse cx={Number(x)} cy={Number(y)} rx="8" ry="11" fill={String(c)} />
          <path d={"M" + (Number(x) - 8) + " " + y + " q4 -4 8 0 t8 0"} stroke="#ffffff" strokeWidth="1.6" fill="none" />
        </g>
      ))}
    </Scene>
  );
}

export function DinnerTableArt({ className }: SceneProps) {
  return (
    <Scene label="A dinner table set for friends, with candles and a centerpiece" className={className}>
      <Bg id="dt-bg" from="#3a2a4a" to="#5a3a52" />
      <Glow id="dt-g" cx={100} cy={96} r={80} color="#ffd66b" opacity={0.3} />
      <path d="M10 120 L190 120 L200 200 L0 200 Z" fill="#f6efe2" />
      <path d="M10 120 H190" stroke="#e0d6c0" strokeWidth="2" />
      {[50, 100, 150].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={160} rx="22" ry="8" fill="#ffffff" stroke="#d9cfb8" />
          <ellipse cx={x} cy={160} rx="14" ry="5" fill="#ece4d4" />
          <path d={"M" + (x - 28) + " 152 v14 M" + (x + 28) + " 152 v14"} stroke="#b8b0a0" strokeWidth="1.6" />
        </g>
      ))}
      <Candle x={80} y={118} h={30} w={6} color="#f6efe2" />
      <Candle x={120} y={118} h={30} w={6} color="#f6efe2" />
      <g transform="translate(100 118)">
        <ellipse cx="0" cy="0" rx="18" ry="4" fill="#c9a227" />
        <Flower x={-8} y={-10} r={6} petals={6} color="#e8a6c8" />
        <Flower x={6} y={-12} r={6} petals={6} color="#f6d26a" />
        <Flower x={0} y={-4} r={5} petals={5} color="#ffffff" />
        <Leaf x={-14} y={-4} len={10} w={4} rot={-60} />
        <Leaf x={14} y={-4} len={10} w={4} rot={60} />
      </g>
    </Scene>
  );
}
