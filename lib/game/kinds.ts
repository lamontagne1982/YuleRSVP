import type { CategoryId } from "@/lib/occasions";
import { BUILT_IN_SETS, type SetKey } from "./sets";

/** How the game fits each kind of party (spec section 5). lib/occasions.ts doesn't change. */
export type KindGame = {
  /** The set Start a game uses with no choices. */
  set: SetKey;
  /** Sets listed first in "Change the questions". */
  offered: SetKey[];
  /** Points (everyone), Memories (Celebration of Life, off until the host turns it on). */
  mode: "points" | "memories";
  /** The guest of honor kinds: "About the guest of honor" questions come first. */
  honoree: boolean;
};

const H = (set: SetKey, ...offered: SetKey[]): KindGame => ({ set, offered, mode: "points", honoree: false });
const LIFE: KindGame = { set: "general", offered: ["world"], mode: "points", honoree: true };

const KINDS: Partial<Record<CategoryId, KindGame>> = {
  christmas: H("christmas", "world"),
  hanukkah: H("hanukkah", "world"),
  new_year: H("world", "general"),
  thanksgiving: H("world", "general"),
  easter: H("world", "general"),
  passover: H("world", "hanukkah"),
  rosh_hashanah: H("world", "hanukkah"),
  halloween: H("world", "general"),
  july_fourth: H("july_fourth", "general"),
  memorial_day: H("general", "july_fourth"),
  labor_day: H("general", "july_fourth"),
  mothers_day: { ...LIFE },
  fathers_day: { ...LIFE },
  other_holiday: H("world", "lunar_new_year", "christmas", "hanukkah", "kwanzaa", "diwali", "july_fourth"),
  diwali: H("diwali", "world"),
  holi: H("world", "diwali"),
  kwanzaa: H("kwanzaa", "world"),
  ramadan: H("world", "general"),
  eid_fitr: H("world", "general"),
  eid_adha: H("world", "general"),
  st_patricks: H("world", "general"),
  oktoberfest: H("world", "general"),
  birthday: LIFE,
  graduation: LIFE,
  retirement: LIFE,
  baby_shower: LIFE,
  housewarming: LIFE,
  bar_bat_mitzvah: LIFE,
  baptism: LIFE,
  first_communion: LIFE,
  quinceanera: LIFE,
  going_away: LIFE,
  celebration_of_life: { set: "memories", offered: [], mode: "memories", honoree: true },
  reunion: { set: "general", offered: ["world"], mode: "points", honoree: false },
  super_bowl: H("general", "july_fourth"),
  block_party: H("general", "world"),
  game_night: H("general", "world"),
  barbecue: H("general", "world"),
  general: H("general", "world"),
};

export function kindGame(category: string | null | undefined): KindGame {
  return KINDS[(category ?? "") as CategoryId] ?? H("world", "general");
}

/** Every set in the list, the kind's own first. */
export function setOrder(category: string | null | undefined): SetKey[] {
  const k = kindGame(category);
  if (k.mode === "memories") return ["memories"];
  const first: SetKey[] = [k.set, ...k.offered].filter((s) => s !== "memories");
  return [...first, ...BUILT_IN_SETS.filter((s) => !first.includes(s))];
}

/** Celebration of Life: the game is off until the host plans Memories questions. */
export function gameOffByDefault(category: string | null | undefined): boolean {
  return kindGame(category).mode === "memories";
}

const TEAM_NAMES: Record<string, string[]> = {
  christmas: ["Team Pine", "Team Gold", "Team Holly", "Team Snow"],
  diwali: ["Team Diya", "Team Lotus", "Team Marigold", "Team Rangoli"],
  hanukkah: ["Team Olive", "Team Silver", "Team Dreidel", "Team Candle"],
  kwanzaa: ["Team Unity", "Team Harvest", "Team Kinara", "Team Purpose"],
  july_fourth: ["Team Stars", "Team Stripes", "Team Sparkler", "Team Liberty"],
  new_year: ["Team Midnight", "Team Confetti", "Team Sparkle", "Team Countdown"],
};
const DEFAULT_TEAMS = ["Team Gold", "Team Pine", "Team Sky", "Team Berry"];

export function teamNamesFor(category: string | null | undefined, n: number): string[] {
  return (TEAM_NAMES[category ?? ""] ?? DEFAULT_TEAMS).slice(0, Math.max(2, Math.min(4, n)));
}
