import { Scene, Stars, starPoints, type SceneProps } from "./shared";
import { Bg, Bunting, Candle, Clip, Flame, Flower, Frame, Glow, Ground, Leaf } from "./kit";

/** v6.22: Diwali, Holi, Kwanzaa, Saint Patrick's Day, Oktoberfest, and more Ramadan and Eid designs. */

/* -------------------------------- Diwali -------------------------------- */

function Diya({ x, y, s = 1, c = "#c8642a" }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      <Glow id={"dw-g-" + Math.round(x) + "-" + Math.round(y)} cx={0} cy={-14} r={22} color="#ffcf5a" opacity={0.45} />
      <path d="M-16 -4 C-14 6 14 6 16 -4 C10 -8 -10 -8 -16 -4 Z" fill={c} />
      <path d="M-16 -4 C-10 -1 10 -1 16 -4" stroke="#f6c45a" strokeWidth="1.4" fill="none" />
      <path d="M-10 1 h20" stroke="#f6c45a" strokeWidth="1" strokeDasharray="1.5 2" />
      <path d="M12 -6 l8 -3 l-4 5 z" fill={c} />
      <Flame x={17} y={-8} s={0.9} />
    </g>
  );
}

export function DiyasArt({ className }: SceneProps) {
  return (
    <Scene label="A row of glowing clay diyas with marigolds on a deep plum background" className={className}>
      <Bg id="dd-bg" from="#3a0f33" to="#6e1f55" />
      <Stars n={26} seed={111} h={110} color="#ffe2a0" />
      <path d="M0 26 Q50 46 100 30 T200 26" stroke="#f2a33a" strokeWidth="3" fill="none" />
      {Array.from({ length: 10 }, (_, i) => (
        <Flower key={i} x={10 + i * 20} y={34 + Math.sin(i) * 6} r={7} petals={10} color={i % 2 ? "#f29b1f" : "#f6c23a"} center="#d9661a" />
      ))}
      <rect x="0" y="150" width="200" height="50" fill="#2a0a25" />
      <path d="M0 150 H200" stroke="#f2a33a" strokeWidth="1.5" opacity="0.6" />
      <Diya x={44} y={146} s={1.1} />
      <Diya x={100} y={140} s={1.35} c="#b4502a" />
      <Diya x={156} y={146} s={1.1} />
      <Diya x={72} y={176} s={0.8} c="#b4502a" />
      <Diya x={128} y={176} s={0.8} />
    </Scene>
  );
}

export function RangoliArt({ className }: SceneProps) {
  const ring = (r: number, n: number, c: string, petal: number) =>
    Array.from({ length: n }, (_, i) => (
      <ellipse key={c + i} cx="0" cy={-r} rx={petal * 0.45} ry={petal} fill={c} transform={"rotate(" + (i * 360) / n + ")"} />
    ));
  return (
    <Scene label="A bright rangoli pattern of petals and dots with small diyas" className={className}>
      <Bg id="dr-bg" from="#fff3df" to="#f6dcb6" />
      <g transform="translate(100 100)">
        <circle r="82" fill="#7a1f55" opacity="0.08" />
        {ring(64, 16, "#d6336c", 14)}
        {ring(48, 12, "#f29b1f", 12)}
        {ring(32, 10, "#2f8a6a", 10)}
        {ring(18, 8, "#4a5fc1", 8)}
        <circle r="10" fill="#f6c23a" />
        <circle r="4" fill="#d6336c" />
        {Array.from({ length: 24 }, (_, i) => (
          <circle key={i} cx={Math.cos((i * Math.PI) / 12) * 80} cy={Math.sin((i * Math.PI) / 12) * 80} r="2.6" fill={i % 2 ? "#4a5fc1" : "#f29b1f"} />
        ))}
      </g>
      {[[22, 22], [178, 22], [22, 178], [178, 178]].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="10" fill="#ffcf5a" opacity="0.35" />
          <path d={"M" + (x - 8) + " " + (y + 2) + " q8 7 16 0 z"} fill="#c8642a" />
          <Flame x={x} y={y} s={0.6} />
        </g>
      ))}
    </Scene>
  );
}

export function SkyLanternsArt({ className }: SceneProps) {
  const lantern = (x: number, y: number, s: number, c: string) => (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      <path d="M0 -38 V-26" stroke="#f2c14e" strokeWidth="1.2" />
      <polygon points="0,-26 -18,-10 0,6 18,-10" fill={c} />
      <polygon points="0,-20 -11,-10 0,0 11,-10" fill="#fff1b8" opacity="0.75" />
      <path d="M-18 -10 h36" stroke="#f2c14e" strokeWidth="1" />
      {[-12, -6, 0, 6, 12].map((d) => (
        <path key={d} d={"M" + d * 0.6 + " 6 v" + (14 - Math.abs(d) * 0.4)} stroke={c} strokeWidth="1.6" />
      ))}
    </g>
  );
  return (
    <Scene label="Star-shaped paper lanterns glowing in a purple night sky" className={className}>
      <Bg id="dl-bg" from="#2a1040" to="#5e1f5c" />
      <Stars n={34} seed={113} h={200} color="#ffe2a0" />
      <Glow id="dl-glow" cx={100} cy={96} r={70} color="#ffb84a" opacity={0.3} />
      {lantern(100, 92, 1.7, "#f29b1f")}
      {lantern(46, 70, 1.1, "#d6336c")}
      {lantern(156, 66, 1.15, "#e8b42a")}
      {lantern(52, 150, 0.8, "#e8b42a")}
      {lantern(150, 150, 0.85, "#d6336c")}
      <path d="M0 186 Q100 170 200 186 V200 H0 Z" fill="#1d0a2a" />
    </Scene>
  );
}

/* --------------------------------- Holi --------------------------------- */

const HOLI = ["#ff4fa0", "#ffb52e", "#3fc4ff", "#7c5cff", "#3fd67a", "#ff6b3d"];

export function HoliCloudsArt({ className }: SceneProps) {
  const puffs = [[46, 70, 40, 0], [140, 56, 44, 1], [96, 120, 46, 2], [36, 150, 34, 3], [160, 140, 38, 4], [100, 40, 28, 5]];
  return (
    <Scene label="Bright clouds of pink, yellow, blue and green color powder" className={className}>
      <Bg id="hc-bg" from="#ffffff" to="#fff4e6" />
      {puffs.map(([x, y, r, c], i) => (
        <g key={i} fill={HOLI[c]} opacity="0.85">
          <circle cx={x} cy={y} r={r * 0.6} />
          <circle cx={x - r * 0.45} cy={y + r * 0.15} r={r * 0.42} />
          <circle cx={x + r * 0.45} cy={y + r * 0.1} r={r * 0.46} />
          <circle cx={x + r * 0.1} cy={y - r * 0.38} r={r * 0.38} />
        </g>
      ))}
      {Array.from({ length: 40 }, (_, i) => (
        <circle key={i} cx={(i * 47) % 196 + 2} cy={(i * 83) % 196 + 2} r={1 + (i % 3)} fill={HOLI[i % 6]} opacity="0.8" />
      ))}
    </Scene>
  );
}

export function HoliBowlsArt({ className }: SceneProps) {
  const bowls = [[52, 120, 0], [100, 108, 2], [148, 120, 4], [76, 160, 1], [124, 160, 3]];
  return (
    <Scene label="Brass bowls heaped with bright color powder for Holi" className={className}>
      <Bg id="hb-bg" from="#fff7ec" to="#ffe9d2" />
      {Array.from({ length: 30 }, (_, i) => (
        <circle key={i} cx={(i * 59) % 196 + 2} cy={(i * 31) % 80 + 6} r={2 + (i % 4)} fill={HOLI[i % 6]} opacity="0.55" />
      ))}
      {bowls.map(([x, y, c], i) => (
        <g key={i} transform={"translate(" + x + " " + y + ")"}>
          <path d="M-24 0 C-22 -24 22 -24 24 0 Z" fill={HOLI[c]} />
          <path d="M-12 -12 q4 -6 10 -4" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="2" fill="none" />
          <path d="M-28 0 h56 c-2 14 -14 20 -28 20 c-14 0 -26 -6 -28 -20 z" fill="#d9a53a" />
          <path d="M-28 0 h56" stroke="#f6d27a" strokeWidth="2" />
          <path d="M-20 8 h40" stroke="#b8862a" strokeWidth="1" strokeDasharray="2 3" />
        </g>
      ))}
    </Scene>
  );
}

export function HoliMarigoldsArt({ className }: SceneProps) {
  return (
    <Scene label="Garlands of marigolds with splashes of pink, blue and green color" className={className}>
      <Bg id="hm-bg" from="#fffaf0" to="#fff0dc" />
      <g opacity="0.75">
        <path d="M20 120 C10 90 40 70 60 90 C80 60 120 80 104 110 C130 112 128 150 96 150 C80 170 40 160 44 140 C20 146 10 130 20 120 Z" fill="#ff4fa0" />
        <path d="M120 60 C116 40 140 30 152 44 C170 30 192 50 180 66 C196 80 178 100 160 92 C150 106 126 100 128 86 C112 84 110 66 120 60 Z" fill="#3fc4ff" />
        <path d="M120 150 C118 132 140 126 150 138 C166 128 186 142 176 158 C186 172 166 184 152 174 C140 186 120 176 124 164 C112 160 112 150 120 150 Z" fill="#3fd67a" />
      </g>
      {[0, 1].map((row) => (
        <g key={row}>
          <path d={"M-4 " + (14 + row * 8) + " Q100 " + (60 + row * 10) + " 204 " + (14 + row * 8)} stroke="#3f7a3a" strokeWidth="1.4" fill="none" />
          {Array.from({ length: 11 }, (_, i) => {
            const t = (i + 0.5) / 11;
            const x = -4 + 208 * t;
            const y = 14 + row * 8 + (1 - Math.pow(2 * t - 1, 2)) * (23 + row * 1) * 2 * 0.95;
            return <Flower key={i} x={x} y={y} r={9} petals={12} color={(i + row) % 2 ? "#f29b1f" : "#f6c23a"} center="#d9661a" rot={i * 13} />;
          })}
        </g>
      ))}
      {[[40, 178], [100, 186], [160, 180]].map(([x, y], i) => (
        <Flower key={i} x={x} y={y} r={11} petals={12} color={i % 2 ? "#f6c23a" : "#f29b1f"} center="#d9661a" />
      ))}
    </Scene>
  );
}

/* -------------------------------- Kwanzaa ------------------------------- */

const KW = { red: "#b3261e", green: "#2e7d32", black: "#1f1a17", gold: "#e3b23c" };

export function KinaraArt({ className }: SceneProps) {
  const colors = [KW.red, KW.red, KW.red, KW.black, KW.green, KW.green, KW.green];
  return (
    <Scene label="A wooden kinara holding three red, one black and three green candles" className={className}>
      <Bg id="kk-bg" from="#1a2a12" to="#3a5226" />
      <Stars n={22} seed={121} h={90} color="#f4d27a" />
      <Glow id="kk-glow" cx={100} cy={70} r={80} color="#ffd36b" opacity={0.25} />
      <path d="M22 118 Q100 136 178 118 L170 128 Q100 146 30 128 Z" fill="#8a5a2b" />
      <path d="M86 132 h28 l8 34 h-44 z" fill="#7a4a22" />
      <rect x="64" y="164" width="72" height="10" rx="3" fill="#6b4024" />
      {colors.map((c, i) => {
        const x = 34 + i * 22;
        const lift = i === 3 ? 10 : Math.abs(3 - i) * -1;
        return <Candle key={i} x={x} y={122 + (Math.abs(3 - i) * 2) - (i === 3 ? 4 : 0)} h={46 + lift} w={9} color={c} />;
      })}
      <rect x="0" y="178" width="200" height="22" fill="#24180f" />
      <g>
        {Array.from({ length: 10 }, (_, k) => (
          <rect key={k} x={k * 20} y="178" width="10" height="22" fill={[KW.red, KW.gold, KW.green][k % 3]} opacity="0.9" />
        ))}
      </g>
    </Scene>
  );
}

export function KwanzaaHarvestArt({ className }: SceneProps) {
  return (
    <Scene label="A woven mat with fruit, ears of corn and the unity cup" className={className}>
      <Bg id="kh-bg" from="#f6ead2" to="#e6d2a8" />
      <path d="M14 124 L186 124 L196 186 L4 186 Z" fill="#c4923e" />
      <Clip id="kh-cl">
        <g>
          {Array.from({ length: 12 }, (_, k) => (
            <path key={k} d={"M" + (14 + k * 15) + " 124 l" + (-10 + k * 1.6) + " 62"} stroke={[KW.red, KW.green, KW.black][k % 3]} strokeWidth="5" />
          ))}
          {[0, 1, 2, 3].map((k) => (
            <path key={"h" + k} d={"M" + (12 - k * 2) + " " + (134 + k * 14) + " H" + (188 + k * 2)} stroke={KW.gold} strokeWidth="3" opacity="0.8" />
          ))}
        </g>
      </Clip>
      <g transform="translate(100 124)">
        <path d="M-12 -52 h24 c0 16 -4 24 -12 26 c-8 -2 -12 -10 -12 -26 z" fill={KW.gold} />
        <rect x="-2.5" y="-26" width="5" height="16" fill="#b8862a" />
        <ellipse cx="0" cy="-8" rx="12" ry="4" fill={KW.gold} />
      </g>
      {[[44, 118, -20], [62, 120, -6]].map(([x, y, r], i) => (
        <g key={i} transform={"translate(" + x + " " + y + ") rotate(" + r + ")"}>
          <ellipse cx="0" cy="-20" rx="7" ry="20" fill="#f2c230" />
          {[-30, -22, -14, -6].map((d) => (
            <path key={d} d={"M-6 " + d + " h12"} stroke="#d9a01a" strokeWidth="1" />
          ))}
          <path d="M-8 0 C-14 -14 -10 -30 -2 -40 M8 0 C14 -14 10 -30 2 -40" stroke="#7aa65a" strokeWidth="3" fill="none" />
        </g>
      ))}
      <circle cx="136" cy="114" r="12" fill="#c8302f" />
      <circle cx="154" cy="118" r="11" fill="#f29b1f" />
      <path d="M140 106 q8 -10 18 -4 q-4 12 -18 4 z" fill="#e8d44a" />
      <circle cx="122" cy="120" r="9" fill="#6b2a5a" />
      <Leaf x={136} y={102} len={10} w={4} rot={30} color="#3f7a3a" />
    </Scene>
  );
}

export function KenteArt({ className }: SceneProps) {
  return (
    <Scene label="A kente cloth pattern in red, gold, green and black with seven small candles" className={className}>
      <Clip id="ke-cl">
        <g>
          <rect width="200" height="200" fill={KW.gold} />
          {Array.from({ length: 10 }, (_, r) =>
            Array.from({ length: 10 }, (_, c) => {
              const k = (r + c) % 4;
              return (
                <g key={r + "-" + c}>
                  <rect x={c * 20} y={r * 20} width="20" height="20" fill={[KW.green, KW.gold, KW.red, KW.black][k]} />
                  {k === 1 && <path d={"M" + c * 20 + " " + (r * 20 + 10) + " h20 M" + (c * 20 + 10) + " " + r * 20 + " v20"} stroke={KW.black} strokeWidth="2" />}
                  {k === 3 && <rect x={c * 20 + 6} y={r * 20 + 6} width="8" height="8" fill={KW.gold} />}
                  {k === 0 && <path d={"M" + c * 20 + " " + (r * 20 + 4) + " h20 M" + c * 20 + " " + (r * 20 + 16) + " h20"} stroke={KW.gold} strokeWidth="1.5" />}
                </g>
              );
            }),
          )}
        </g>
      </Clip>
      <rect x="22" y="58" width="156" height="84" rx="12" fill="#fbf3e2" />
      <rect x="28" y="64" width="144" height="72" rx="8" fill="none" stroke={KW.gold} strokeWidth="1.5" />
      {[KW.red, KW.red, KW.red, KW.black, KW.green, KW.green, KW.green].map((c, i) => (
        <Candle key={i} x={46 + i * 18} y={124} h={i === 3 ? 34 : 28} w={7} color={c} />
      ))}
    </Scene>
  );
}

/* --------------------------- Saint Patrick's Day ------------------------ */

function Shamrock({ x, y, s = 1, c = "#2f9a4f", rot = 0 }: { x: number; y: number; s?: number; c?: string; rot?: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ") rotate(" + rot + ") scale(" + s + ")"}>
      <path d="M0 4 C2 12 4 18 8 24" stroke="#1d6b3a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {[0, 120, 240].map((a) => (
        <g key={a} transform={"rotate(" + a + ")"}>
          <path d="M0 0 C-12 -4 -14 -18 -6 -20 C-2 -21 0 -18 0 -15 C0 -18 2 -21 6 -20 C14 -18 12 -4 0 0 Z" fill={c} />
        </g>
      ))}
    </g>
  );
}

export function ShamrocksArt({ className }: SceneProps) {
  return (
    <Scene label="Bright green shamrocks scattered on a deeper green background" className={className}>
      <Bg id="sp-bg" from="#1f6a3c" to="#124326" />
      {[[40, 44, 0.8, -20], [150, 36, 0.7, 30], [170, 150, 0.9, -10], [30, 160, 0.7, 20], [100, 26, 0.5, 0], [70, 180, 0.5, 40], [184, 92, 0.5, -30], [14, 100, 0.5, 15]].map(([x, y, s, r], i) => (
        <Shamrock key={i} x={x} y={y} s={s} rot={r} c="#2a8048" />
      ))}
      <Glow id="sp-glow" cx={100} cy={100} r={70} color="#a8f0b8" opacity={0.25} />
      <Shamrock x={100} y={96} s={2.4} c="#3fb05e" />
      <Shamrock x={58} y={120} s={1.1} rot={-25} c="#4fc06c" />
      <Shamrock x={146} y={114} s={1.2} rot={20} c="#4fc06c" />
      {[[70, 70], [130, 60], [90, 160], [160, 80]].map(([x, y], i) => (
        <polygon key={i} transform={"translate(" + x + " " + y + ")"} points={starPoints(3, 0.4)} fill="#f2d36b" />
      ))}
    </Scene>
  );
}

export function RainbowGoldArt({ className }: SceneProps) {
  return (
    <Scene label="A rainbow arching over green hills to a pot of gold" className={className}>
      <Bg id="sr-bg" from="#bfe3f6" to="#eef8fc" />
      {["#e84a4a", "#f2963a", "#f2d23a", "#4fbf5a", "#3f8fe0", "#7a5cd0"].map((c, i) => (
        <path key={i} d={"M" + (20 + i * 8) + " 150 A" + (80 - i * 8) + " " + (86 - i * 8) + " 0 0 1 " + (180 - i * 8) + " 150"} stroke={c} strokeWidth="8" fill="none" />
      ))}
      <path d="M8 60 q10 -10 24 -4 q10 -10 22 0 q12 2 10 10 h-56 z" fill="#ffffff" />
      <path d="M150 40 q10 -10 22 -4 q10 -8 18 2 q8 2 6 8 h-46 z" fill="#ffffff" />
      <Ground y={160} color="#3f9a4f" back="#5fb86a" />
      <g transform="translate(160 176)">
        {[[-10, -26], [-2, -30], [6, -27], [-6, -32], [2, -34], [10, -30]].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx="6" ry="3" fill="#f2c230" stroke="#c99a1a" />
        ))}
        <path d="M-20 -24 h40 c2 16 -6 26 -20 26 c-14 0 -22 -10 -20 -26 z" fill="#2a2a2a" />
        <rect x="-22" y="-27" width="44" height="6" rx="3" fill="#3a3a3a" />
      </g>
      <Shamrock x={36} y={176} s={0.7} c="#2a8048" />
    </Scene>
  );
}

export function GreenHatArt({ className }: SceneProps) {
  return (
    <Scene label="A green top hat with a gold buckle and a four-leaf clover" className={className}>
      <Bg id="sh-bg" from="#f6f4e6" to="#e3e8cf" />
      <Frame color="#1d6b3a" opacity={0.45} />
      <g transform="translate(100 150)">
        <ellipse cx="0" cy="0" rx="62" ry="14" fill="#1d6b3a" />
        <path d="M-36 -2 V-80 C-36 -88 36 -88 36 -80 V-2 Z" fill="#2a8048" />
        <ellipse cx="0" cy="-80" rx="36" ry="8" fill="#3a9a5a" />
        <rect x="-36" y="-26" width="72" height="14" fill="#1f1a17" />
        <rect x="-10" y="-28" width="20" height="18" rx="2" fill="none" stroke="#f2c230" strokeWidth="4" />
      </g>
      <g transform="translate(148 82) rotate(20)">
        {[0, 90, 180, 270].map((a) => (
          <path key={a} transform={"rotate(" + a + ")"} d="M0 0 C-10 -4 -12 -16 -5 -18 C-2 -19 0 -16 0 -13 C0 -16 2 -19 5 -18 C12 -16 10 -4 0 0 Z" fill="#3fb05e" />
        ))}
        <path d="M0 0 C2 10 4 16 8 22" stroke="#1d6b3a" strokeWidth="2.4" fill="none" />
      </g>
      <Shamrock x={44} y={64} s={0.7} c="#3fb05e" rot={-20} />
    </Scene>
  );
}

/* ------------------------------ Oktoberfest ----------------------------- */

function Stein({ x, y, s = 1, rot = 0 }: { x: number; y: number; s?: number; rot?: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ") rotate(" + rot + ") scale(" + s + ")"}>
      <path d="M20 -44 h8 c8 0 10 6 10 14 v10 c0 8 -4 12 -10 12 h-8" stroke="#e8e2d0" strokeWidth="6" fill="none" />
      <rect x="-22" y="-52" width="44" height="52" rx="5" fill="#f2b33a" />
      <rect x="-22" y="-52" width="44" height="52" rx="5" fill="none" stroke="#e8e2d0" strokeWidth="3" />
      {[-12, 0, 12].map((d) => (
        <rect key={d} x={d - 2} y="-46" width="4" height="40" rx="2" fill="#ffffff" opacity="0.35" />
      ))}
      <path d="M-26 -52 c0 -10 8 -12 12 -8 c2 -8 12 -8 14 -2 c4 -6 14 -4 14 4 c6 0 10 4 8 8 z" fill="#ffffff" />
    </g>
  );
}

export function SteinsArt({ className }: SceneProps) {
  return (
    <Scene label="Two steins raised together under blue and white bunting" className={className}>
      <Bg id="ok-bg" from="#e8f1fb" to="#cfe1f3" />
      <Clip id="ok-cl">
        <g>
          {Array.from({ length: 12 }, (_, k) => (
            <polygon key={k} points={k * 18 + ",0 " + (k * 18 + 9) + ",10 " + k * 18 + ",20 " + (k * 18 - 9) + ",10"} fill={k % 2 ? "#2a5d9c" : "#ffffff"} />
          ))}
          {Array.from({ length: 12 }, (_, k) => (
            <polygon key={"b" + k} points={(k * 18 + 9) + ",10 " + (k * 18 + 18) + ",20 " + (k * 18 + 9) + ",30 " + k * 18 + ",20"} fill={k % 2 ? "#ffffff" : "#2a5d9c"} />
          ))}
        </g>
      </Clip>
      <Stein x={74} y={150} s={1.15} rot={14} />
      <Stein x={128} y={150} s={1.15} rot={-14} />
      {[[100, 72], [86, 62], [114, 60]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={3 + i} fill="#ffffff" opacity="0.9" />
      ))}
      <rect x="0" y="176" width="200" height="24" fill="#8a5a2b" />
      <path d="M0 176 H200" stroke="#6b4024" strokeWidth="2" />
    </Scene>
  );
}

function Pretzel({ x, y, s = 1, rot = 0 }: { x: number; y: number; s?: number; rot?: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ") rotate(" + rot + ") scale(" + s + ")"}>
      <path d="M-22 14 C-34 -4 -26 -26 -8 -22 C6 -18 10 -4 0 8 C-10 -4 -6 -18 8 -22 C26 -26 34 -4 22 14 C14 22 -14 22 -22 14 Z M-16 16 L16 -6 M16 16 L-16 -6" stroke="#a5582a" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-22 14 C-34 -4 -26 -26 -8 -22 C6 -18 10 -4 0 8 C-10 -4 -6 -18 8 -22 C26 -26 34 -4 22 14" stroke="#c8743a" strokeWidth="4" fill="none" strokeLinecap="round" />
      {[[-20, -10], [12, -14], [-4, 14], [20, 6], [-26, 4]].map(([a, b], i) => (
        <rect key={i} x={a} y={b} width="2.4" height="1.6" fill="#ffffff" transform={"rotate(" + i * 30 + " " + a + " " + b + ")"} />
      ))}
    </g>
  );
}

export function PretzelsArt({ className }: SceneProps) {
  return (
    <Scene label="Golden-brown pretzels on a wooden board with a little mustard" className={className}>
      <Bg id="op-bg" from="#f6efe2" to="#e6d6bc" />
      <Clip id="op-cl">
        <g>
          {Array.from({ length: 12 }, (_, k) => (
            <path key={k} d={"M" + (k * 20 - 10) + " 0 l10 10 l-10 10 l-10 -10 z"} fill={k % 2 ? "#2a5d9c" : "#ffffff"} opacity="0.85" />
          ))}
        </g>
      </Clip>
      <rect x="22" y="64" width="156" height="110" rx="14" fill="#b5803f" />
      <rect x="22" y="64" width="156" height="110" rx="14" fill="none" stroke="#8a5a2b" strokeWidth="2" />
      <path d="M30 90 H170 M30 120 H170 M30 150 H170" stroke="#9a6a30" strokeWidth="1" opacity="0.5" />
      <Pretzel x={72} y={110} s={1.15} rot={-10} />
      <Pretzel x={130} y={128} s={1.05} rot={12} />
      <ellipse cx="150" cy="86" rx="14" ry="8" fill="#f2f0ea" />
      <ellipse cx="150" cy="84" rx="10" ry="5" fill="#e8b82a" />
    </Scene>
  );
}

export function OktBuntingArt({ className }: SceneProps) {
  return (
    <Scene label="Blue and white diamond bunting with a gingerbread heart" className={className}>
      <Bg id="ob-bg" from="#ffffff" to="#e8f0f8" />
      <Bunting y={14} sag={18} colors={["#2a5d9c", "#ffffff"]} n={10} size={16} />
      <Bunting y={150} sag={12} colors={["#ffffff", "#2a5d9c"]} n={10} size={14} />
      <g transform="translate(100 100)">
        <path d="M0 4 C0 -10 -8 -24 -26 -24 C-46 -24 -54 -2 -42 16 C-32 32 -12 40 0 52 C12 40 32 32 42 16 C54 -2 46 -24 26 -24 C8 -24 0 -10 0 4 Z" fill="#a5582a" />
        <path d="M0 10 C0 -2 -6 -16 -24 -16 C-38 -16 -44 0 -36 12 C-28 24 -12 32 0 42 C12 32 28 24 36 12 C44 0 38 -16 24 -16 C6 -16 0 -2 0 10 Z" fill="none" stroke="#ffffff" strokeWidth="3" strokeDasharray="1 4" strokeLinecap="round" />
        <path d="M-22 -2 q22 14 44 0" stroke="#f2c230" strokeWidth="3" fill="none" />
        <circle cx="-14" cy="14" r="3" fill="#d83a4a" />
        <circle cx="14" cy="14" r="3" fill="#3a9a5a" />
        <circle cx="0" cy="22" r="3" fill="#f2c230" />
        <path d="M-18 -30 C-10 -48 10 -48 18 -30" stroke="#d83a4a" strokeWidth="2" fill="none" />
      </g>
    </Scene>
  );
}

/* --------------------------- Ramadan and Eid, more ----------------------- */

function Crescent({ x, y, r, c = "#f3d27a" }: { x: number; y: number; r: number; c?: string }) {
  return <path d={"M" + x + " " + (y - r) + " a" + r + " " + r + " 0 1 0 " + r * 0.55 + " " + r * 1.78 + " a" + r * 0.82 + " " + r * 0.82 + " 0 1 1 " + -r * 0.55 + " " + -r * 1.78 + " z"} fill={c} />;
}

function HangingLantern({ x, y, s = 1, glass = "#fff3c4" }: { x: number; y: number; s?: number; glass?: string }) {
  return (
    <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
      <line x1="0" y1="-40" x2="0" y2="-14" stroke="#e3c976" strokeWidth="1.2" />
      <path d="M-4 -14 h8 l4 5 h-16 z" fill="#d9b44a" />
      <path d="M-9 -9 h18 l-3 26 h-12 z" fill="#c9a03a" stroke="#8a6516" strokeWidth="0.8" />
      <path d="M-6 -6 h12 l-2 20 h-8 z" fill={glass} opacity="0.85" />
      <path d="M-6 17 h12 l-3 5 h-6 z" fill="#d9b44a" />
      <circle cx="0" cy="25" r="2" fill="#d9b44a" />
    </g>
  );
}

export function IftarTableArt({ className }: SceneProps) {
  return (
    <Scene label="Dates, a pot of tea and glasses on a table at sunset under a crescent moon" className={className}>
      <Bg id="it-bg" from="#123f35" mid="#7a5a3a" to="#e8a35a" />
      <Stars n={18} seed={131} h={70} color="#f6e7b8" />
      <Crescent x={150} y={40} r={18} />
      <path d="M0 120 l20 -10 v-14 h8 v-10 a10 10 0 0 1 20 0 v10 h8 v14 l20 10 z" fill="#0b2e26" opacity="0.7" />
      <path d="M120 120 l14 -8 v-30 h4 v30 l14 8 z M150 120 v-26 a12 12 0 0 1 24 0 v26 z" fill="#0b2e26" opacity="0.7" />
      <rect x="0" y="120" width="200" height="80" fill="#0f5a43" />
      <path d="M0 120 H200" stroke="#e3c976" strokeWidth="2" />
      <path d="M0 132 H200" stroke="#e3c976" strokeWidth="0.8" strokeDasharray="3 4" opacity="0.6" />
      <ellipse cx="66" cy="164" rx="40" ry="11" fill="#f7f3e6" />
      {[[48, 158], [58, 162], [68, 156], [78, 161], [88, 158], [62, 152], [74, 150]].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx="6" ry="3.4" fill="#5e2a16" transform={"rotate(" + (i * 25 - 30) + " " + x + " " + y + ")"} />
      ))}
      <g transform="translate(140 164)">
        <path d="M-14 0 C-18 -14 -12 -26 0 -26 C12 -26 18 -14 14 0 Z" fill="#d9b44a" />
        <path d="M14 -16 q12 -6 14 -18" stroke="#d9b44a" strokeWidth="3" fill="none" />
        <path d="M-6 -26 h12 l-3 -6 h-6 z" fill="#c9a03a" />
        <circle cx="0" cy="-34" r="2.4" fill="#c9a03a" />
      </g>
      {[110, 172].map((x) => (
        <g key={x}>
          <path d={"M" + (x - 6) + " 168 l2 -16 h8 l2 16 z"} fill="#f6dcc0" opacity="0.8" />
          <path d={"M" + (x - 5) + " 160 h10 l1 8 h-12 z"} fill="#b8441f" opacity="0.85" />
        </g>
      ))}
    </Scene>
  );
}

export function EidLanternsStarsArt({ className }: SceneProps) {
  return (
    <Scene label="Golden lanterns and stars hanging under a crescent moon" className={className}>
      <Bg id="el-bg" from="#0b3d2e" to="#1a7a58" />
      <Stars n={30} seed={137} h={200} color="#f6e7b8" />
      <Crescent x={100} y={34} r={20} />
      <HangingLantern x={40} y={70} s={1.3} />
      <HangingLantern x={100} y={110} s={1.6} />
      <HangingLantern x={160} y={76} s={1.3} />
      {[[70, 60, 6], [130, 54, 7], [24, 120, 5], [178, 128, 5]].map(([x, y, r], i) => (
        <g key={i}>
          <line x1={x} y1="0" x2={x} y2={y - r} stroke="#e3c976" strokeWidth="0.8" />
          <polygon transform={"translate(" + x + " " + y + ")"} points={starPoints(r, 0.45)} fill="#f6dc8a" />
        </g>
      ))}
      <path d="M0 184 q50 -14 100 0 t100 0 v16 h-200 z" fill="#06301f" />
    </Scene>
  );
}

export function EidSweetsArt({ className }: SceneProps) {
  return (
    <Scene label="A plate of Eid sweets beside wrapped gifts with gold ribbon" className={className}>
      <Bg id="es-bg" from="#fbf7ea" to="#efe6c8" />
      <Crescent x={160} y={32} r={14} c="#0f5a43" />
      {[[26, 20], [56, 34], [180, 70]].map(([x, y], i) => (
        <polygon key={i} transform={"translate(" + x + " " + y + ")"} points={starPoints(4, 0.45)} fill="#b8892a" />
      ))}
      <g transform="translate(138 150)">
        <rect x="-26" y="-34" width="52" height="40" rx="3" fill="#0f5a43" />
        <rect x="-4" y="-34" width="8" height="40" fill="#e3c976" />
        <rect x="-26" y="-18" width="52" height="7" fill="#e3c976" />
        <path d="M0 -34 c-10 -14 -22 -6 -12 0 z M0 -34 c10 -14 22 -6 12 0 z" fill="#e3c976" />
        <rect x="18" y="-14" width="30" height="20" rx="2" fill="#b8892a" />
        <rect x="30" y="-14" width="6" height="20" fill="#f7f3e6" />
      </g>
      <ellipse cx="66" cy="158" rx="50" ry="14" fill="#ffffff" stroke="#e3dcc2" />
      <ellipse cx="66" cy="156" rx="40" ry="9" fill="#f7f3e6" />
      {[[44, 150], [60, 146], [76, 150], [92, 148], [52, 140], [70, 138], [84, 140], [62, 130]].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="7" fill={i % 3 === 0 ? "#e8c27a" : i % 3 === 1 ? "#f2e2c0" : "#c9884a"} />
          <circle cx={x - 1} cy={y - 2} r="1.4" fill={i % 2 ? "#7aa65a" : "#ffffff"} />
        </g>
      ))}
      <Frame color="#0f5a43" opacity={0.4} />
    </Scene>
  );
}

export function EidFeastArt({ className }: SceneProps) {
  return (
    <Scene label="A long table set for a shared Eid feast under hanging lanterns" className={className}>
      <Bg id="ef-bg" from="#0b3d40" to="#155e63" />
      <Stars n={22} seed={139} h={90} color="#f6e7b8" />
      <Crescent x={36} y={32} r={14} />
      <HangingLantern x={80} y={56} s={0.9} />
      <HangingLantern x={120} y={50} s={1} />
      <HangingLantern x={160} y={58} s={0.85} />
      <path d="M10 130 h180 l-10 30 h-160 z" fill="#f7f3e6" />
      <path d="M10 130 h180" stroke="#e3c976" strokeWidth="2" />
      <path d="M20 160 v34 M180 160 v34" stroke="#3a2a20" strokeWidth="5" />
      <ellipse cx="100" cy="128" rx="30" ry="9" fill="#d9b44a" />
      <path d="M74 126 c4 -18 48 -18 52 0 z" fill="#e8a64a" />
      <path d="M84 118 q16 -8 32 0" stroke="#b8441f" strokeWidth="2" fill="none" />
      {[44, 156].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="132" rx="18" ry="5" fill="#ffffff" stroke="#e3dcc2" />
          <ellipse cx={x} cy="128" rx="12" ry="5" fill="#7aa65a" />
          <circle cx={x - 4} cy="126" r="2.4" fill="#d83a4a" />
        </g>
      ))}
      {[66, 134].map((x) => (
        <path key={x} d={"M" + (x - 4) + " 132 l1 -12 h6 l1 12 z"} fill="#f6dcc0" opacity="0.85" />
      ))}
    </Scene>
  );
}

export function EidLanternCrescentArt({ className }: SceneProps) {
  return (
    <Scene label="One large golden lantern beside a crescent moon on deep teal" className={className}>
      <Bg id="ec-bg" from="#052628" to="#155e63" />
      <Stars n={34} seed={141} h={200} color="#f6e7b8" />
      <Glow id="ec-glow" cx={86} cy={108} r={64} color="#ffe39a" opacity={0.35} />
      <Crescent x={140} y={46} r={30} />
      <HangingLantern x={86} y={96} s={2.6} />
      <path d="M0 186 q50 -10 100 0 t100 0 v14 h-200 z" fill="#03191a" />
    </Scene>
  );
}
