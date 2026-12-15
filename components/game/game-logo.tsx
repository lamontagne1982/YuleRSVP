import { LogoMark } from "@/components/logo";

/**
 * v6.23: the Yule Know It logo, from Daniel's options in brand-mock/mock2.html (variants A, B and C, on a
 * light or a dark background), with the "a game by YuleRSVP" line that uses the real LogoMark.
 *
 * Only inline styles and plain SVG, so the same component renders in the app and in the link-preview
 * pictures (next/og). Pass fonts={OG_LOGO_FONTS} there, because CSS variables don't exist in next/og.
 *
 * To switch every logo on the site to another variant, change GAME_LOGO_VARIANT below. That is the only line.
 */
export type GameLogoVariant = "a" | "b" | "c";
export type GameLogoTone = "light" | "dark";

/** The variant used everywhere (Daniel hasn't picked yet; "a" for now). */
export const GAME_LOGO_VARIANT: GameLogoVariant = "a";

const PINE = "#1a3a2a";
const CREAM = "#f7f1e3";
const BERRY = "#7a1f1f";
const GOLD_D = "#a8841a";
const GOLD_L = "#e6c766";

export const OG_LOGO_FONTS = { display: "Fraunces", sans: "Inter" };
const APP_FONTS = { display: "var(--font-fraunces), Georgia, serif", sans: "var(--font-inter), ui-sans-serif, system-ui, sans-serif" };

/** The game's mark: the holly-topped ornament in gold, with a question mark. */
function GameMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M20 9.5C16.5 5 11 4.6 7.2 6.8c2.6.6 3.4 3.1 5.6 3.8 2.2.8 4.6.6 7.2-1.1Z" fill="#3c8a5a" />
      <path d="M20 9.5C23.5 5 29 4.6 32.8 6.8c-2.6.6-3.4 3.1-5.6 3.8-2.2.8-4.6.6-7.2-1.1Z" fill="#2e6b45" />
      <circle cx="18.4" cy="8.6" r="1.8" fill="#d23c3a" />
      <circle cx="21.6" cy="8.6" r="1.8" fill="#b8312f" />
      <rect x="16.8" y="10.4" width="6.4" height="3.6" rx="1" fill={BERRY} />
      <circle cx="20" cy="25.5" r="12.5" fill={GOLD_D} />
      <circle cx="18" cy="23.2" r="9.6" fill="#c29a2a" />
      <circle cx="16.6" cy="21.8" r="5.6" fill="#d8b445" />
      <ellipse cx="15.4" cy="20.2" rx="3.2" ry="1.8" fill="#fff" opacity="0.3" transform="rotate(-32 15.4 20.2)" />
      <path d="M16.6 22.4c0-2.2 1.6-3.6 3.5-3.6s3.4 1.3 3.4 3.1c0 2.6-3.3 2.8-3.3 5.3" fill="none" stroke={PINE} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="20.2" cy="31.3" r="1.5" fill={PINE} />
    </svg>
  );
}

/**
 * <GameLogo /> uses GAME_LOGO_VARIANT. tone: "light" for a light background, "dark" for a dark one.
 * size: 1 is the size in the mock (a 92 px mark); the endorsement line never gets smaller than 12 px text.
 */
export function GameLogo({
  variant = GAME_LOGO_VARIANT,
  tone = "light",
  size = 1,
  align = "center",
  endorse = true,
  fonts = APP_FONTS,
  endorseSize,
}: {
  /** The endorsement line's own scale (1 = 15 px text), when it should not follow size. */
  endorseSize?: number;
  variant?: GameLogoVariant;
  tone?: GameLogoTone;
  size?: number;
  align?: "start" | "center";
  endorse?: boolean;
  fonts?: { display: string; sans: string };
}) {
  const s = size;
  const dark = tone === "dark";
  const e = endorseSize ?? Math.max(s, 0.8);
  const items = align === "center" ? "center" : "flex-start";
  let lock: React.ReactNode;
  if (variant === "b") {
    lock = (
      <div style={{ display: "flex", alignItems: "center", gap: 16 * s }}>
        <GameMark size={92 * s} />
        <div style={{ display: "flex", flexDirection: "column", fontFamily: fonts.display, fontWeight: 800, fontSize: 50 * s, lineHeight: 0.95, color: dark ? GOLD_L : BERRY }}>
          <div style={{ display: "flex", fontSize: 50 * s * 0.55, fontWeight: 600, letterSpacing: 0.5 * s, color: dark ? CREAM : PINE }}>Yule</div>
          <div style={{ display: "flex" }}>Know It?</div>
        </div>
      </div>
    );
  } else if (variant === "c") {
    lock = (
      <div style={{ display: "flex", alignItems: "center", gap: 14 * s, background: dark ? CREAM : PINE, borderRadius: 999, padding: 10 * s + "px " + 30 * s + "px " + 10 * s + "px " + 12 * s + "px" }}>
        <GameMark size={72 * s} />
        <div style={{ display: "flex", fontFamily: fonts.display, fontWeight: 700, fontSize: 44 * s, lineHeight: 1.1, color: dark ? PINE : CREAM, whiteSpace: "nowrap" }}>
          <span>Yule</span>
          <span style={{ marginLeft: "0.25em", fontStyle: "italic", color: dark ? GOLD_D : GOLD_L }}>Know It</span>
        </div>
      </div>
    );
  } else {
    lock = (
      <div style={{ display: "flex", alignItems: "center", gap: 16 * s }}>
        <GameMark size={92 * s} />
        <div style={{ display: "flex", fontFamily: fonts.display, fontWeight: 800, fontSize: 58 * s, letterSpacing: -0.02 * 58 * s, lineHeight: 1, color: dark ? CREAM : PINE, whiteSpace: "nowrap" }}>
          <span>Yule</span>
          <span style={{ marginLeft: "0.25em", fontStyle: "italic", fontWeight: 600, color: dark ? GOLD_L : GOLD_D }}>Know It</span>
        </div>
      </div>
    );
  }
  return (
    <div role="img" aria-label={endorse ? "Yule Know It, a game by YuleRSVP" : "Yule Know It"} data-testid="game-logo" data-variant={variant} style={{ display: "flex", flexDirection: "column", alignItems: items, gap: 14 * s }}>
      {lock}
      {endorse && (
        <div style={{ display: "flex", alignItems: "center", gap: 6 * e, fontFamily: fonts.sans, fontWeight: 600, fontSize: 15 * e, letterSpacing: 0.3 * e, color: dark ? "#cfc8b5" : "#5b6b60", whiteSpace: "nowrap" }}>
          <span>a game by</span>
          <LogoMark size={20 * e} className="" />
          <div style={{ display: "flex", alignItems: "baseline", fontFamily: fonts.display, fontWeight: 600, fontSize: 17 * e, color: dark ? CREAM : PINE }}>
            <span>Yule</span>
            <span style={{ fontFamily: fonts.sans, fontSize: 10.5 * e, letterSpacing: 2.1 * e, marginLeft: 2 * e, color: dark ? GOLD_L : BERRY }}>RSVP</span>
          </div>
        </div>
      )}
    </div>
  );
}

/** Light or dark logo for a card color ("#rrggbb"): light backgrounds get the light-tone logo. */
export function logoToneFor(background: string): GameLogoTone {
  const m = /^#?([0-9a-f]{6})$/i.exec(background.trim());
  if (!m) return "dark";
  const n = parseInt(m[1], 16);
  const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return lum > 0.6 ? "light" : "dark";
}
