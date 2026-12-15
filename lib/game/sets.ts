/** The question sets the start sheet offers (labels only; the questions live in lib/game/bank, server-side). */
export type SetKey = "christmas" | "hanukkah" | "kwanzaa" | "diwali" | "lunar_new_year" | "july_fourth" | "world" | "general" | "own" | "memories";

export const SET_LABELS: Record<SetKey, string> = {
  christmas: "Christmas",
  hanukkah: "Hanukkah",
  kwanzaa: "Kwanzaa",
  diwali: "Diwali",
  lunar_new_year: "Lunar New Year",
  july_fourth: "Fourth of July",
  world: "Holidays around the world",
  general: "General knowledge",
  own: "Your own questions",
  memories: "Memories",
};

/** The eight built-in sets, in the order they're listed. */
export const BUILT_IN_SETS: SetKey[] = ["christmas", "hanukkah", "kwanzaa", "diwali", "lunar_new_year", "july_fourth", "world", "general"];

export function isSetKey(v: unknown): v is SetKey {
  return typeof v === "string" && v in SET_LABELS;
}

/** "Christmas questions", "General knowledge questions", "questions about Maya". */
export function questionsWord(set: SetKey | string, n: number): string {
  const label = set === "own" ? "of your own" : set === "memories" ? "memory" : SET_LABELS[set as SetKey] ?? "";
  const noun = n === 1 ? "question" : "questions";
  if (set === "own") return n + " " + noun + " " + label;
  return n + " " + (label ? label + " " : "") + noun;
}

/** The short demo "Play a game at your party" (linked only from Online Party places). */
export const GAME_DEMO_HREF = "/tour/play-a-game";

export const MINUTES: Record<number, number> = { 5: 4, 10: 8, 15: 12 };
export function minutesFor(n: number): number {
  return MINUTES[n] ?? Math.max(1, Math.round(n * 0.8));
}
