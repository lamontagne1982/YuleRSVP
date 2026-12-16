/** v6.24: host-made teams for Online Parties (browser and server safe). */

/** What the room knows about the party's teams. Guests get only their own team (mine), never everyone's. */
export type TeamsState = {
  id: string;
  names: string[];
  status: "together" | "apart";
  activity: string | null;
  /** Host only: LiveKit identity (invitation id, or "host-<uid>") → team number. */
  assignments?: Record<string, number>;
  /** Guest only: this guest's team, or null if they're not on one. */
  mine?: number | null;
};

/** LiveKit data topic the server uses to tell everyone the teams changed. */
export const TEAMS_TOPIC = "teams";

/** LiveKit room name for one team's video space. */
export function teamRoomName(cardId: string, splitId: string, team: number): string {
  return `yule-${cardId}-t-${splitId}-${team}`;
}

/** Teams grouped from assignments: one list of identities per team. */
export function groupTeams(names: string[], assignments: Record<string, number>, present?: string[]): string[][] {
  const out = names.map(() => [] as string[]);
  for (const [k, t] of Object.entries(assignments)) {
    if (present && !present.includes(k)) continue;
    if (Number.isInteger(t) && t >= 0 && t < out.length) out[t].push(k);
  }
  return out;
}

/** Assignments from grouped teams. */
export function assignmentsFrom(teams: string[][]): Record<string, number> {
  const out: Record<string, number> = {};
  teams.forEach((keys, i) => keys.forEach((k) => (out[k] = i)));
  return out;
}

/** Everyday-language summary: "3 teams · 9 people". */
export function teamsSummary(names: string[], assignments: Record<string, number>): string {
  const n = Object.keys(assignments).length;
  return names.length + " teams · " + n + (n === 1 ? " person" : " people");
}
