import type { ReactElement } from "react";
import type { DemoArt } from "@/lib/tour/public-demos";

/**
 * v6.17: the little scene on each demo's link-preview picture (and on its gallery card).
 * Plain SVG shapes on a 300 x 300 board, drawn for a dark pine panel. No text inside,
 * so it renders the same everywhere (satori / resvg).
 */
const CREAM = "#f7f1e3";
const GOLD = "#c9a227";
const GOLD_L = "#e6c75a";
const PINE_L = "#2d5c45";
const GREEN = "#3c7d59";
const GREEN_D = "#2f6b4b";
const BERRY = "#b23a3a";
const BERRY_D = "#8a2b2b";
const FROST = "#8fc1e3";
const WOOD = "#8b5a35";

const Snow = () => (
  <g fill={CREAM} fillOpacity="0.55">
    {[[28, 40, 4], [262, 34, 5], [276, 150, 3], [20, 190, 4], [246, 262, 4], [60, 272, 3], [150, 18, 3], [226, 96, 3], [44, 120, 3]].map(([x, y, r]) => (
      <circle key={x + "-" + y} cx={x} cy={y} r={r} />
    ))}
  </g>
);

const Star = ({ x, y, s = 1, c = GOLD }: { x: number; y: number; s?: number; c?: string }) => (
  <polygon
    transform={"translate(" + x + " " + y + ") scale(" + s + ")"}
    points="0,-14 4,-4 15,-4 6,3 9,14 0,7 -9,14 -6,3 -15,-4 -4,-4"
    fill={c}
  />
);

const Person = ({ x, y, c, s = 1 }: { x: number; y: number; c: string; s?: number }) => (
  <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
    <circle cx="0" cy="-14" r="9" fill={c} />
    <path d="M-16 14 Q-16 -2 0 -2 Q16 -2 16 14 Z" fill={c} />
  </g>
);

const Bow = ({ x, y, s = 1, c = GOLD }: { x: number; y: number; s?: number; c?: string }) => (
  <g transform={"translate(" + x + " " + y + ") scale(" + s + ")"}>
    <path d="M0 0 Q-26 -26 -34 -6 Q-30 10 0 0 Z" fill={c} />
    <path d="M0 0 Q26 -26 34 -6 Q30 10 0 0 Z" fill={c} />
    <circle cx="0" cy="0" r="7" fill={GOLD_L} />
  </g>
);

function Gift({ x, y, w, h, body, ribbon }: { x: number; y: number; w: number; h: number; body: string; ribbon: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="5" fill={body} />
      <rect x={x + w / 2 - 6} y={y} width="12" height={h} fill={ribbon} />
      <rect x={x - 4} y={y - 12} width={w + 8} height="16" rx="4" fill={body} />
      <rect x={x + w / 2 - 6} y={y - 12} width="12" height="16" fill={ribbon} />
      {Bow({ x: x + w / 2, y: y - 14, s: 0.7, c: ribbon })}
    </g>
  );
}

function Globe({ small = false }: { small?: boolean }) {
  return (
    <g transform={small ? "translate(-30 -34) scale(0.78) translate(30 40)" : undefined}>
      <circle cx="150" cy="152" r="104" fill={PINE_L} stroke={GOLD} strokeWidth="4" />
      <path d="M96 100 Q120 76 150 92 Q176 104 160 128 Q140 150 112 144 Q88 130 96 100 Z" fill={GREEN} />
      <path d="M176 164 Q214 150 224 184 Q220 220 192 226 Q170 206 176 164 Z" fill={GREEN} />
      <path d="M84 176 Q104 168 112 190 Q106 214 88 206 Q76 192 84 176 Z" fill={GREEN} />
      <ellipse cx="150" cy="152" rx="104" ry="36" fill="none" stroke={CREAM} strokeOpacity="0.22" strokeWidth="2" />
      <ellipse cx="150" cy="152" rx="40" ry="104" fill="none" stroke={CREAM} strokeOpacity="0.22" strokeWidth="2" />
      <path d="M40 232 Q150 92 262 70" fill="none" stroke={GOLD_L} strokeWidth="4" strokeDasharray="2 12" strokeLinecap="round" />
      <g transform="translate(246 70) rotate(-24)">
        <path d="M-26 6 Q-8 12 26 4 L22 -6 L-18 -6 Z" fill={BERRY} />
        <path d="M-30 14 Q0 20 30 10" stroke={GOLD} strokeWidth="3" fill="none" strokeLinecap="round" />
        <circle cx="-6" cy="-12" r="8" fill={CREAM} />
        <path d="M-14 -16 L-6 -30 L2 -16 Z" fill={BERRY} />
      </g>
      {Star({ x: 262, y: 40, s: 0.7 })}
    </g>
  );
}

const SCENES: Record<DemoArt, () => ReactElement> = {
  globe: () => (
    <g>
      {Snow()}
      {Globe({  })}
    </g>
  ),
  card: () => (
    <g>
      {Snow()}
      <g transform="rotate(-7 150 150)">
        <rect x="68" y="42" width="164" height="216" rx="14" fill={CREAM} />
        <rect x="80" y="54" width="140" height="192" rx="8" fill="none" stroke={GOLD} strokeWidth="2.5" />
        <polygon points="150,78 186,138 114,138" fill={GREEN_D} />
        <polygon points="150,106 196,176 104,176" fill={GREEN} />
        <rect x="143" y="176" width="14" height="18" fill={WOOD} />
        {Star({ x: 150, y: 70, s: 0.9 })}
        <circle cx="132" cy="150" r="5" fill={BERRY} />
        <circle cx="166" cy="130" r="5" fill={GOLD} />
        <rect x="104" y="208" width="92" height="7" rx="3.5" fill={PINE_L} />
        <rect x="120" y="224" width="60" height="6" rx="3" fill={PINE_L} fillOpacity="0.5" />
      </g>
      {Star({ x: 252, y: 64, s: 1, c: GOLD_L })}
      {Star({ x: 44, y: 236, s: 0.7, c: GOLD_L })}
    </g>
  ),
  groups: () => (
    <g>
      {Snow()}
      <circle cx="104" cy="112" r="64" fill={BERRY} fillOpacity="0.85" />
      <circle cx="198" cy="112" r="64" fill={GOLD} fillOpacity="0.9" />
      <circle cx="150" cy="196" r="64" fill={GREEN} fillOpacity="0.95" />
      {Person({ x: 84, y: 108, c: CREAM })}
      {Person({ x: 122, y: 120, c: CREAM, s: 0.8 })}
      {Person({ x: 184, y: 106, c: CREAM })}
      {Person({ x: 218, y: 122, c: CREAM, s: 0.8 })}
      {Person({ x: 130, y: 196, c: CREAM })}
      {Person({ x: 170, y: 206, c: CREAM, s: 0.8 })}
    </g>
  ),
  envelope: () => (
    <g>
      {Snow()}
      <rect x="76" y="62" width="148" height="104" rx="8" fill={CREAM} transform="rotate(-5 150 114)" />
      <rect x="86" y="74" width="128" height="8" rx="4" fill={PINE_L} transform="rotate(-5 150 114)" />
      <rect x="86" y="92" width="90" height="6" rx="3" fill={PINE_L} fillOpacity="0.5" transform="rotate(-5 150 114)" />
      <rect x="46" y="112" width="208" height="140" rx="12" fill="#e9dfc7" />
      <path d="M46 124 L150 196 L254 124" fill="none" stroke="#c9bb97" strokeWidth="3" />
      <path d="M46 244 L124 180 M254 244 L176 180" stroke="#c9bb97" strokeWidth="3" fill="none" />
      <path d="M46 112 L150 190 L254 112 Z" fill={CREAM} stroke="#c9bb97" strokeWidth="3" />
      <circle cx="150" cy="190" r="22" fill={BERRY} />
      {Star({ x: 150, y: 190, s: 0.8, c: GOLD_L })}
    </g>
  ),
  gifts: () => (
    <g>
      {Snow()}
      {Gift({ x: 50, y: 150, w: 96, h: 96, body: BERRY, ribbon: GOLD })}
      {Gift({ x: 170, y: 176, w: 80, h: 70, body: GREEN, ribbon: CREAM })}
      <path d="M92 104 Q150 50 208 104" fill="none" stroke={GOLD_L} strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" />
      <polygon points="214,96 196,92 208,112" fill={GOLD_L} />
      {Star({ x: 150, y: 64, s: 0.8 })}
    </g>
  ),
  bag: () => (
    <g>
      {Snow()}
      <path d="M104 100 Q104 52 150 52 Q196 52 196 100" fill="none" stroke={CREAM} strokeWidth="9" strokeLinecap="round" />
      <path d="M72 100 L228 100 L246 256 L54 256 Z" fill={BERRY} />
      <path d="M72 100 L228 100 L232 130 L68 130 Z" fill={BERRY_D} />
      <g transform="translate(150 192) rotate(-8)">
        <rect x="-44" y="-26" width="88" height="52" rx="8" fill={CREAM} />
        <circle cx="-30" cy="0" r="6" fill={PINE_L} />
        <rect x="-16" y="-10" width="44" height="7" rx="3.5" fill={PINE_L} />
        <rect x="-16" y="4" width="30" height="6" rx="3" fill={GOLD} />
      </g>
      <circle cx="232" cy="60" r="26" fill={GOLD} />
      <path d="M232 46 L232 74 M222 54 Q232 46 242 54 Q222 66 242 72 Q232 80 222 72" stroke={PINE_L} strokeWidth="4" fill="none" strokeLinecap="round" />
    </g>
  ),
  checklist: () => (
    <g>
      {Snow()}
      <rect x="66" y="40" width="168" height="224" rx="14" fill={CREAM} />
      <rect x="104" y="30" width="92" height="28" rx="10" fill={GOLD} />
      {[0, 1, 2, 3].map((k) => (
        <g key={k} transform={"translate(0 " + k * 46 + ")"}>
          <rect x="84" y="82" width="26" height="26" rx="7" fill={k < 3 ? GREEN : "none"} stroke={k < 3 ? GREEN : BERRY} strokeWidth="3" />
          {k < 3 && <path d="M90 95 L96 101 L105 88" stroke={CREAM} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
          <rect x="122" y="88" width={k === 3 ? 76 : 88} height="7" rx="3.5" fill={PINE_L} />
          <rect x="122" y="100" width="52" height="6" rx="3" fill={PINE_L} fillOpacity="0.4" />
        </g>
      ))}
      <g transform="translate(238 212) rotate(14)">
        <path d="M-18 14 Q-18 -22 0 -22 Q18 -22 18 14 Z" fill={GOLD_L} />
        <rect x="-24" y="14" width="48" height="6" rx="3" fill={GOLD_L} />
        <circle cx="0" cy="28" r="6" fill={GOLD_L} />
      </g>
    </g>
  ),
  video: () => (
    <g>
      {Snow()}
      <rect x="40" y="56" width="220" height="168" rx="16" fill="#102a1e" stroke={GOLD} strokeWidth="3" />
      {[[52, 68, BERRY], [152, 68, GREEN], [52, 144, GOLD], [152, 144, FROST]].map(([x, y, c]) => (
        <g key={String(x) + y}>
          <rect x={x as number} y={y as number} width="96" height="72" rx="8" fill={c as string} fillOpacity="0.9" />
          {Person({ x: (x as number) + 48, y: (y as number) + 46, c: CREAM, s: 0.9 })}
        </g>
      ))}
      <circle cx="150" cy="252" r="12" fill={BERRY} />
      <circle cx="116" cy="252" r="12" fill={CREAM} fillOpacity="0.85" />
      <circle cx="184" cy="252" r="12" fill={CREAM} fillOpacity="0.85" />
      {Star({ x: 256, y: 50, s: 0.8 })}
    </g>
  ),
  phone: () => (
    <g>
      {Snow()}
      <g transform="rotate(-12 150 160)">
        <rect x="88" y="150" width="124" height="112" rx="16" fill="#d8d2c2" />
        <rect x="96" y="158" width="108" height="96" rx="10" fill="#bdb6a4" />
        {[0, 1, 2].map((r) =>
          [0, 1, 2].map((c) => <circle key={r + "-" + c} cx={118 + c * 32} cy={178 + r * 24} r="8" fill={PINE_L} />),
        )}
        <circle cx="150" cy="246" r="0" fill="none" />
        <path d="M88 156 L212 156 L206 98 Q150 70 94 98 Z" fill="#e6e0d0" />
        <rect x="104" y="92" width="92" height="52" rx="8" fill="#13291e" />
        <rect x="110" y="98" width="80" height="40" rx="5" fill={GOLD_L} />
        <rect x="118" y="108" width="40" height="6" rx="3" fill={PINE_L} />
        <rect x="118" y="120" width="56" height="6" rx="3" fill={PINE_L} fillOpacity="0.55" />
        <rect x="88" y="150" width="124" height="10" rx="5" fill="#a39b86" />
      </g>
      {[0, 1, 2].map((k) => (
        <path key={k} d={"M" + (236 + k * 14) + " " + (82 - k * 8) + " Q" + (254 + k * 14) + " 108 " + (236 + k * 14) + " " + (134 + k * 8)} fill="none" stroke={GOLD_L} strokeWidth="5" strokeLinecap="round" strokeOpacity={1 - k * 0.25} />
      ))}
      {Star({ x: 52, y: 70, s: 0.7, c: GOLD_L })}
    </g>
  ),
  pot: () => (
    <g>
      {Snow()}
      <path d="M118 96 Q104 70 120 52 M152 92 Q138 66 154 46 M186 96 Q172 72 188 54" fill="none" stroke={CREAM} strokeOpacity="0.6" strokeWidth="6" strokeLinecap="round" />
      <path d="M62 120 L238 120 L226 232 Q222 252 202 252 L98 252 Q78 252 74 232 Z" fill={BERRY} />
      <rect x="54" y="108" width="192" height="20" rx="10" fill={BERRY_D} />
      <rect x="28" y="140" width="30" height="14" rx="7" fill={BERRY_D} />
      <rect x="242" y="140" width="30" height="14" rx="7" fill={BERRY_D} />
      <g transform="rotate(28 230 70)">
        <ellipse cx="230" cy="40" rx="18" ry="26" fill="#c99a63" />
        <rect x="224" y="60" width="12" height="96" rx="6" fill="#c99a63" />
      </g>
      <rect x="86" y="160" width="110" height="64" rx="8" fill={CREAM} transform="rotate(-4 140 192)" />
      <rect x="100" y="172" width="70" height="7" rx="3.5" fill={PINE_L} transform="rotate(-4 140 192)" />
      <rect x="100" y="188" width="54" height="6" rx="3" fill={PINE_L} fillOpacity="0.5" transform="rotate(-4 140 192)" />
      <rect x="100" y="202" width="62" height="6" rx="3" fill={PINE_L} fillOpacity="0.5" transform="rotate(-4 140 192)" />
    </g>
  ),
  clock: () => (
    <g>
      {Snow()}
      <circle cx="150" cy="140" r="96" fill={CREAM} />
      <circle cx="150" cy="140" r="96" fill="none" stroke={GOLD} strokeWidth="6" />
      <path d="M150 140 L150 52 A88 88 0 0 1 226 184 Z" fill={BERRY} fillOpacity="0.9" />
      <path d="M150 140 L226 184 A88 88 0 0 1 98 216 Z" fill={GREEN} fillOpacity="0.9" />
      <path d="M150 140 L98 216 A88 88 0 0 1 150 52 Z" fill={GOLD} fillOpacity="0.9" />
      <circle cx="150" cy="140" r="64" fill={CREAM} />
      <path d="M150 140 L150 92 M150 140 L184 160" stroke={PINE_L} strokeWidth="7" strokeLinecap="round" />
      <circle cx="150" cy="140" r="8" fill={BERRY} />
      <rect x="64" y="256" width="172" height="8" rx="4" fill={CREAM} fillOpacity="0.3" />
      {[[84, BERRY], [150, GOLD], [216, GREEN]].map(([x, c]) => (
        <circle key={String(x)} cx={x as number} cy="260" r="11" fill={c as string} stroke={CREAM} strokeWidth="3" />
      ))}
    </g>
  ),
  plunger: () => (
    <g>
      {Snow()}
      <path d="M70 180 L230 180 L216 270 L84 270 Z" fill={GREEN_D} />
      <path d="M70 180 L230 180 L226 200 L74 200 Z" fill={GREEN} />
      <g transform="rotate(16 150 130)">
        <rect x="142" y="30" width="16" height="130" rx="8" fill={WOOD} />
        <path d="M96 164 Q96 110 150 108 Q204 110 204 164 Q204 176 192 176 L108 176 Q96 176 96 164 Z" fill={BERRY} />
        <ellipse cx="150" cy="176" rx="54" ry="10" fill={BERRY_D} />
        {Bow({ x: 150, y: 92, s: 1.15, c: GOLD })}
        <path d="M150 98 Q140 126 130 142 M150 98 Q160 126 170 142" stroke={GOLD} strokeWidth="6" fill="none" strokeLinecap="round" />
      </g>
      {Star({ x: 52, y: 80, s: 0.8, c: GOLD_L })}
      {Star({ x: 256, y: 110, s: 0.6, c: GOLD_L })}
    </g>
  ),
  venn: () => (
    <g>
      {Snow()}
      <circle cx="110" cy="140" r="82" fill={GREEN} fillOpacity="0.9" />
      <circle cx="190" cy="140" r="82" fill={GOLD} fillOpacity="0.85" />
      <path d="M150 66 A82 82 0 0 1 150 214 A82 82 0 0 1 150 66 Z" fill={BERRY} />
      {Person({ x: 84, y: 134, c: CREAM })}
      {Person({ x: 104, y: 176, c: CREAM, s: 0.7 })}
      {Person({ x: 216, y: 134, c: CREAM })}
      {Person({ x: 196, y: 176, c: CREAM, s: 0.7 })}
      <g transform="translate(150 142)">
        <rect x="-18" y="-6" width="36" height="30" rx="4" fill={CREAM} />
        <rect x="-4" y="-6" width="8" height="30" fill={GOLD} />
        {Bow({ x: 0, y: -8, s: 0.55, c: GOLD_L })}
      </g>
      <rect x="62" y="248" width="176" height="8" rx="4" fill={CREAM} fillOpacity="0.28" />
    </g>
  ),
  cookies: () => (
    <g>
      {Snow()}
      <rect x="52" y="64" width="196" height="128" rx="12" fill="#102a1e" stroke={CREAM} strokeOpacity="0.8" strokeWidth="5" />
      <rect x="62" y="74" width="176" height="108" rx="6" fill={PINE_L} />
      <path d="M28 200 L272 200 L252 224 L48 224 Z" fill="#d8d2c2" />
      <circle cx="150" cy="128" r="40" fill="#d79b4f" />
      {[[134, 112], [162, 118], [146, 144], [170, 144], [128, 134]].map(([x, y]) => (
        <circle key={String(x) + y} cx={x} cy={y} r="5.5" fill={WOOD} />
      ))}
      <circle cx="82" cy="250" r="26" fill="#d79b4f" />
      <circle cx="74" cy="244" r="4.5" fill={WOOD} />
      <circle cx="92" cy="256" r="4.5" fill={WOOD} />
      <polygon points="214,226 232,226 232,240 214,254" fill="none" />
      <g transform="translate(222 252)">
        <path d="M0 -22 L20 6 L-20 6 Z" fill={GREEN} />
        <rect x="-4" y="6" width="8" height="10" fill={WOOD} />
      </g>
      {Star({ x: 150, y: 40, s: 0.7 })}
    </g>
  ),
  bunny: () => (
    <g>
      {Snow()}
      <path d="M0 262 Q150 232 300 262 L300 300 L0 300 Z" fill={GREEN} />
      <g transform="translate(150 0)">
        <ellipse cx="-34" cy="66" rx="18" ry="56" fill={CREAM} transform="rotate(-10 -34 66)" />
        <ellipse cx="-34" cy="70" rx="8" ry="38" fill="#f0b4b4" transform="rotate(-10 -34 70)" />
        <ellipse cx="34" cy="66" rx="18" ry="56" fill={CREAM} transform="rotate(10 34 66)" />
        <ellipse cx="34" cy="70" rx="8" ry="38" fill="#f0b4b4" transform="rotate(10 34 70)" />
      </g>
      <path d="M150 112 C86 112 74 180 96 224 Q150 270 204 224 C226 180 214 112 150 112 Z" fill={FROST} />
      <path d="M92 168 L112 150 L132 170 L152 150 L172 170 L192 150 L210 168" fill="none" stroke={CREAM} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M90 204 L112 188 L134 206 L156 188 L178 206 L200 188 L214 202" fill="none" stroke={BERRY} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="238" cy="236" r="12" fill={GOLD} />
      <circle cx="58" cy="244" r="10" fill={BERRY} />
    </g>
  ),
  // v6.22: gifts for the guest of honor: a graduation cap on a wrapped gift with a name tag.
  honoree: () => (
    <g>
      {Star({ x: 56, y: 70, s: 0.8, c: GOLD_L })}
      {Star({ x: 250, y: 96, s: 0.6, c: GOLD_L })}
      {Star({ x: 238, y: 236, s: 0.5, c: GOLD_L })}
      <rect x="78" y="150" width="144" height="112" rx="10" fill={BERRY} />
      <rect x="70" y="132" width="160" height="30" rx="8" fill={BERRY_D} />
      <rect x="140" y="132" width="20" height="130" fill={GOLD} />
      <path d="M150 132 C130 104 98 110 112 132 Z M150 132 C170 104 202 110 188 132 Z" fill={GOLD_L} />
      <path d="M222 190 L252 214" stroke={CREAM} strokeWidth="3" />
      <rect x="240" y="206" width="34" height="22" rx="4" fill={CREAM} transform="rotate(38 257 217)" />
      <g transform="translate(150 78)">
        <polygon points="-70,0 0,-30 70,0 0,30" fill="#1b2340" />
        <path d="M-38 12 L-38 34 Q0 52 38 34 L38 12 L0 28 Z" fill="#26304f" />
        <path d="M0 0 L54 18 L54 52" stroke={GOLD} strokeWidth="4" fill="none" strokeLinecap="round" />
        <circle cx="54" cy="56" r="7" fill={GOLD} />
        <circle cx="0" cy="0" r="5" fill={GOLD} />
      </g>
    </g>
  ),
  // v6.23: Yule Know It: a cream question card with four answers, the right one gold, a ribbon clock and a bow on top.
  game: () => (
    <g>
      {Star({ x: 44, y: 60, s: 0.7, c: GOLD_L })}
      {Star({ x: 262, y: 70, s: 0.55, c: GOLD_L })}
      {Star({ x: 254, y: 252, s: 0.5, c: GOLD_L })}
      <rect x="52" y="74" width="196" height="184" rx="18" fill={CREAM} />
      <rect x="72" y="96" width="156" height="10" rx="5" fill={GREEN} opacity="0.85" />
      <rect x="72" y="114" width="110" height="10" rx="5" fill={GREEN} opacity="0.55" />
      <rect x="72" y="140" width="72" height="40" rx="9" fill={FROST} />
      <rect x="156" y="140" width="72" height="40" rx="9" fill={GOLD} />
      <rect x="72" y="190" width="72" height="40" rx="9" fill={FROST} />
      <rect x="156" y="190" width="72" height="40" rx="9" fill={FROST} />
      <path d="M180 160 L188 168 L204 152" stroke={CREAM} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="72" y="240" width="156" height="7" rx="3.5" fill={BERRY} opacity="0.25" />
      <rect x="72" y="240" width="98" height="7" rx="3.5" fill={BERRY} />
      <g transform="translate(150 70)">
        <path d="M0 0 C-22 -26 -50 -18 -40 4 C-34 16 -14 10 0 0 Z" fill={BERRY} />
        <path d="M0 0 C22 -26 50 -18 40 4 C34 16 14 10 0 0 Z" fill={BERRY} />
        <path d="M-4 2 L-20 34 L-8 30 L-2 40 Z M4 2 L20 34 L8 30 L2 40 Z" fill={BERRY_D} />
        <circle cx="0" cy="0" r="8" fill={BERRY_D} />
      </g>
    </g>
  ),
};

/** The scene for a demo, as a self-contained <svg> of the given size. */
export function DemoScene({ art, size = 360 }: { art: DemoArt; size?: number }) {
  const Scene = SCENES[art];
  return (
    <svg width={size} height={size} viewBox="0 0 300 300">
      {Scene()}
    </svg>
  );
}

