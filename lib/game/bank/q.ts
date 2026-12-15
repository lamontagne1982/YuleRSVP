import "server-only";

export type Level = "easy" | "medium" | "tricky";
export type BankQuestion = {
  level: Level;
  prompt: string;
  right: string;
  wrong: [string, string, string];
  /** The page the fact was checked against. */
  source: string;
  fact?: string;
  /** Text the source page must contain (defaults to the right answer). */
  check?: string;
};

const LEVELS = { e: "easy", m: "medium", t: "tricky" } as const;

export function q(level: keyof typeof LEVELS, prompt: string, right: string, wrong: [string, string, string], source: string, fact?: string, check?: string): BankQuestion {
  return { level: LEVELS[level], prompt, right, wrong, source: source.startsWith("http") ? source : "https://en.wikipedia.org/wiki/" + source, fact, check };
}
