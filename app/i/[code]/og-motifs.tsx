/**
 * v6.22: link-preview motifs for every party kind, drawn on the pine panel of the shared-link image
 * (app/i/[code]/opengraph-image.tsx). Plain inline SVG that satori can draw: rect, circle, ellipse,
 * path, polygon, line and g with transform. 300 x 300 viewBox.
 *
 * Christmas keeps its tree (drawn in opengraph-image.tsx). Easter has the bunny, Ramadan and the two
 * Eids have a crescent moon and a lantern, and every new kind has its own picture.
 */
import type { ReactElement } from "react";

const CREAM = "#f7f1e3";
const GOLD = "#c9a227";
const GOLD_L = "#f0d27a";

type Draw = (accent: string) => ReactElement;

const star = (x: number, y: number, r: number, c: string, k: string) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    return (x + Math.cos(a) * rr).toFixed(1) + "," + (y + Math.sin(a) * rr).toFixed(1);
  }).join(" ");
  return <polygon key={k} points={pts} fill={c} />;
};

const burst = (cx: number, cy: number, r: number, c: string) =>
  Array.from({ length: 12 }, (_, k) => {
    const a = (k * Math.PI) / 6;
    return <line key={"b" + cx + "-" + k} x1={cx + Math.cos(a) * r * 0.3} y1={cy + Math.sin(a) * r * 0.3} x2={cx + Math.cos(a) * r} y2={cy + Math.sin(a) * r} stroke={c} strokeWidth="5" strokeLinecap="round" />;
  });

/** Crescent: a gold disc with a pine disc over it. */
const crescent = (cx: number, cy: number, r: number) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill={GOLD_L} />
    <circle cx={cx + r * 0.42} cy={cy - r * 0.22} r={r * 0.86} fill="#1a3a2a" />
  </g>
);

/** A hanging lantern (fanous). */
const lantern = (x: number, top: number, s: number, glow: string) => (
  <g transform={"translate(" + x + " " + top + ") scale(" + s + ")"}>
    <line x1="0" y1="0" x2="0" y2="30" stroke={GOLD} strokeWidth="3" />
    <circle cx="0" cy="34" r="6" fill="none" stroke={GOLD} strokeWidth="3" />
    <polygon points="-22,52 22,52 12,40 -12,40" fill={GOLD} />
    <rect x="-20" y="52" width="40" height="62" rx="6" fill={glow} />
    <line x1="-7" y1="52" x2="-7" y2="114" stroke={GOLD} strokeWidth="3" />
    <line x1="7" y1="52" x2="7" y2="114" stroke={GOLD} strokeWidth="3" />
    <polygon points="-24,114 24,114 14,128 -14,128" fill={GOLD} />
    <circle cx="0" cy="136" r="5" fill={GOLD} />
  </g>
);

const flag = (x: number, y: number, w: number) => {
  const h = w * 0.6;
  const stripes = Array.from({ length: 7 }, (_, i) => <rect key={"s" + i} x={x} y={y + (i * 2 * h) / 13} width={w} height={h / 13} fill="#c0392b" />);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={CREAM} />
      {stripes}
      <rect x={x} y={y} width={w * 0.42} height={(h * 7) / 13} fill="#24407a" />
      {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => <circle key={"f" + r + c} cx={x + 9 + c * ((w * 0.42 - 18) / 3)} cy={y + 9 + r * (((h * 7) / 13 - 18) / 2)} r="2.6" fill={CREAM} />))}
    </g>
  );
};

const lights: Draw = (accent) => {
  const bulbs = [40, 85, 130, 175, 220, 265];
  return (
    <g>
      <path d="M10 110 Q150 200 290 110" stroke={CREAM} strokeOpacity="0.7" strokeWidth="3" fill="none" />
      {bulbs.map((x, k) => {
        const y = 110 + Math.sin((x / 300) * Math.PI) * 45;
        return <ellipse key={x} cx={x} cy={y + 22} rx="12" ry="17" fill={[GOLD, accent, CREAM][k % 3]} />;
      })}
    </g>
  );
};

export const OG_MOTIFS: Record<string, Draw> = {
  easter: (accent) => (
    <g>
      <ellipse cx="128" cy="62" rx="16" ry="50" fill={CREAM} transform="rotate(-10 128 62)" />
      <ellipse cx="170" cy="62" rx="16" ry="50" fill={CREAM} transform="rotate(10 170 62)" />
      <ellipse cx="128" cy="64" rx="7" ry="36" fill="#f2b8c6" transform="rotate(-10 128 64)" />
      <ellipse cx="170" cy="64" rx="7" ry="36" fill="#f2b8c6" transform="rotate(10 170 64)" />
      <ellipse cx="150" cy="210" rx="70" ry="62" fill={CREAM} />
      <circle cx="150" cy="135" r="46" fill={CREAM} />
      <circle cx="134" cy="128" r="6" fill="#3a2a20" />
      <circle cx="166" cy="128" r="6" fill="#3a2a20" />
      <ellipse cx="150" cy="146" rx="7" ry="5" fill="#e88aa0" />
      <path d="M150 151 Q142 160 134 156 M150 151 Q158 160 166 156" stroke="#3a2a20" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <ellipse cx="236" cy="246" rx="30" ry="38" fill={accent} />
      <path d="M208 240 Q222 228 236 240 Q250 252 264 240" stroke={CREAM} strokeWidth="5" fill="none" />
      <ellipse cx="62" cy="252" rx="26" ry="33" fill={GOLD} />
      <path d="M38 250 L50 240 L62 250 L74 240 L86 250" stroke={CREAM} strokeWidth="4" fill="none" />
    </g>
  ),
  ramadan: () => (
    <g>
      {crescent(100, 95, 62)}
      {star(205, 60, 12, GOLD_L, "s1")}
      {star(250, 120, 8, CREAM, "s2")}
      {star(45, 200, 7, CREAM, "s3")}
      {lantern(205, 100, 1.15, "#f6c86b")}
    </g>
  ),
  eid_fitr: () => (
    <g>
      {crescent(150, 82, 58)}
      {star(210, 70, 11, GOLD_L, "s1")}
      {star(60, 60, 8, CREAM, "s2")}
      {lantern(80, 120, 0.95, "#f6c86b")}
      {lantern(220, 130, 0.85, "#f39c6b")}
    </g>
  ),
  eid_adha: () => (
    <g>
      {crescent(150, 82, 58)}
      {star(212, 66, 11, GOLD_L, "s1")}
      {star(250, 200, 7, CREAM, "s2")}
      {star(45, 90, 8, CREAM, "s3")}
      {lantern(85, 130, 0.85, "#e8b45a")}
      {lantern(215, 120, 0.95, "#f6c86b")}
    </g>
  ),
  passover: (accent) => (
    <g>
      <ellipse cx="150" cy="200" rx="120" ry="60" fill={CREAM} />
      <ellipse cx="150" cy="200" rx="96" ry="44" fill="#e8dcc0" />
      <rect x="96" y="168" width="108" height="64" rx="6" fill="#e2bd7a" />
      {[0, 1, 2, 3].map((i) => <line key={i} x1="104" y1={180 + i * 14} x2="196" y2={180 + i * 14} stroke="#b88a45" strokeWidth="3" strokeDasharray="4 6" />)}
      <path d="M218 60 L262 60 Q260 108 240 114 Q220 108 218 60 Z" fill={accent} />
      <rect x="236" y="114" width="8" height="34" fill={GOLD} />
      <rect x="222" y="146" width="36" height="8" rx="4" fill={GOLD} />
    </g>
  ),
  rosh_hashanah: () => (
    <g>
      <path d="M118 120 C70 100 40 150 60 200 C78 248 120 258 140 240 C160 258 202 248 220 200 C240 150 210 100 162 120 C150 126 130 126 118 120 Z" fill="#c0392b" />
      <path d="M140 122 Q142 92 160 78" stroke="#6b4423" strokeWidth="7" strokeLinecap="round" fill="none" />
      <ellipse cx="178" cy="86" rx="22" ry="10" fill="#4f8a3e" transform="rotate(-25 178 86)" />
      <ellipse cx="96" cy="160" rx="10" ry="22" fill={CREAM} fillOpacity="0.35" />
      <rect x="216" y="196" width="60" height="66" rx="12" fill={GOLD} />
      <rect x="212" y="186" width="68" height="16" rx="6" fill="#8a6a2a" />
      <rect x="226" y="214" width="40" height="22" rx="4" fill={CREAM} fillOpacity="0.7" />
    </g>
  ),
  halloween: () => (
    <g>
      <rect x="142" y="58" width="16" height="34" rx="5" fill="#4f6b2e" />
      <ellipse cx="108" cy="178" rx="58" ry="82" fill="#e0782a" />
      <ellipse cx="192" cy="178" rx="58" ry="82" fill="#e0782a" />
      <ellipse cx="150" cy="178" rx="54" ry="86" fill="#f08a34" />
      <polygon points="104,150 130,150 117,128" fill="#2a1a0e" />
      <polygon points="170,150 196,150 183,128" fill="#2a1a0e" />
      <path d="M96 196 L112 208 L128 196 L144 210 L160 196 L176 210 L192 196 L206 206 Q150 252 96 196 Z" fill="#2a1a0e" />
    </g>
  ),
  july_fourth: () => (
    <g>
      {burst(105, 105, 80, "#e74c3c")}
      {burst(210, 170, 62, CREAM)}
      {burst(95, 225, 46, "#5b8def")}
      {star(230, 60, 12, GOLD_L, "s1")}
    </g>
  ),
  memorial_day: () => (
    <g>
      <line x1="78" y1="40" x2="78" y2="280" stroke={GOLD} strokeWidth="7" strokeLinecap="round" />
      <circle cx="78" cy="36" r="8" fill={GOLD} />
      {flag(82, 52, 160)}
      <path d="M150 230 C130 210 108 228 130 250 L150 268 L170 250 C192 228 170 210 150 230 Z" fill="#c0392b" />
    </g>
  ),
  labor_day: (accent) => (
    <g>
      <circle cx="220" cy="80" r="42" fill={GOLD_L} />
      {Array.from({ length: 10 }, (_, k) => {
        const a = (k * Math.PI) / 5;
        return <line key={k} x1={220 + Math.cos(a) * 52} y1={80 + Math.sin(a) * 52} x2={220 + Math.cos(a) * 68} y2={80 + Math.sin(a) * 68} stroke={GOLD_L} strokeWidth="5" strokeLinecap="round" />;
      })}
      <path d="M20 150 Q150 200 280 150" stroke={CREAM} strokeOpacity="0.7" strokeWidth="3" fill="none" />
      {[40, 80, 120, 160, 200, 240].map((x, k) => {
        const y = 150 + Math.sin((x / 300) * Math.PI) * 34;
        return <polygon key={x} points={(x - 15) + "," + (y - 2) + " " + (x + 15) + "," + (y - 2) + " " + x + "," + (y + 34)} fill={["#c0392b", CREAM, "#24407a"][k % 3]} />;
      })}
      <rect x="40" y="240" width="220" height="14" rx="7" fill={accent} />
    </g>
  ),
  mothers_day: () => (
    <g>
      {[[110, 90, "#f28cb1"], [150, 70, "#f6c86b"], [190, 92, "#e85d75"], [130, 120, "#f7a6c1"], [172, 120, CREAM]].map(([x, y, c], k) => (
        <g key={k}>
          <line x1={x as number} y1={(y as number) + 20} x2="150" y2="230" stroke="#4f8a3e" strokeWidth="6" />
          <path d={"M" + ((x as number) - 20) + " " + y + " Q" + x + " " + ((y as number) + 50) + " " + ((x as number) + 20) + " " + y + " L" + ((x as number) + 10) + " " + ((y as number) - 14) + " L" + x + " " + ((y as number) - 2) + " L" + ((x as number) - 10) + " " + ((y as number) - 14) + " Z"} fill={c as string} />
        </g>
      ))}
      <polygon points="120,210 180,210 168,272 132,272" fill={GOLD} />
      <path d="M128 230 Q150 246 172 230" stroke={CREAM} strokeWidth="5" fill="none" />
    </g>
  ),
  fathers_day: (accent) => (
    <g>
      <path d="M90 50 L150 80 L210 50 L210 82 L150 96 L90 82 Z" fill={CREAM} />
      <polygon points="136,84 164,84 170,104 130,104" fill={accent} />
      <polygon points="130,104 170,104 186,230 150,272 114,230" fill={accent} />
      {[0, 1, 2, 3].map((i) => <line key={i} x1="122" y1={130 + i * 30} x2="180" y2={110 + i * 30} stroke={GOLD} strokeWidth="5" />)}
    </g>
  ),
  diwali: () => (
    <g>
      <ellipse cx="150" cy="120" rx="60" ry="60" fill={GOLD_L} fillOpacity="0.18" />
      <path d="M150 70 C130 104 134 132 150 140 C166 132 170 104 150 70 Z" fill="#f6a623" />
      <path d="M150 96 C142 112 144 128 150 132 C156 128 158 112 150 96 Z" fill={GOLD_L} />
      <path d="M60 160 Q150 150 240 160 Q228 236 150 240 Q72 236 60 160 Z" fill="#c8622a" />
      <path d="M60 160 Q150 176 240 160" stroke={GOLD} strokeWidth="6" fill="none" />
      {[95, 125, 150, 175, 205].map((x) => <circle key={x} cx={x} cy="205" r="7" fill={GOLD} />)}
      {star(50, 60, 9, GOLD_L, "s1")}
      {star(250, 80, 7, CREAM, "s2")}
    </g>
  ),
  holi: () => (
    <g>
      {[[100, 110, 58, "#e84393"], [196, 100, 50, "#fdcb6e"], [150, 190, 62, "#00b894"], [80, 220, 34, "#6c5ce7"], [234, 206, 38, "#e17055"]].map(([x, y, r, c], k) => (
        <g key={k}>
          <circle cx={x as number} cy={y as number} r={r as number} fill={c as string} fillOpacity="0.92" />
          <circle cx={(x as number) + (r as number) * 0.9} cy={(y as number) - (r as number) * 0.6} r={(r as number) * 0.18} fill={c as string} />
          <circle cx={(x as number) - (r as number) * 0.8} cy={(y as number) + (r as number) * 0.8} r={(r as number) * 0.14} fill={c as string} />
        </g>
      ))}
    </g>
  ),
  kwanzaa: () => (
    <g>
      <rect x="40" y="226" width="220" height="22" rx="8" fill="#8a5a2b" />
      <rect x="70" y="248" width="160" height="16" rx="6" fill="#6b4423" />
      {["#c0392b", "#c0392b", "#c0392b", "#111111", "#2e8b57", "#2e8b57", "#2e8b57"].map((c, k) => {
        const x = 60 + k * 30;
        const tall = k === 3;
        return (
          <g key={k}>
            <rect x={x - 9} y={tall ? 120 : 146} width="18" height={tall ? 106 : 80} rx="4" fill={c} stroke={CREAM} strokeOpacity="0.5" strokeWidth="2" />
            <ellipse cx={x} cy={tall ? 106 : 132} rx="7" ry="12" fill={GOLD_L} />
          </g>
        );
      })}
    </g>
  ),
  st_patricks: () => (
    <g>
      {[[150, 92], [104, 160], [196, 160]].map(([x, y], k) => (
        <g key={k}>
          <circle cx={x - 22} cy={y} r="34" fill="#2e9e4f" />
          <circle cx={x + 22} cy={y} r="34" fill="#2e9e4f" />
          <polygon points={(x - 52) + "," + (y + 10) + " " + (x + 52) + "," + (y + 10) + " " + x + "," + (y + 58)} fill="#2e9e4f" />
        </g>
      ))}
      <circle cx="150" cy="150" r="22" fill="#2e9e4f" />
      <path d="M150 170 Q156 230 184 276" stroke="#2e9e4f" strokeWidth="12" strokeLinecap="round" fill="none" />
      {star(250, 60, 9, GOLD_L, "s1")}
    </g>
  ),
  oktoberfest: () => (
    <g>
      <rect x="70" y="90" width="120" height="170" rx="14" fill={GOLD} />
      <path d="M62 96 Q80 54 110 76 Q130 50 154 74 Q180 56 196 96 Z" fill={CREAM} />
      <path d="M190 120 Q244 120 244 175 Q244 230 190 230" stroke="#8a6a2a" strokeWidth="16" fill="none" />
      {[95, 130, 165].map((x) => <rect key={x} x={x - 4} y="110" width="8" height="134" rx="4" fill="#e6b93d" />)}
      <path d="M210 70 C230 40 270 50 262 80 C256 100 230 96 236 80" stroke="#b5762f" strokeWidth="9" fill="none" strokeLinecap="round" />
    </g>
  ),
  graduation: () => (
    <g>
      <polygon points="40,110 150,64 260,110 150,156" fill="#1b2340" />
      <path d="M92 132 L92 186 Q150 222 208 186 L208 132 L150 156 Z" fill="#26304f" />
      <path d="M150 110 L232 130 L232 196" stroke={GOLD} strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="232" cy="204" r="10" fill={GOLD} />
      <circle cx="150" cy="110" r="6" fill={GOLD} />
      <rect x="70" y="232" width="160" height="28" rx="14" fill={CREAM} />
      <rect x="140" y="226" width="20" height="40" fill="#c0392b" />
      {star(50, 52, 8, GOLD_L, "s1")}
    </g>
  ),
  retirement: (accent) => (
    <g>
      <circle cx="150" cy="190" r="70" fill="#f39c6b" />
      <rect x="0" y="190" width="300" height="110" fill="#1a3a2a" />
      <path d="M20 200 Q60 190 100 200 Q140 210 180 200 Q220 190 280 200" stroke={CREAM} strokeOpacity="0.6" strokeWidth="4" fill="none" />
      <path d="M180 260 L214 180 L236 186 L206 262 Z" fill={accent} />
      <line x1="196" y1="232" x2="262" y2="262" stroke={GOLD} strokeWidth="6" strokeLinecap="round" />
      <line x1="210" y1="262" x2="262" y2="262" stroke={GOLD} strokeWidth="5" />
      <path d="M50 120 Q60 112 70 120 M80 100 Q90 92 100 100" stroke={CREAM} strokeWidth="3" fill="none" />
    </g>
  ),
  baby_shower: () => (
    <g>
      <circle cx="120" cy="110" r="56" fill="#a9d6f5" />
      <circle cx="120" cy="110" r="38" fill="none" stroke={CREAM} strokeWidth="5" />
      {[0, 1, 2, 3, 4, 5].map((k) => { const a = (k * Math.PI) / 3; return <circle key={k} cx={120 + Math.cos(a) * 38} cy={110 + Math.sin(a) * 38} r="7" fill="#f7b6c8" />; })}
      <rect x="150" y="150" width="20" height="90" rx="10" fill={CREAM} transform="rotate(-40 160 195)" />
      <circle cx="226" cy="246" r="18" fill="#f7b6c8" />
      {star(240, 70, 9, GOLD_L, "s1")}
      {star(60, 230, 7, CREAM, "s2")}
    </g>
  ),
  housewarming: (accent) => (
    <g>
      <polygon points="150,46 262,142 38,142" fill={accent} />
      <rect x="64" y="140" width="172" height="124" fill={CREAM} />
      <rect x="132" y="190" width="38" height="74" rx="4" fill="#8a5a2b" />
      <circle cx="162" cy="230" r="3" fill={GOLD} />
      <rect x="82" y="166" width="34" height="30" fill={GOLD_L} />
      <rect x="186" y="166" width="34" height="30" fill={GOLD_L} />
      <path d="M150 120 C140 108 124 116 134 128 L150 142 L166 128 C176 116 160 108 150 120 Z" fill="#e85d75" transform="translate(0 -30)" />
      <rect x="208" y="66" width="18" height="40" fill="#8a5a2b" />
    </g>
  ),
  bar_bat_mitzvah: () => (
    <g>
      <polygon points="150,46 230,186 70,186" fill="none" stroke={GOLD_L} strokeWidth="14" strokeLinejoin="round" />
      <polygon points="150,234 70,94 230,94" fill="none" stroke={GOLD_L} strokeWidth="14" strokeLinejoin="round" />
      {star(60, 250, 7, CREAM, "s1")}
      {star(250, 46, 8, CREAM, "s2")}
      {star(250, 250, 6, CREAM, "s3")}
    </g>
  ),
  baptism: () => (
    <g>
      <ellipse cx="150" cy="150" rx="70" ry="38" fill={CREAM} />
      <circle cx="222" cy="122" r="24" fill={CREAM} />
      <polygon points="244,118 266,124 244,130" fill={GOLD} />
      <circle cx="228" cy="116" r="3.5" fill="#1a3a2a" />
      <path d="M150 140 C120 70 80 60 50 70 C80 100 100 130 130 154 Z" fill="#e8e4d8" />
      <polygon points="84,150 40,130 46,170" fill={CREAM} />
      <path d="M240 140 Q262 168 250 200" stroke="#4f8a3e" strokeWidth="4" fill="none" />
      {[[250, 160], [258, 180], [246, 192]].map(([x, y], k) => <ellipse key={k} cx={x} cy={y} rx="8" ry="4" fill="#6aa84f" transform={"rotate(40 " + x + " " + y + ")"} />)}
      <ellipse cx="150" cy="250" rx="80" ry="12" fill="#a9d6f5" fillOpacity="0.6" />
    </g>
  ),
  first_communion: () => (
    <g>
      <circle cx="150" cy="78" r="34" fill={CREAM} />
      <line x1="150" y1="58" x2="150" y2="98" stroke={GOLD} strokeWidth="5" />
      <line x1="132" y1="74" x2="168" y2="74" stroke={GOLD} strokeWidth="5" />
      <path d="M96 120 L204 120 Q200 176 150 184 Q100 176 96 120 Z" fill={GOLD} />
      <rect x="142" y="184" width="16" height="50" fill={GOLD} />
      <ellipse cx="150" cy="242" rx="46" ry="12" fill={GOLD} />
      <path d="M110 132 L190 132" stroke={GOLD_L} strokeWidth="4" />
    </g>
  ),
  quinceanera: (accent) => (
    <g>
      <path d="M60 210 L72 110 L110 160 L150 80 L190 160 L228 110 L240 210 Z" fill={GOLD} />
      <rect x="56" y="206" width="188" height="26" rx="10" fill={GOLD} />
      <circle cx="150" cy="80" r="11" fill={accent} />
      <circle cx="72" cy="108" r="8" fill={CREAM} />
      <circle cx="228" cy="108" r="8" fill={CREAM} />
      {[96, 150, 204].map((x) => <circle key={x} cx={x} cy="219" r="7" fill={accent} />)}
      {star(150, 150, 14, CREAM, "s1")}
    </g>
  ),
  going_away: (accent) => (
    <g>
      <rect x="70" y="120" width="160" height="130" rx="16" fill={accent} />
      <path d="M120 120 L120 92 Q120 82 130 82 L170 82 Q180 82 180 92 L180 120" stroke={CREAM} strokeWidth="9" fill="none" />
      <rect x="70" y="170" width="160" height="12" fill="#00000033" />
      <rect x="96" y="132" width="34" height="22" rx="4" fill={CREAM} transform="rotate(-8 113 143)" />
      <circle cx="100" cy="258" r="9" fill="#333" />
      <circle cx="200" cy="258" r="9" fill="#333" />
      <path d="M200 40 L276 62 L268 70 L244 66 L222 92 L214 90 L228 62 L206 54 L198 60 L194 56 Z" fill={CREAM} />
    </g>
  ),
  super_bowl: () => (
    <g>
      <ellipse cx="150" cy="150" rx="110" ry="62" fill="#8a4a24" transform="rotate(-25 150 150)" />
      <path d="M88 118 Q150 100 212 182" stroke={CREAM} strokeWidth="5" fill="none" transform="rotate(0)" />
      <line x1="118" y1="128" x2="182" y2="172" stroke={CREAM} strokeWidth="6" />
      {[-2, -1, 0, 1, 2].map((i) => <line key={i} x1={150 + i * 12 - 10} y1={150 + i * 8 + 10} x2={150 + i * 12 + 10} y2={150 + i * 8 - 10} stroke={CREAM} strokeWidth="5" />)}
      <path d="M52 172 Q60 120 104 96" stroke={CREAM} strokeWidth="5" fill="none" />
      <path d="M248 128 Q240 180 196 204" stroke={CREAM} strokeWidth="5" fill="none" />
    </g>
  ),
  block_party: (accent) => (
    <g>
      {[[20, 60, 280, 60], [20, 150, 280, 150]].map(([x1, y1, x2], r) => (
        <g key={r}>
          <path d={"M" + x1 + " " + y1 + " Q150 " + (y1 + 50) + " " + x2 + " " + y1} stroke={CREAM} strokeOpacity="0.7" strokeWidth="3" fill="none" />
          {[45, 85, 125, 165, 205, 245].map((x, k) => {
            const y = y1 + Math.sin((x / 300) * Math.PI) * 25;
            return <polygon key={x} points={(x - 15) + "," + y + " " + (x + 15) + "," + y + " " + x + "," + (y + 34)} fill={[accent, GOLD, CREAM, "#5b8def"][(k + r) % 4]} />;
          })}
        </g>
      ))}
      <ellipse cx="90" cy="250" rx="22" ry="27" fill="#e85d75" />
      <ellipse cx="210" cy="246" rx="22" ry="27" fill={GOLD} />
    </g>
  ),
  game_night: () => (
    <g>
      <rect x="50" y="100" width="100" height="100" rx="18" fill={CREAM} transform="rotate(-14 100 150)" />
      {[[78, 128], [100, 150], [122, 172]].map(([x, y], k) => <circle key={k} cx={x} cy={y} r="9" fill="#1a3a2a" transform="rotate(-14 100 150)" />)}
      <rect x="150" y="130" width="100" height="100" rx="18" fill="#c0392b" transform="rotate(12 200 180)" />
      {[[176, 156], [224, 156], [176, 204], [224, 204], [200, 180]].map(([x, y], k) => <circle key={k} cx={x} cy={y} r="9" fill={CREAM} transform="rotate(12 200 180)" />)}
      <path d="M200 50 L224 74 L200 98 L176 74 Z" fill={GOLD} />
    </g>
  ),
  barbecue: () => (
    <g>
      <path d="M60 130 L240 130 Q236 216 150 220 Q64 216 60 130 Z" fill="#222" />
      <rect x="52" y="122" width="196" height="12" rx="6" fill="#444" />
      {[80, 110, 140, 170, 200, 228].map((x) => <line key={x} x1={x} y1="114" x2={x} y2="130" stroke="#777" strokeWidth="3" />)}
      <line x1="110" y1="214" x2="86" y2="276" stroke="#444" strokeWidth="8" />
      <line x1="190" y1="214" x2="214" y2="276" stroke="#444" strokeWidth="8" />
      <rect x="92" y="100" width="56" height="18" rx="9" fill="#a0522d" />
      <rect x="156" y="98" width="52" height="20" rx="10" fill="#c0392b" />
      <path d="M110 86 Q100 66 116 50 M150 84 Q140 62 158 44 M190 86 Q180 66 196 50" stroke={CREAM} strokeOpacity="0.7" strokeWidth="4" fill="none" strokeLinecap="round" />
    </g>
  ),
  other_holiday: lights,
};
