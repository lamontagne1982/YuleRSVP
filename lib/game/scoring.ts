/** Scoring, mirrored from migration 020 (the server does the real scoring at the reveal). */
export function pointsFor(opts: { correct: boolean; speed: number; timed: boolean; double: boolean; memories?: boolean }): number {
  if (opts.memories || !opts.correct) return 0;
  const base = opts.timed ? 100 + Math.round(50 * Math.max(0, Math.min(1, opts.speed))) : 100;
  return base * (opts.double ? 2 : 1);
}

/** Places with ties sharing a place: scores 520, 410, 410, 300 → 1, 2, 2, 4. */
export function places(scores: number[]): number[] {
  return scores.map((s) => 1 + scores.filter((t) => t > s).length);
}

export function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return n + "th";
  return n + (["th", "st", "nd", "rd"][n % 10] ?? "th");
}

export const fmt = (n: number) => n.toLocaleString("en-US");

/** "1 Grandma Ruth 1,240 · 2 Uncle Joe 1,105 · 3 Maya 990" */
export function podiumLine(rows: { name: string; score: number }[]): string {
  const sorted = [...rows].sort((a, b) => b.score - a.score);
  const pl = places(sorted.map((r) => r.score));
  return sorted
    .slice(0, 3)
    .map((r, i) => pl[i] + " " + r.name + " " + fmt(r.score))
    .join(" · ");
}

/** "You came in 4th with 870 points." */
export function finishLine(place: number, score: number, tied = false): string {
  return "You came in " + (tied ? "tied for " : "") + ordinal(place) + " with " + fmt(score) + (score === 1 ? " point." : " points.");
}

/** "Grandma Ruth is in the lead with 520." */
export function leadLine(rows: { name: string; score: number }[]): string | null {
  const sorted = [...rows].sort((a, b) => b.score - a.score);
  if (!sorted.length || sorted[0].score <= 0) return null;
  const tied = sorted.filter((r) => r.score === sorted[0].score);
  if (tied.length > 1) return tied.slice(0, 2).map((r) => r.name).join(" and ") + (tied.length > 2 ? " and others are" : " are") + " tied for the lead with " + fmt(sorted[0].score) + ".";
  return sorted[0].name + " is in the lead with " + fmt(sorted[0].score) + ".";
}

/** The line each player sees at the reveal. Never "Wrong". */
export function resultLine(opts: { points: number | null; rightAnswer: string; answered: boolean; memories: boolean; mine: boolean; watching: boolean; skipped?: boolean }): string {
  if (opts.skipped) return "The host skipped this one. The answer was " + opts.rightAnswer + ".";
  if (opts.mine) return "You wrote this one. The answer was " + opts.rightAnswer + ".";
  if (opts.memories) return "The answer was " + opts.rightAnswer + ".";
  if (opts.watching) return "The answer was " + opts.rightAnswer + ".";
  if (opts.points && opts.points > 0) return "You got it! +" + fmt(opts.points);
  return "Not this time. The answer was " + opts.rightAnswer + ".";
}
