import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { DemoScene } from "@/lib/tour/og-art";
import { GameLogo, OG_LOGO_FONTS } from "@/components/game/game-logo";
import { DEMOS, demoMinutes, type PublicDemo } from "@/lib/tour/public-demos";

/**
 * v6.17: the link-preview pictures for the public demos (1200 x 630).
 * Brand look (cream, pine, gold) plus a scene drawn for that demo. Nothing here reads a
 * database or a visitor: it only uses lib/tour/public-demos.ts.
 */
export const OG_SIZE = { width: 1200, height: 630 };

const CREAM = "#f7f1e3";
const PINE = "#1a3a2a";
const GOLD = "#c9a227";
const BERRY = "#7a1f1f";

type OgFont = { name: string; data: Buffer; weight: 500 | 600 | 700; style: "normal" };

async function loadFonts(): Promise<OgFont[]> {
  const files = [
    { name: "Fraunces", file: "fraunces-600.ttf", weight: 600 as const, url: new URL("../../assets/og/fraunces-600.ttf", import.meta.url) },
    { name: "Inter", file: "inter-500.ttf", weight: 500 as const, url: new URL("../../assets/og/inter-500.ttf", import.meta.url) },
    { name: "Inter", file: "inter-700.ttf", weight: 700 as const, url: new URL("../../assets/og/inter-700.ttf", import.meta.url) },
  ];
  const out: OgFont[] = [];
  for (const f of files) {
    const data = await readFile(f.url).catch(() => readFile(join(process.cwd(), "assets/og", f.file))).catch(() => null);
    if (data) out.push({ name: f.name, data, weight: f.weight, style: "normal" });
  }
  return out;
}

const HEADERS = { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" };

export async function demoImage(demo: PublicDemo) {
  const fonts = await loadFonts();
  const t = demo.title;
  const titleSize = t.length > 38 ? 54 : t.length > 26 ? 62 : 72;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: CREAM, fontFamily: "Inter" }}>
        <div style={{ width: 470, height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: PINE, position: "relative" }}>
          <div style={{ position: "absolute", top: 24, left: 24, right: 24, bottom: 24, border: "2px solid " + GOLD, borderRadius: 28, opacity: 0.55, display: "flex" }} />
          {demo.art === "game" ? (
            // v6.23: the play-a-game picture carries the Yule Know It logo above a smaller scene.
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <GameLogo tone="dark" size={0.68} endorseSize={1.35} fonts={OG_LOGO_FONTS} />
              <div style={{ display: "flex", position: "relative", alignItems: "center", justifyContent: "center", marginTop: 18, width: 300, height: 300 }}>
                <div style={{ position: "absolute", width: 280, height: 280, borderRadius: 140, background: "#2d5c45", opacity: 0.55, display: "flex" }} />
                <DemoScene art={demo.art} size={300} />
              </div>
            </div>
          ) : (
            <>
              <div style={{ position: "absolute", width: 380, height: 380, borderRadius: 190, background: "#2d5c45", opacity: 0.55, display: "flex" }} />
              <DemoScene art={demo.art} size={400} />
            </>
          )}
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "52px 60px", color: PINE }}>
          <div style={{ display: "flex", fontSize: 23, fontWeight: 700, letterSpacing: 4, color: BERRY, textTransform: "uppercase" }}>
            {demo.partId ? "A little YuleRSVP walkthrough" : "The whole YuleRSVP walkthrough"}
          </div>
          <div style={{ display: "flex", marginTop: 18, fontFamily: "Fraunces", fontSize: titleSize, lineHeight: 1.06 }}>{t}</div>
          <div style={{ display: "flex", marginTop: 24, fontSize: 30, fontWeight: 500, lineHeight: 1.3, color: "#2d5c45" }}>
            {demo.line.length > 118 ? demo.line.slice(0, 116) + "…" : demo.line}
          </div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 30 }}>
            <div style={{ display: "flex", alignItems: "center", background: PINE, color: CREAM, borderRadius: 999, padding: "11px 26px", fontSize: 26, fontWeight: 700 }}>
              <svg width="22" height="22" viewBox="0 0 22 22" style={{ marginRight: 12 }}>
                <polygon points="4,2 20,11 4,20" fill={GOLD} />
              </svg>
              {demoMinutes(demo) + " \u00b7 tap along"}
            </div>
            <div style={{ display: "flex", marginLeft: 18, fontSize: 24, fontWeight: 500, color: "#4a5748" }}>Nothing gets sent</div>
          </div>
          <div style={{ display: "flex", marginTop: "auto", paddingTop: 22, alignItems: "center", fontSize: 24, color: "#4a5748" }}>
            <div style={{ display: "flex", width: 14, height: 14, borderRadius: 7, background: GOLD, marginRight: 12 }} />
            {"yulersvp.com/tour/" + demo.slug}
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts, headers: HEADERS },
  );
}

/** The gallery's picture: a ring of scenes under "Take a little tour". */
export async function galleryImage() {
  const fonts = await loadFonts();
  const picks = ["globe", "phone", "plunger", "envelope", "pot"].map((a) => DEMOS.find((d) => d.art === a)).filter((d): d is PublicDemo => !!d);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: PINE, color: CREAM, fontFamily: "Inter", position: "relative", padding: "54px 64px" }}>
        <div style={{ position: "absolute", top: 20, left: 20, right: 20, bottom: 20, border: "2px solid " + GOLD, borderRadius: 30, opacity: 0.45, display: "flex" }} />
        <div style={{ display: "flex", fontSize: 24, fontWeight: 700, letterSpacing: 5, color: GOLD, textTransform: "uppercase" }}>YuleRSVP · Little walkthroughs</div>
        <div style={{ display: "flex", marginTop: 16, fontFamily: "Fraunces", fontSize: 88, lineHeight: 1.04 }}>Take a little tour</div>
        <div style={{ display: "flex", marginTop: 16, fontSize: 32, fontWeight: 500, color: "#d8d2c2" }}>
          Tap along through a whole party, or just the part you’re curious about. Nothing is real and nothing gets sent.
        </div>
        <div style={{ display: "flex", marginTop: "auto", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 26, color: "#d8d2c2" }}>
            <div style={{ display: "flex", width: 14, height: 14, borderRadius: 7, background: GOLD, marginRight: 12 }} />
            yulersvp.com/tour
          </div>
          <div style={{ display: "flex" }}>
            {picks.map((d, i) => (
              <div key={d.slug} style={{ display: "flex", width: 150, height: 150, borderRadius: 75, background: "#2d5c45", border: "3px solid " + GOLD, alignItems: "center", justifyContent: "center", marginLeft: i ? -18 : 0 }}>
                <DemoScene art={d.art} size={128} />
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts, headers: HEADERS },
  );
}
