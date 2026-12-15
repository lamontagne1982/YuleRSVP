import "server-only";
import type { BankQuestion, Level } from "./q";
import { CHRISTMAS } from "./christmas";
import { HANUKKAH } from "./hanukkah";
import { KWANZAA } from "./kwanzaa";
import { DIWALI } from "./diwali";
import { LUNAR_NEW_YEAR } from "./lunar-new-year";
import { JULY_FOURTH } from "./july-fourth";
import { WORLD } from "./world";
import { GENERAL } from "./general";
import type { OwnQuestion } from "@/lib/game/types";

/** The built-in question sets. Server-only: no browser ever gets a right answer from here. */
export const BANK: Record<string, BankQuestion[]> = {
  christmas: CHRISTMAS,
  hanukkah: HANUKKAH,
  kwanzaa: KWANZAA,
  diwali: DIWALI,
  lunar_new_year: LUNAR_NEW_YEAR,
  july_fourth: JULY_FOURTH,
  world: WORLD,
  general: GENERAL,
};

/** What game_start takes: the right answer first (the database shuffles the order). */
export type StartQuestion = { prompt: string; choices: string[]; correct: number; fact?: string; author?: "host"; about?: string };

const ORDER: Record<"easy" | "mix" | "tricky", Level[][]> = {
  easy: [["easy"], ["medium"], ["tricky"]],
  mix: [["easy", "medium", "tricky"]],
  tricky: [["tricky"], ["medium"], ["easy"]],
};

function shuffle<T>(list: T[], random: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pick n questions from a set at a level. Family mix spreads easy, medium and tricky; questions used last time go last. */
export function pickFromBank(set: string, n: number, level: "easy" | "mix" | "tricky", opts: { avoid?: Set<string>; random?: () => number } = {}): StartQuestion[] {
  const random = opts.random ?? Math.random;
  const pool = BANK[set] ?? BANK.general;
  const avoid = opts.avoid ?? new Set<string>();
  const out: BankQuestion[] = [];
  const take = (list: BankQuestion[]) => {
    const fresh = shuffle(list.filter((q) => !avoid.has(q.prompt) && !out.includes(q)), random);
    const used = shuffle(list.filter((q) => avoid.has(q.prompt) && !out.includes(q)), random);
    for (const q of [...fresh, ...used]) if (out.length < n) out.push(q);
  };
  if (level === "mix") {
    // Family mix alternates easy and standard questions (standard means medium or tricky), ending on a standard one.
    const easy = shuffle(pool.filter((q) => q.level === "easy" && !avoid.has(q.prompt)), random);
    const std = shuffle(pool.filter((q) => q.level !== "easy" && !avoid.has(q.prompt)), random);
    const nEasy = Math.min(easy.length, Math.floor(n / 2));
    const picksE = easy.slice(0, nEasy);
    const picksS = std.slice(0, n - nEasy);
    const order: BankQuestion[] = [];
    // Standard questions take the even-from-the-end slots so the last (double) one is standard.
    for (let i = 0; i < n; i++) {
      const fromEnd = n - 1 - i;
      const wantStd = fromEnd % 2 === 0;
      const next = (wantStd ? picksS.shift() ?? picksE.shift() : picksE.shift() ?? picksS.shift());
      if (next) order.push(next);
    }
    out.push(...order);
    take(pool);
  } else {
    for (const levels of ORDER[level]) take(pool.filter((q) => levels.includes(q.level)));
  }
  return out.slice(0, n).map((q) => ({ prompt: q.prompt, choices: [q.right, ...q.wrong], correct: 0, fact: q.fact }));
}

/** The host's own questions, as game_start takes them. author "host" means the host sits them out. */
export function fromOwn(list: OwnQuestion[], about: string | null): StartQuestion[] {
  return list
    .filter((q) => q.question.trim() && q.answers.filter((a) => a.trim()).length >= 2)
    .map((q) => {
      const answers = q.answers.map((a) => a.trim()).filter(Boolean).slice(0, 4);
      const correct = Math.min(Math.max(0, q.correct), answers.length - 1);
      return { prompt: q.question.trim(), choices: answers, correct, fact: q.fact?.trim() || undefined, author: "host" as const, about: q.about ?? about ?? undefined };
    });
}

/** Put the host's questions first, or spread them through the game. */
export function combine(own: StartQuestion[], bank: StartQuestion[], n: number, order: "mine-first" | "mix", random: () => number = Math.random): StartQuestion[] {
  const mine = own.slice(0, n);
  const rest = bank.slice(0, Math.max(0, n - mine.length));
  if (order === "mine-first") return [...mine, ...rest];
  const all = [...rest];
  for (const q of mine) all.splice(Math.floor(random() * (all.length + 1)), 0, q);
  return all.slice(0, n);
}

export function bankCounts(): Record<string, number> {
  return Object.fromEntries(Object.entries(BANK).map(([k, v]) => [k, v.length]));
}
