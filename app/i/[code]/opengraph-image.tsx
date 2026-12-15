import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { categoryOf } from "@/lib/occasions";
import { shareHostName, shareWays, shareWhen, SHARE_CODE_RE } from "@/lib/share-link";
import { dialinConfig } from "@/lib/dialin";
import type { SharePreview } from "@/lib/share-link-server";
import { createJobClient } from "@/lib/supabase/job";
import { giftName } from "@/lib/gift-v2";
import { loadShareGift, shareGiftRibbon } from "@/lib/share-gift";
import { OG_MOTIFS } from "./og-motifs";

/**
 * Rich link preview for the shared invite link (iMessage, WhatsApp, Android
 * Messages). Public, no sign-in, no guest data: the host's full name, event, date
 * and time, a festive motif in the card's occasion colors, and the domain.
 *
 * v6.20: guests read this at thumbnail size, and some thought "in person" was the only
 * way to come. The ways to join (In person / By video / By phone) now sit in a full-width
 * band of big, high-contrast pills, and the host is named in full ("Daniel Lamontagne
 * invited you"), so it doesn't look like spam.
 */
export const alt = "Party invitation on YuleRSVP";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const CREAM = "#f7f1e3";
const PINE = "#1a3a2a";
const GOLD = "#c9a227";

async function preview(code: string): Promise<SharePreview | null> {
  if (!SHARE_CODE_RE.test(code)) return null;
  try {
    const { data } = await createJobClient().rpc("get_share_preview", { p_code: code });
    return (data as SharePreview | null) ?? null;
  } catch {
    return null;
  }
}

function Motif({ category, accent }: { category: string; accent: string }) {
  const s = { width: 360, height: 360 };
  if (category === "birthday") {
    return (
      <svg {...s} viewBox="0 0 300 300">
        <path d="M95 165 Q110 220 150 280 M150 150 Q150 220 150 280 M210 160 Q190 220 150 280" stroke={CREAM} strokeOpacity="0.6" strokeWidth="2" fill="none" />
        <ellipse cx="95" cy="110" rx="48" ry="58" fill={accent} />
        <ellipse cx="210" cy="105" rx="48" ry="58" fill={GOLD} />
        <ellipse cx="152" cy="85" rx="52" ry="62" fill={CREAM} />
        <circle cx="80" cy="90" r="9" fill={CREAM} fillOpacity="0.5" />
      </svg>
    );
  }
  if (category === "new_year") {
    const burst = (cx: number, cy: number, r: number, c: string) =>
      Array.from({ length: 12 }, (_, k) => {
        const a = (k * Math.PI) / 6;
        return <line key={`${cx}-${k}`} x1={cx + Math.cos(a) * r * 0.3} y1={cy + Math.sin(a) * r * 0.3} x2={cx + Math.cos(a) * r} y2={cy + Math.sin(a) * r} stroke={c} strokeWidth="5" strokeLinecap="round" />;
      });
    return (
      <svg {...s} viewBox="0 0 300 300">
        {burst(110, 110, 80, GOLD)}
        {burst(210, 190, 60, CREAM)}
        {burst(90, 225, 40, accent)}
      </svg>
    );
  }
  if (category === "hanukkah") {
    return (
      <svg {...s} viewBox="0 0 300 300">
        <rect x="40" y="230" width="220" height="14" rx="7" fill={GOLD} />
        <rect x="143" y="245" width="14" height="40" fill={GOLD} />
        {Array.from({ length: 9 }, (_, k) => {
          const x = 48 + k * 25.5;
          const tall = k === 4;
          return (
            <g key={k}>
              <rect x={x - 5} y={tall ? 120 : 145} width="10" height={tall ? 110 : 85} rx="3" fill={CREAM} />
              <ellipse cx={x} cy={tall ? 108 : 133} rx="7" ry="11" fill={GOLD} />
            </g>
          );
        })}
      </svg>
    );
  }
  if (category === "thanksgiving") {
    return (
      <svg {...s} viewBox="0 0 300 300">
        <ellipse cx="150" cy="190" rx="95" ry="70" fill={accent} />
        <ellipse cx="150" cy="190" rx="40" ry="70" fill="#b8642c" />
        <rect x="143" y="105" width="14" height="30" rx="4" fill={GOLD} />
        <ellipse cx="190" cy="105" rx="34" ry="14" fill={GOLD} transform="rotate(-25 190 105)" />
      </svg>
    );
  }
  if (category === "reunion") {
    const lanterns = [[90, 120], [130, 90], [170, 80], [210, 92], [245, 122], [115, 160], [190, 140], [150, 170]];
    return (
      <svg {...s} viewBox="0 0 300 300">
        <path d="M150 280 C147 230 153 200 150 170 M150 190 C130 170 110 150 90 120 M150 186 C170 166 200 150 245 122 M150 172 C148 140 152 110 170 80" stroke="#7a5236" strokeWidth="9" strokeLinecap="round" fill="none" />
        {lanterns.map(([x, y], k) => (
          <ellipse key={k} cx={x} cy={y} rx="12" ry="15" fill={[CREAM, GOLD, "#9a4a22"][k % 3]} />
        ))}
      </svg>
    );
  }
  if (category === "general") {
    const bulbs = [40, 85, 130, 175, 220, 265];
    return (
      <svg {...s} viewBox="0 0 300 300">
        <path d="M10 110 Q150 200 290 110" stroke={CREAM} strokeOpacity="0.7" strokeWidth="3" fill="none" />
        {bulbs.map((x, k) => {
          const y = 110 + Math.sin((x / 300) * Math.PI) * 45;
          return <ellipse key={x} cx={x} cy={y + 22} rx="12" ry="17" fill={[GOLD, accent, CREAM][k % 3]} />;
        })}
      </svg>
    );
  }
  if (category === "celebration_of_life") {
    // v6.22: calm and respectful: one candle with a soft glow.
    return (
      <svg {...s} viewBox="0 0 300 300">
        <circle cx="150" cy="120" r="70" fill={CREAM} fillOpacity="0.12" />
        <rect x="122" y="140" width="56" height="120" rx="8" fill={CREAM} />
        <rect x="148" y="126" width="4" height="16" fill="#3a2a20" />
        <ellipse cx="150" cy="108" rx="13" ry="24" fill={GOLD} />
        <ellipse cx="150" cy="114" rx="6" ry="12" fill={CREAM} fillOpacity="0.8" />
      </svg>
    );
  }
  // v6.22: Easter (the bunny), Ramadan and the Eids (crescent moon and lantern) and every new kind
  // have their own picture; only Christmas (and an unknown kind) shows the tree.
  const own = OG_MOTIFS[category];
  if (own) {
    return (
      <svg {...s} viewBox="0 0 300 300">
        {own(accent)}
      </svg>
    );
  }
  // Christmas: tree, star, ornaments, snow.
  return (
    <svg {...s} viewBox="0 0 300 300">
      {[[40, 60], [250, 40], [270, 200], [30, 230], [210, 270], [80, 140]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill={CREAM} fillOpacity="0.7" />
      ))}
      <polygon points="150,55 215,165 85,165" fill="#2f6b4b" />
      <polygon points="150,100 235,230 65,230" fill="#3c7d59" />
      <rect x="137" y="230" width="26" height="34" fill="#6b4423" />
      <polygon points="150,28 158,48 180,48 162,60 169,81 150,68 131,81 138,60 120,48 142,48" fill={GOLD} />
      <circle cx="125" cy="150" r="9" fill={accent} />
      <circle cx="172" cy="135" r="8" fill={GOLD} />
      <circle cx="110" cy="205" r="9" fill={GOLD} />
      <circle cx="160" cy="190" r="10" fill={accent} />
      <circle cx="200" cy="212" r="8" fill={CREAM} />
    </svg>
  );
}

type OgFont = { name: string; data: Buffer; weight: 500 | 600 | 700; style: "normal" };

/**
 * The preview fonts ship in assets/og. `new URL(..., import.meta.url)` makes the
 * bundler copy them next to the route (so they're deployed); the process.cwd()
 * path is a fallback for local runs. If neither works, the image still renders
 * with the built-in font rather than failing.
 */
async function loadFonts(): Promise<OgFont[]> {
  const files = [
    { name: "Fraunces", file: "fraunces-600.ttf", weight: 600 as const, url: new URL("../../../assets/og/fraunces-600.ttf", import.meta.url) },
    { name: "Inter", file: "inter-500.ttf", weight: 500 as const, url: new URL("../../../assets/og/inter-500.ttf", import.meta.url) },
    { name: "Inter", file: "inter-700.ttf", weight: 700 as const, url: new URL("../../../assets/og/inter-700.ttf", import.meta.url) },
  ];
  const out: OgFont[] = [];
  for (const f of files) {
    const data = await readFile(f.url).catch(() => readFile(join(process.cwd(), "assets/og", f.file))).catch(() => null);
    if (data) out.push({ name: f.name, data, weight: f.weight, style: "normal" });
  }
  return out;
}

/** Small line icons for the pills (satori draws inline SVG). */
function WayIcon({ way, color }: { way: string; color: string }) {
  const common = { width: 40, height: 40, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: 2.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (way === "By video") {
    return (
      <svg {...common}>
        <rect x="2.5" y="6" width="13" height="12" rx="2.5" />
        <path d="M15.5 10.5 L21.5 7 V17 L15.5 13.5 Z" />
      </svg>
    );
  }
  if (way === "By phone") {
    return (
      <svg {...common}>
        <path d="M5 3.5h3.5l1.8 4.6-2.4 1.5a11.5 11.5 0 0 0 6.5 6.5l1.5-2.4 4.6 1.8V19a2 2 0 0 1-2 2A17.5 17.5 0 0 1 3 5.5a2 2 0 0 1 2-2Z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M3.5 11 L12 4 L20.5 11" />
      <path d="M6 9.5 V20 H18 V9.5" />
      <path d="M10 20 V14.5 H14 V20" />
    </svg>
  );
}

/** Font size so the host's name stays on one line in the right panel (about 800px wide). */
function nameSize(name: string): number {
  const n = name.length;
  if (n <= 16) return 74;
  if (n <= 20) return 64;
  if (n <= 24) return 56;
  if (n <= 30) return 46;
  return 40;
}

function clip(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "\u2026" : s;
}

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [p, fonts, gift] = await Promise.all([preview(code), loadFonts(), loadShareGift(code)]);

  const on = p?.enabled === true ? p : null;
  const cat = categoryOf(on?.category);
  const host = on ? shareHostName(on) : null;
  const name = host ? clip(host, 36) : null;
  const event = clip(on ? on.title : "A party on YuleRSVP", 44);
  const when = on ? shareWhen(on.party_date, on.party_time) : null;
  const ribbon = on && gift ? shareGiftRibbon(gift, giftName(on.category)) : null;
  // v6.20: the ways to be there, big. Phone only when dial-in is on. No address, nothing per guest.
  const ways = on ? shareWays(on, dialinConfig() !== null) : [];
  const several = ways.length > 1;
  const pillFont = ways.length >= 3 ? 46 : 52;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: CREAM, fontFamily: "Inter" }}>
        {/* Top: motif + who invited you to what, and when */}
        <div style={{ display: "flex", height: 404 }}>
          <div style={{ width: 320, height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: PINE, position: "relative" }}>
            <div style={{ position: "absolute", top: 22, left: 22, right: 22, bottom: 22, border: "2px solid " + GOLD, borderRadius: 26, opacity: 0.55, display: "flex" }} />
            <div style={{ display: "flex", transform: "scale(0.78)" }}>
              <Motif category={cat.id} accent={cat.theme.accent} />
            </div>
          </div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "40px 52px 30px 52px", color: PINE }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", fontSize: 24, fontWeight: 700, letterSpacing: 4, color: cat.theme.accent, textTransform: "uppercase" }}>
                {cat.eyebrow}
              </div>
              <div style={{ display: "flex", alignItems: "center", fontSize: 22, fontWeight: 500, color: "#4a5748" }}>
                <div style={{ display: "flex", width: 12, height: 12, borderRadius: 6, background: GOLD, marginRight: 10 }} />
                yulersvp.com
              </div>
            </div>
            {name ? (
              <div style={{ display: "flex", flexDirection: "column", marginTop: 16 }}>
                <div style={{ display: "flex", fontFamily: "Fraunces", fontSize: nameSize(name), lineHeight: 1.04 }}>{name}</div>
                <div style={{ display: "flex", marginTop: 6, fontSize: 38, fontWeight: 500, color: "#2d5c45" }}>invited you to</div>
              </div>
            ) : (
              <div style={{ display: "flex", marginTop: 16, fontFamily: "Fraunces", fontSize: 74, lineHeight: 1.04 }}>You&apos;re invited</div>
            )}
            <div style={{ display: "flex", marginTop: 10, fontSize: event.length > 30 ? 34 : 40, fontWeight: 700, color: PINE }}>{event}</div>
            {(when || ribbon) && (
              <div style={{ display: "flex", alignItems: "center", marginTop: "auto" }}>
                {when && <div style={{ display: "flex", background: PINE, color: CREAM, borderRadius: 999, padding: "10px 24px", fontSize: 28, fontWeight: 700 }}>{when}</div>}
                {ribbon && <div style={{ display: "flex", marginLeft: 14, background: GOLD, color: PINE, borderRadius: 999, padding: "10px 22px", fontSize: 24, fontWeight: 700 }}>{clip(ribbon, 30)}</div>}
              </div>
            )}
          </div>
        </div>
        {/* Bottom: how you can be there, big enough to read as a thumbnail */}
        <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", background: PINE, borderTop: "6px solid " + GOLD, padding: "0 52px" }}>
          <div style={{ display: "flex", fontSize: 24, fontWeight: 700, letterSpacing: 5, color: GOLD, textTransform: "uppercase" }}>
            {several ? "Join any way you like" : ways.length === 1 ? "How to join" : "Tap to see your invitation"}
          </div>
          {ways.length > 0 ? (
            <div style={{ display: "flex", marginTop: 16, alignItems: "center" }}>
              {ways.map((w, k) => (
                <div key={w} style={{ display: "flex", alignItems: "center", marginLeft: k === 0 ? 0 : 20, background: CREAM, color: PINE, borderRadius: 999, padding: "14px 30px 14px 24px", fontSize: pillFont, fontWeight: 700 }}>
                  <WayIcon way={w} color={PINE} />
                  <div style={{ display: "flex", marginLeft: 14 }}>{w}</div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: "flex", marginTop: 12, fontSize: 40, fontWeight: 700, color: CREAM }}>and reply in one tap</div>
          )}
        </div>
      </div>
    ),
    {
      ...size,
      fonts,
      headers: { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" },
    },
  );
}
