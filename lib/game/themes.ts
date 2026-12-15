import { categoryOf } from "@/lib/occasions";

/** The pictures on the four answer tiles, the clock's look and the card's corner art, for each kind of party. */
export type Picture =
  | "ornament" | "star" | "bell" | "snowflake" | "dreidel" | "candle" | "coin" | "diya" | "lotus" | "flower" | "sparkle" | "lantern" | "envelope" | "blossom" | "knot"
  | "corn" | "cup" | "firework" | "sparkler" | "basket" | "gift" | "balloon" | "confetti" | "leaf" | "feather" | "sprig";
export type TimerLook = "ribbon" | "candle" | "diya" | "sparkler" | "lanterns";

export type GameTheme = {
  pictures: [Picture, Picture, Picture, Picture];
  timer: TimerLook;
  corner: Picture;
  accent: string;
  panel: string;
  panelText: string;
  panelLabel: string;
  confetti: string[];
};

type Look = { pictures: GameTheme["pictures"]; timer: TimerLook; corner: Picture };
const CHRISTMAS: Look = { pictures: ["ornament", "star", "bell", "snowflake"], timer: "ribbon", corner: "sprig" };
const FESTIVE: Look = { pictures: ["gift", "balloon", "star", "confetti"], timer: "ribbon", corner: "confetti" };
const CANDLE: Look = { pictures: ["candle", "dreidel", "coin", "star"], timer: "candle", corner: "candle" };
const SUMMER: Look = { pictures: ["star", "firework", "sparkler", "basket"], timer: "sparkler", corner: "firework" };
const LOOKS: Record<string, Look> = {
  christmas: CHRISTMAS,
  hanukkah: CANDLE,
  kwanzaa: { pictures: ["candle", "corn", "cup", "star"], timer: "candle", corner: "corn" },
  diwali: { pictures: ["diya", "lotus", "flower", "sparkle"], timer: "diya", corner: "lantern" },
  holi: { pictures: ["flower", "lotus", "sparkle", "star"], timer: "ribbon", corner: "flower" },
  other_holiday: { pictures: ["lantern", "envelope", "blossom", "knot"], timer: "lanterns", corner: "lantern" },
  july_fourth: SUMMER,
  memorial_day: SUMMER,
  labor_day: SUMMER,
  new_year: { pictures: ["firework", "star", "sparkler", "confetti"], timer: "sparkler", corner: "firework" },
  celebration_of_life: { pictures: ["leaf", "candle", "feather", "flower"], timer: "candle", corner: "leaf" },
};

export function gameTheme(category: string | null | undefined): GameTheme {
  const c = categoryOf(category);
  const look = LOOKS[c.id] ?? FESTIVE;
  return {
    ...look,
    accent: c.theme.accent,
    panel: c.theme.panel,
    panelText: c.theme.panelText,
    panelLabel: c.theme.panelLabel,
    confetti: [c.theme.accent, c.theme.seal, c.theme.panelLabel],
  };
}

/** Names for screen readers (the tiles are told apart by picture and number, not color). */
export const PICTURE_NAMES: Record<Picture, string> = {
  ornament: "ornament", star: "star", bell: "bell", snowflake: "snowflake", dreidel: "dreidel", candle: "candle", coin: "coin", diya: "diya",
  lotus: "lotus", flower: "marigold", sparkle: "sparkle", lantern: "lantern", envelope: "red envelope", blossom: "plum blossom", knot: "knot",
  corn: "corn", cup: "cup", firework: "firework", sparkler: "sparkler", basket: "picnic basket", gift: "gift", balloon: "balloon", confetti: "confetti",
  leaf: "leaf", feather: "feather", sprig: "pine sprig",
};
