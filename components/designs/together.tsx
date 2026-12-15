import { Scene, Stars, starPoints, type SceneProps } from "./shared";
import { Bg, Bunting, Clip, Flame, Glow, Leaf } from "./kit";

/** v6.22: Super Bowl party, Block party, Game night, Barbecue. */

function Football({ x, y, s = 1, rot = 0 }: { x: number; y: number; s?: number; rot?: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ") rotate(" + rot + ") scale(" + s + ")"}>
      <path d="M-30 0 C-20 -18 20 -18 30 0 C20 18 -20 18 -30 0 Z" fill="#8a4a24" />
      <path d="M-30 0 C-20 -18 20 -18 30 0" stroke="#6b3518" strokeWidth="1.5" fill="none" />
      <path d="M-22 -6 q-3 6 0 12 M22 -6 q3 6 0 12" stroke="#ffffff" strokeWidth="2.4" fill="none" />
      <path d="M-10 0 H10" stroke="#ffffff" strokeWidth="2" />
      {[-6, -2, 2, 6].map((d) => (
        <path key={d} d={"M" + d + " -4 v8"} stroke="#ffffff" strokeWidth="1.8" />
      ))}
    </g>
  );
}

export function FootballArt({ className }: SceneProps) {
  return (
    <Scene label="A football flying toward yellow goalposts over a green field" className={className}>
      <Bg id="sf-bg" from="#16304a" to="#2c5a7a" />
      <Stars n={20} seed={181} h={90} />
      <path d="M0 130 L200 130 L200 200 L0 200 Z" fill="#2f7a3a" />
      {[0, 1, 2, 3, 4].map((k) => (
        <path key={k} d={"M" + (100 - (k - 2) * 20) + " 130 L" + (100 - (k - 2) * 60) + " 200"} stroke="#ffffff" strokeWidth="1.4" opacity="0.6" />
      ))}
      <path d="M0 150 H200 M0 176 H200" stroke="#ffffff" strokeWidth="1.4" opacity="0.5" />
      <g stroke="#f2c230" strokeWidth="5" fill="none" strokeLinecap="round">
        <path d="M130 132 V100 M106 100 H154 M106 100 V40 M154 100 V40" />
      </g>
      <path d="M40 160 C60 100 100 70 130 64" stroke="#ffffff" strokeWidth="1.4" fill="none" strokeDasharray="3 5" opacity="0.7" />
      <Football x={128} y={62} s={0.9} rot={-25} />
    </Scene>
  );
}

export function GameSnacksArt({ className }: SceneProps) {
  return (
    <Scene label="A bowl of chips, a bowl of salsa and a football-shaped plate of wings" className={className}>
      <Bg id="ss-bg" from="#1d4a27" to="#2f6b3a" />
      <g stroke="#ffffff" strokeWidth="1" opacity="0.2">
        {[30, 70, 110, 150, 190].map((y) => (
          <path key={y} d={"M0 " + y + " H200"} />
        ))}
      </g>
      <g transform="translate(62 128)">
        <ellipse cx="0" cy="-6" rx="44" ry="12" fill="#f2c230" />
        {[-30, -16, -2, 12, 26, -22, -6, 8, 20].map((d, i) => (
          <path key={i} d={"M" + d + " " + (-10 - (i % 3) * 5) + " l9 -10 l6 12 z"} fill={i % 2 ? "#f6d26a" : "#e8b83a"} />
        ))}
        <path d="M-46 -6 h92 c-4 24 -24 34 -46 34 c-22 0 -42 -10 -46 -34 z" fill="#c8302f" />
        <path d="M-46 -6 h92" stroke="#e8e2d0" strokeWidth="3" />
      </g>
      <g transform="translate(148 100)">
        <path d="M-26 0 h52 c-2 16 -12 22 -26 22 c-14 0 -24 -6 -26 -22 z" fill="#ffffff" />
        <ellipse cx="0" cy="0" rx="26" ry="7" fill="#d84a2a" />
        <circle cx="-8" cy="-1" r="2" fill="#5a9a3a" />
        <circle cx="6" cy="1" r="2" fill="#f2e06a" />
        <circle cx="10" cy="-2" r="1.6" fill="#5a9a3a" />
      </g>
      <g transform="translate(140 160)">
        <path d="M-40 0 C-28 -20 28 -20 40 0 C28 20 -28 20 -40 0 Z" fill="#8a4a24" />
        <path d="M-30 0 C-20 -12 20 -12 30 0 C20 12 -20 12 -30 0 Z" fill="#f6efe2" />
        {[-16, -4, 8, 18].map((d, i) => (
          <ellipse key={i} cx={d} cy={i % 2 ? 3 : -2} rx="7" ry="4" fill="#c8642a" transform={"rotate(" + (i * 30) + " " + d + " 0)"} />
        ))}
      </g>
    </Scene>
  );
}

export function StadiumArt({ className }: SceneProps) {
  return (
    <Scene label="Stadium lights shining over a packed stadium at night" className={className}>
      <Bg id="st-bg" from="#0c1a2e" to="#24406a" />
      <Stars n={24} seed={183} h={80} />
      {[30, 170].map((x) => (
        <g key={x}>
          <Glow id={"st-g" + x} cx={x} cy={40} r={46} color="#fff6d6" opacity={0.5} />
          <path d={"M" + x + " 52 V140"} stroke="#5a6070" strokeWidth="4" />
          <rect x={x - 16} y="30" width="32" height="20" rx="2" fill="#3a4050" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => <circle key={r + "-" + c} cx={x - 11 + c * 7.3} cy={35 + r * 5.4} r="2.2" fill="#fffbe6" />),
          )}
          <path d={"M" + x + " 50 L" + (x < 100 ? x + 80 : x - 80) + " 150 L" + (x < 100 ? x + 30 : x - 30) + " 150 Z"} fill="#fff6d6" opacity="0.08" />
        </g>
      ))}
      <path d="M0 120 C40 100 160 100 200 120 V200 H0 Z" fill="#2a3448" />
      <Clip id="st-cl">
        <g>
          {Array.from({ length: 70 }, (_, i) => (
            <circle key={i} cx={(i * 29) % 200} cy={118 + Math.floor(i / 7) * 3 + ((i * 7) % 5)} r="1.4" fill={["#c8302f", "#ffffff", "#f2c230", "#4a7fd0"][i % 4]} opacity="0.8" />
          ))}
        </g>
      </Clip>
      <path d="M20 200 C40 160 160 160 180 200 Z" fill="#2f7a3a" />
      <path d="M100 168 V200 M60 182 Q100 170 140 182" stroke="#ffffff" strokeWidth="1.2" opacity="0.6" fill="none" />
    </Scene>
  );
}

/* ------------------------------- Block party ---------------------------- */

export function StreetPartyArt({ className }: SceneProps) {
  const houses = [
    { x: 6, w: 46, c: "#e0532f" },
    { x: 54, w: 44, c: "#2f5a74" },
    { x: 100, w: 48, c: "#f2c230" },
    { x: 150, w: 46, c: "#5a9a6a" },
  ];
  return (
    <Scene label="A row of colorful houses with bunting strung across the street" className={className}>
      <Bg id="bp-bg" from="#bfe3f6" to="#fff4d6" />
      {houses.map((h, i) => (
        <g key={i}>
          <rect x={h.x} y={70} width={h.w} height={64} fill={h.c} />
          <polygon points={h.x - 3 + ",72 " + (h.x + h.w / 2) + ",46 " + (h.x + h.w + 3) + ",72"} fill="#5a3a2a" />
          <rect x={h.x + 7} y={84} width="12" height="12" fill="#fff6d6" />
          <rect x={h.x + h.w - 19} y={84} width="12" height="12" fill="#fff6d6" />
          <rect x={h.x + h.w / 2 - 6} y={110} width="12" height="24" fill="#3a2a20" />
        </g>
      ))}
      <Bunting y={58} sag={12} colors={["#e0532f", "#f2c230", "#2f9ad0", "#5ac06a", "#c94f8a"]} n={12} size={10} />
      <rect x="0" y="134" width="200" height="66" fill="#8a8f98" />
      <path d="M0 166 H200" stroke="#ffffff" strokeWidth="3" strokeDasharray="12 10" />
      <g transform="translate(64 168)">
        <rect x="-26" y="-12" width="52" height="5" fill="#ffffff" />
        <path d="M-22 -7 v16 M22 -7 v16" stroke="#cfcfcf" strokeWidth="2" />
        <circle cx="-12" cy="-16" r="5" fill="#e0532f" />
        <rect x="0" y="-22" width="10" height="10" rx="2" fill="#f2c230" />
      </g>
      {[[140, 160, "#c94f8a"], [160, 152, "#2f9ad0"], [150, 144, "#f2c230"]].map(([x, y, c], i) => (
        <g key={i}>
          <path d={"M" + x + " " + (Number(y) + 10) + " q-2 14 4 28"} stroke="#5a5a5a" strokeWidth="0.8" fill="none" />
          <ellipse cx={Number(x)} cy={Number(y)} rx="8" ry="10" fill={String(c)} />
        </g>
      ))}
    </Scene>
  );
}

export function BuntingBalloonsArt({ className }: SceneProps) {
  const balloons = [[46, 86, "#e0532f"], [70, 70, "#f2c230"], [92, 90, "#2f9ad0"], [126, 74, "#5ac06a"], [150, 92, "#c94f8a"]];
  return (
    <Scene label="Balloons and bunting over a picnic table on the sidewalk" className={className}>
      <Bg id="bb-bg" from="#fff4d6" to="#ffe1b3" />
      <Bunting y={14} sag={14} colors={["#e0532f", "#f2c230", "#2f9ad0", "#5ac06a"]} n={11} size={12} />
      {balloons.map(([x, y, c], i) => (
        <g key={i}>
          <path d={"M" + x + " " + (Number(y) + 16) + " C" + (Number(x) + 4) + " " + (Number(y) + 40) + " 100 130 100 140"} stroke="#8a7a6a" strokeWidth="0.8" fill="none" />
          <ellipse cx={Number(x)} cy={Number(y)} rx="13" ry="16" fill={String(c)} />
          <ellipse cx={Number(x) - 4} cy={Number(y) - 6} rx="3" ry="5" fill="#ffffff" opacity="0.4" />
        </g>
      ))}
      <rect x="0" y="150" width="200" height="50" fill="#d9cdb8" />
      <path d="M0 150 H200" stroke="#bfb29a" strokeWidth="2" />
      <path d="M30 154 h140 l6 10 h-152 z" fill="#ffffff" />
      <path d="M30 154 h140 l6 10 h-152 z" fill="#e0532f" opacity="0.2" />
      <path d="M44 164 v24 M156 164 v24" stroke="#8a5a2b" strokeWidth="4" />
      <ellipse cx="70" cy="152" rx="14" ry="4" fill="#f6efe2" />
      <path d="M120 152 v-14 h16 v14 z" fill="#ffffff" opacity="0.8" />
      <path d="M121 146 h14 v6 h-14 z" fill="#f2c230" />
    </Scene>
  );
}

export function SidewalkChalkArt({ className }: SceneProps) {
  return (
    <Scene label="Sidewalk chalk drawings of a sun, a hopscotch and a heart, with chalk sticks" className={className}>
      <Bg id="bc-bg" from="#a8aeb6" to="#8f959e" />
      <g stroke="#7a8088" strokeWidth="1.5">
        <path d="M0 66 H200 M0 132 H200 M66 0 V200 M132 0 V200" />
      </g>
      <g fill="none" strokeLinecap="round" strokeWidth="3.4">
        <circle cx="40" cy="40" r="16" stroke="#f6d26a" />
        {Array.from({ length: 8 }, (_, k) => (
          <path key={k} d={"M" + (40 + Math.cos((k * Math.PI) / 4) * 22) + " " + (40 + Math.sin((k * Math.PI) / 4) * 22) + " L" + (40 + Math.cos((k * Math.PI) / 4) * 30) + " " + (40 + Math.sin((k * Math.PI) / 4) * 30)} stroke="#f6d26a" />
        ))}
        <path d="M86 20 h28 v28 h-28 z M86 48 h28 v28 h-28 z M72 76 h28 v28 h-28 z M100 76 h28 v28 h-28 z M86 104 h28 v28 h-28 z" stroke="#ffffff" />
        <path d="M160 52 C140 36 146 18 160 26 C174 18 180 36 160 52 Z" stroke="#f39ab4" />
        <path d="M150 90 q20 -16 40 0 q-20 16 -40 0" stroke="#8fd0f0" />
        <path d="M20 120 q20 -20 40 0 t40 0" stroke="#9ae08a" />
      </g>
      <text x="100" y="94" textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="12" fontWeight="700" fill="#ffffff">3</text>
      {[["#e0532f", -20], ["#f2c230", 10], ["#2f9ad0", -5], ["#5ac06a", 25], ["#c94f8a", -35]].map(([c, r], i) => (
        <rect key={i} x={40 + i * 26} y={164 + (i % 2) * 8} width="22" height="8" rx="4" fill={String(c)} transform={"rotate(" + r + " " + (51 + i * 26) + " " + (168 + (i % 2) * 8) + ")"} />
      ))}
    </Scene>
  );
}

/* ------------------------------- Game night ----------------------------- */

function PlayingCard({ x, y, rot, suit, c }: { x: number; y: number; rot: number; suit: "heart" | "spade" | "diamond" | "club"; c: string }) {
  const glyph = { heart: "♥", spade: "♠", diamond: "♦", club: "♣" }[suit];
  return (
    <g transform={"translate(" + x + " " + y + ") rotate(" + rot + ")"}>
      <rect x="-26" y="-38" width="52" height="76" rx="6" fill="#ffffff" stroke="#e0dacb" />
      <text x="-18" y="-22" fontFamily="Georgia, serif" fontSize="14" fontWeight="700" fill={c}>A</text>
      <text x="0" y="12" textAnchor="middle" fontFamily="Georgia, serif" fontSize="34" fill={c}>{glyph}</text>
    </g>
  );
}

export function PlayingCardsArt({ className }: SceneProps) {
  return (
    <Scene label="A fan of four aces on a green felt table with chips" className={className}>
      <Bg id="gc2-bg" from="#1f5a3a" to="#14402a" />
      <Glow id="gc2-glow" cx={100} cy={100} r={80} color="#ffffff" opacity={0.12} />
      <PlayingCard x={70} y={104} rot={-24} suit="spade" c="#1f1a17" />
      <PlayingCard x={88} y={96} rot={-8} suit="heart" c="#c8302f" />
      <PlayingCard x={108} y={96} rot={8} suit="club" c="#1f1a17" />
      <PlayingCard x={126} y={104} rot={24} suit="diamond" c="#c8302f" />
      {[[40, 168, "#c8302f"], [56, 172, "#2f5a9a"], [150, 166, "#f2c230"], [166, 172, "#ffffff"]].map(([x, y, c], i) => (
        <g key={i}>
          <ellipse cx={Number(x)} cy={Number(y)} rx="12" ry="5" fill={String(c)} />
          <ellipse cx={Number(x)} cy={Number(y) - 3} rx="12" ry="5" fill={String(c)} stroke="#ffffff" strokeWidth="1" strokeDasharray="3 3" />
        </g>
      ))}
    </Scene>
  );
}

function Die({ x, y, s = 1, rot = 0, n }: { x: number; y: number; s?: number; rot?: number; n: number }) {
  const pips: Record<number, number[][]> = { 1: [[0, 0]], 2: [[-8, -8], [8, 8]], 3: [[-8, -8], [0, 0], [8, 8]], 4: [[-8, -8], [8, -8], [-8, 8], [8, 8]], 5: [[-8, -8], [8, -8], [0, 0], [-8, 8], [8, 8]], 6: [[-8, -8], [8, -8], [-8, 0], [8, 0], [-8, 8], [8, 8]] };
  return (
    <g transform={"translate(" + x + " " + y + ") rotate(" + rot + ") scale(" + s + ")"}>
      <rect x="-18" y="-18" width="36" height="36" rx="7" fill="#ffffff" stroke="#e0dacb" />
      {pips[n].map(([a, b], i) => (
        <circle key={i} cx={a} cy={b} r="3.4" fill={n === 1 ? "#c43a30" : "#251d48"} />
      ))}
    </g>
  );
}

export function DiceArt({ className }: SceneProps) {
  return (
    <Scene label="A pair of dice tumbling across a purple table with sparkles" className={className}>
      <Bg id="gd-bg" from="#251d48" to="#3b2f6b" />
      <Stars n={24} seed={191} h={200} color="#f6e6a8" />
      <Die x={78} y={96} s={1.6} rot={-16} n={5} />
      <Die x={130} y={120} s={1.35} rot={18} n={3} />
      <path d="M40 150 q30 10 60 0 M120 160 q20 8 44 0" stroke="#f6cf5a" strokeWidth="1.4" fill="none" opacity="0.6" />
      {[[50, 50], [150, 60], [170, 160]].map(([x, y], i) => (
        <polygon key={i} transform={"translate(" + x + " " + y + ")"} points={starPoints(5, 0.4)} fill="#f6cf5a" />
      ))}
    </Scene>
  );
}

export function BoardGameArt({ className }: SceneProps) {
  const colors = ["#c43a30", "#f6cf5a", "#2f9ad0", "#5ac06a"];
  return (
    <Scene label="A colorful board game with a winding path and game pieces" className={className}>
      <Bg id="gb2-bg" from="#3b2f6b" to="#251d48" />
      <rect x="24" y="24" width="152" height="152" rx="10" fill="#fbf7ef" />
      {Array.from({ length: 14 }, (_, i) => {
        const pts = [[40, 150], [62, 150], [84, 150], [106, 150], [128, 150], [150, 140], [150, 118], [128, 108], [106, 108], [84, 100], [62, 92], [52, 70], [70, 52], [100, 46]];
        const [x, y] = pts[i];
        return <rect key={i} x={x - 9} y={y - 9} width="18" height="18" rx="4" fill={colors[i % 4]} />;
      })}
      <g transform="translate(140 60)">
        <polygon points={starPoints(14, 0.45)} fill="#f6cf5a" stroke="#c9a227" />
      </g>
      {[[62, 140, "#c43a30"], [106, 98, "#2f9ad0"]].map(([x, y, c], i) => (
        <g key={i} transform={"translate(" + x + " " + y + ")"}>
          <path d="M-7 8 h14 l-3 -10 a5 5 0 1 0 -8 0 z" fill={String(c)} stroke="#ffffff" strokeWidth="1.4" />
        </g>
      ))}
      <Die x={150} y={160} s={0.55} rot={12} n={6} />
    </Scene>
  );
}

/* -------------------------------- Barbecue ------------------------------ */

export function GrillArt({ className }: SceneProps) {
  return (
    <Scene label="A kettle grill with burgers, hot dogs and rising smoke" className={className}>
      <Bg id="bq-bg" from="#fbe6c8" to="#f4d8b8" />
      <path d="M86 70 q-10 -16 4 -28 q10 -10 0 -24 M106 70 q-10 -16 4 -28 q10 -10 0 -24 M126 70 q-10 -16 4 -28" stroke="#ffffff" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.8" />
      <g transform="translate(106 110)">
        <path d="M-56 -6 h112 c0 36 -24 56 -56 56 c-32 0 -56 -20 -56 -56 z" fill="#1f1a17" />
        <rect x="-60" y="-10" width="120" height="6" rx="3" fill="#5a5a5a" />
        <ellipse cx="-30" cy="-16" rx="16" ry="6" fill="#7a3a1f" />
        <ellipse cx="-30" cy="-18" rx="14" ry="4" fill="#9a4a24" />
        <ellipse cx="2" cy="-15" rx="16" ry="6" fill="#7a3a1f" />
        <ellipse cx="2" cy="-17" rx="14" ry="4" fill="#9a4a24" />
        <rect x="22" y="-20" width="30" height="8" rx="4" fill="#c8642a" />
        <rect x="24" y="-28" width="28" height="8" rx="4" fill="#d9743a" />
        <path d="M-40 50 l-14 40 M40 50 l14 40 M0 50 v40" stroke="#1f1a17" strokeWidth="4" />
        <circle cx="-54" cy="90" r="5" fill="#3a3a3a" />
      </g>
      <Flame x={70} y={104} s={0.9} />
      <Flame x={140} y={104} s={0.8} />
      <rect x="0" y="194" width="200" height="6" fill="#7aa65a" />
    </Scene>
  );
}

export function SkewersCornArt({ className }: SceneProps) {
  return (
    <Scene label="Grilled skewers with peppers and onions beside ears of corn" className={className}>
      <Bg id="bs2-bg" from="#4a2e1f" to="#2e1a10" />
      <g stroke="#3a3a3a" strokeWidth="2.4">
        {Array.from({ length: 9 }, (_, k) => (
          <path key={k} d={"M10 " + (30 + k * 18) + " H190"} />
        ))}
      </g>
      {[[60, -20], [100, -14]].map(([y, r], i) => (
        <g key={i} transform={"translate(100 " + (y + 30) + ") rotate(" + r + ")"}>
          <path d="M-80 0 H80" stroke="#c9a46a" strokeWidth="3" />
          {[-56, -32, -8, 16, 40, 64].map((d, k) => (
            <rect key={k} x={d - 9} y="-9" width="18" height="18" rx="4" fill={["#c8302f", "#f2c230", "#5a9a3a", "#8a4a24", "#e8dcc8", "#c8302f"][k]} />
          ))}
          {[-56, -32, -8, 16, 40, 64].map((d, k) => (
            <path key={"g" + k} d={"M" + (d - 6) + " -9 l12 18"} stroke="#2a1a10" strokeWidth="1.4" opacity="0.6" />
          ))}
        </g>
      ))}
      {[[60, 164, -10], [140, 168, 8]].map(([x, y, r], i) => (
        <g key={i} transform={"translate(" + x + " " + y + ") rotate(" + (90 + r) + ")"}>
          <ellipse cx="0" cy="0" rx="10" ry="34" fill="#f2c230" />
          {[-24, -16, -8, 0, 8, 16, 24].map((d) => (
            <path key={d} d={"M-9 " + d + " h18"} stroke="#d9a01a" strokeWidth="1" />
          ))}
          {[-18, 2, 20].map((d) => (
            <path key={"c" + d} d={"M-8 " + d + " l16 4"} stroke="#5a3a1a" strokeWidth="2" opacity="0.6" />
          ))}
        </g>
      ))}
    </Scene>
  );
}

export function CheckeredPicnicArt({ className }: SceneProps) {
  return (
    <Scene label="A red checkered tablecloth with a burger, lemonade and a slice of watermelon" className={className}>
      <Clip id="cp-cl">
        <g>
          <rect width="200" height="200" fill="#ffffff" />
          {Array.from({ length: 10 }, (_, k) => (
            <rect key={"v" + k} x={k * 20} y="0" width="10" height="200" fill="#c8302f" opacity="0.55" />
          ))}
          {Array.from({ length: 10 }, (_, k) => (
            <rect key={"h" + k} x="0" y={k * 20} width="200" height="10" fill="#c8302f" opacity="0.55" />
          ))}
        </g>
      </Clip>
      <circle cx="100" cy="104" r="62" fill="#ffffff" stroke="#e8e2d6" strokeWidth="2" />
      <g transform="translate(96 108)">
        <path d="M-34 -4 C-34 -30 34 -30 34 -4 Z" fill="#e8a64a" />
        {[-20, -8, 4, 16].map((d) => (
          <ellipse key={d} cx={d} cy="-18" rx="1.4" ry="0.8" fill="#fff6d6" />
        ))}
        <path d="M-38 -4 q10 6 20 0 q10 6 20 0 q10 6 20 0 q10 6 18 0 v4 h-78 z" fill="#5a9a3a" />
        <rect x="-36" y="0" width="72" height="10" rx="4" fill="#6b3a1f" />
        <path d="M-34 10 h68 l-4 6 h-60 z" fill="#f2c230" />
        <path d="M-34 16 C-34 30 34 30 34 16 Z" fill="#e0a04a" />
      </g>
      <g transform="translate(160 48)">
        <rect x="-12" y="-18" width="24" height="34" rx="3" fill="#ffffff" opacity="0.9" stroke="#e0dacb" />
        <rect x="-10" y="-8" width="20" height="22" fill="#ffe26b" />
        <path d="M4 -24 l-2 20" stroke="#c94f8a" strokeWidth="2" />
      </g>
      <g transform="translate(40 168) rotate(-20)">
        <path d="M-22 0 A22 22 0 0 0 22 0 Z" fill="#3f8a3a" />
        <path d="M-18 0 A18 18 0 0 0 18 0 Z" fill="#e8455a" />
        {[-8, 0, 8].map((d) => (
          <ellipse key={d} cx={d} cy="6" rx="1" ry="1.8" fill="#2a1d18" />
        ))}
      </g>
      <Leaf x={150} y={176} len={16} w={6} rot={-30} color="#5a9a3a" />
    </Scene>
  );
}

