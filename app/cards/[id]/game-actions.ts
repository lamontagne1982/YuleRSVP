"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { friendlyDbError, isSchemaOutdated } from "@/lib/db-error";
import type { ActionResult } from "@/lib/form-state";
import { isSetKey } from "@/lib/game/sets";
import type { GamePlan, OwnQuestion } from "@/lib/game/types";
import { isUuid } from "@/lib/validation";

/* v6.23 Plan the game: the host's saved defaults and own questions (RLS: the card's owner or a co-host). */

const ok = (message: string): ActionResult => ({ ok: true, message, error: null });
const fail = (error: string): ActionResult => ({ ok: false, message: null, error });

const tidy = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

async function cleanPlan(plan: GamePlan): Promise<GamePlan> {
  const out: GamePlan = {};
  if (plan.set && (isSetKey(plan.set) || plan.set === "own")) out.set = plan.set;
  if (plan.level === "easy" || plan.level === "mix" || plan.level === "tricky") out.level = plan.level;
  if (plan.count === 5 || plan.count === 10 || plan.count === 15) out.count = plan.count;
  if (plan.seconds === 20 || plan.seconds === 30 || plan.seconds === null) out.seconds = plan.seconds;
  out.order = plan.order === "mix" ? "mix" : "mine-first";
  if (plan.memories === true) out.memories = true;
  return out;
}

/** Returns the cleaned list, or a plain-language problem. */
async function cleanQuestions(list: OwnQuestion[]): Promise<OwnQuestion[] | string> {
  if (!Array.isArray(list)) return "Those questions couldn't be read.";
  if (list.length > 30) return "You can add up to 30 questions.";
  const out: OwnQuestion[] = [];
  for (const [i, q] of list.entries()) {
    const question = tidy(q.question, 140);
    const answers = (Array.isArray(q.answers) ? q.answers : []).map((a) => tidy(a, 40));
    const n = i + 1;
    if (!question) return "Question " + n + " needs its question.";
    if (answers.length !== 4 || answers.some((a) => !a)) return "Question " + n + " needs all four answers.";
    if (new Set(answers.map((a) => a.toLowerCase())).size !== 4) return "Question " + n + " has the same answer twice.";
    const correct = Number(q.correct);
    if (!Number.isInteger(correct) || correct < 0 || correct > 3) return "Question " + n + " needs the right answer picked.";
    const fact = tidy(q.fact, 200);
    out.push({ question, answers, correct, ...(fact ? { fact } : {}) });
  }
  return out;
}

export async function saveGamePlan(cardId: string, plan: GamePlan, own: OwnQuestion[]): Promise<ActionResult> {
  if (!isUuid(cardId)) return fail("That card could not be found.");
  const questions = await cleanQuestions(own);
  if (typeof questions === "string") return fail(questions);
  const settings = await cleanPlan(plan);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("card_game_plans").upsert({ card_id: cardId, settings, own_questions: questions }, { onConflict: "card_id" });
  if (error) {
    if (isSchemaOutdated(error)) return fail("The game needs the latest database update (migration 020). Ask whoever runs the site to apply it.");
    return fail(friendlyDbError(error, "Could not save the game plan. Please try again."));
  }
  revalidatePath("/cards/" + cardId);
  revalidatePath("/cards/" + cardId + "/live");
  return ok("Saved the game plan.");
}
