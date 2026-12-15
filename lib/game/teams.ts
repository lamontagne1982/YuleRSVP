/** Teams: 2 for up to 10 players, 3 for 11 to 20, 4 for 21 or more. Mixed at random, sizes within one. */
export function teamCount(players: number): number {
  if (players <= 10) return 2;
  if (players <= 20) return 3;
  return 4;
}

export function makeTeams<T>(players: T[], teams: number, random: () => number = Math.random): T[][] {
  const list = [...players];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  const out: T[][] = Array.from({ length: Math.max(1, teams) }, () => []);
  list.forEach((p, i) => out[i % out.length].push(p));
  return out;
}

/** Latecomers join the smallest team (the first one on a tie). */
export function smallestTeam(sizes: number[]): number {
  let best = 0;
  sizes.forEach((s, i) => {
    if (s < sizes[best]) best = i;
  });
  return best;
}

/** A team's score is the average of its players, so a bigger team has no head start. */
export function teamScores(players: { team: number | null; score: number; watching?: boolean }[], names: string[]): { name: string; team: number; score: number; size: number }[] {
  return names
    .map((name, team) => {
      const on = players.filter((p) => p.team === team && !p.watching);
      const score = on.length ? Math.round(on.reduce((a, p) => a + p.score, 0) / on.length) : 0;
      return { name, team, score, size: on.length };
    })
    .sort((a, b) => b.score - a.score || a.team - b.team);
}

/** "Team Pine 410 · Team Gold 385" */
export function teamTotalsLine(rows: { name: string; score: number }[]): string {
  return rows.map((r) => r.name + " " + r.score.toLocaleString("en-US")).join(" · ");
}

/** Team colors for the ring on each tile (told apart by name too, never by color alone). */
export const TEAM_RINGS = ["#2d8a5f", "#c9a227", "#b8323a", "#7fb4d6"];
