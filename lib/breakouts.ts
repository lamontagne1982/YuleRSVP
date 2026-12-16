/** v6.7 breakout rooms (browser and server safe). */
export type BreakoutRoom = {
  id: string;
  name: string;
  emoji: string | null;
  grownUp: boolean;
  /** null = anyone who can join the main room */
  only: string[] | null;
  open: boolean;
};

/** What guests and the room see (no guest lists). */
export type BreakoutPublic = { id: string; name: string; emoji: string | null; grownUp: boolean; count?: number | null; team?: number };

export const BREAKOUT_MAX = 12;

export const BREAKOUT_SUGGESTIONS: { name: string; emoji: string; grownUp?: boolean }[] = [
  { name: "Kids' room", emoji: "🧸", grownUp: true },
  { name: "Cooking room", emoji: "🍲" },
  { name: "Grandparents' corner", emoji: "☕" },
  { name: "Santa watch", emoji: "🛷", grownUp: true },
];

/** LiveKit room name for one breakout. */
export function breakoutRoomName(cardId: string, breakoutId: string): string {
  return `yule-${cardId}-b-${breakoutId}`;
}

/** LiveKit data topic the server uses to call everyone back to the main room. */
export const RECALL_TOPIC = "recall";
