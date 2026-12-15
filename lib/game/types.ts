/** Yule Know It: what the server sends (game_state). The right answer is only in "reveal". */
export type GamePhase = "intro" | "question" | "reveal" | "standings" | "finished";
export type GameStatus = GamePhase | "paused";

export type GamePlayer = {
  key: string;
  name: string;
  team: number | null;
  score: number;
  lastPoints: number;
  joinedAt: number | null;
  phone: boolean;
  watching: boolean;
};

export type GameSnapshot = {
  id: string;
  status: GameStatus;
  phase: GamePhase;
  seq: number;
  idx: number;
  count: number;
  mode: "points" | "memories";
  setLabel: string;
  theme: string;
  answerSeconds: number | null;
  playAs: "solo" | "teams";
  teamNames: string[];
  phaseStartedAt: string;
  phaseEndsAt: string | null;
  pausedLeftMs: number | null;
  serverNow: string;
  winnerName: string | null;
  manager: boolean;
  me: { key: string; name: string; team: number | null; joinedAt: number | null; watching: boolean; score: number; lastPoints: number } | null;
  answered: number;
  of: number;
  myChoice: number | null;
  players: GamePlayer[];
  question?: { idx: number; prompt: string; choices: string[]; double: boolean; mine: boolean; about: string | null };
  reveal?: { correct: number; funFact: string | null; counts: number[]; right: string[]; fastest: string | null; myPoints: number | null; skipped: boolean };
};

export type GameStateResponse = { game: GameSnapshot | null; lastWinner: string | null; error?: string; code?: string };

/** The start sheet's choices. */
export type GameSettings = {
  set: string;
  count: 5 | 10 | 15;
  level: "easy" | "mix" | "tricky";
  seconds: 20 | 30 | null;
  playAs: "solo" | "teams";
};

export type OwnQuestion = { question: string; answers: string[]; correct: number; fact?: string; about?: string };

export type GamePlan = {
  set?: string;
  level?: GameSettings["level"];
  count?: GameSettings["count"];
  seconds?: GameSettings["seconds"];
  order?: "mine-first" | "mix";
  memories?: boolean;
};
