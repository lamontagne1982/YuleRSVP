"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { friendlyDbError } from "@/lib/db-error";
import type { ActionResult } from "@/lib/form-state";
import { isUuid } from "@/lib/validation";

/* v6.7 breakout rooms: host set-up (RLS limits every write to the card's owner). */

const ok = (message: string): ActionResult => ({ ok: true, message, error: null });
const fail = (error: string): ActionResult => ({ ok: false, message: null, error });

export type BreakoutDraft = {
  name: string;
  emoji?: string | null;
  grownUp?: boolean;
  only?: string[] | null;
  open?: boolean;
};

function clean(d: BreakoutDraft) {
  const name = String(d.name ?? "").replace(/[<>"\\]/g, "").trim().slice(0, 40);
  const emoji = d.emoji ? Array.from(String(d.emoji).trim()).slice(0, 2).join("").slice(0, 8) || null : null;
  const only = Array.isArray(d.only) ? d.only.filter(isUuid).slice(0, 300) : null;
  return { name, emoji, grown_up_recommended: d.grownUp === true, only_invitations: only && only.length > 0 ? only : null, is_open: d.open !== false };
}

function refresh(cardId: string) {
  revalidatePath(`/cards/${cardId}`);
  revalidatePath(`/cards/${cardId}/live`);
}

export async function addBreakout(cardId: string, draft: BreakoutDraft): Promise<ActionResult> {
  if (!isUuid(cardId)) return fail("That card could not be found.");
  const row = clean(draft);
  if (!row.name) return fail("Give the room a name.");
  const { supabase } = await requireUser();
  const { count } = await supabase.from("live_breakouts").select("id", { count: "exact", head: true }).eq("card_id", cardId);
  const { error } = await supabase.from("live_breakouts").insert({ ...row, card_id: cardId, sort_order: count ?? 0 });
  if (error) return fail(friendlyDbError(error, "Could not add that room. Please try again."));
  refresh(cardId);
  return ok(`Added ${row.name}.`);
}

export async function updateBreakout(cardId: string, id: string, draft: BreakoutDraft): Promise<ActionResult> {
  if (!isUuid(cardId) || !isUuid(id)) return fail("That room could not be found.");
  const row = clean(draft);
  if (!row.name) return fail("Give the room a name.");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("live_breakouts").update(row).eq("id", id).eq("card_id", cardId).select("id");
  if (error || !data?.length) return fail(friendlyDbError(error, "Could not save that room. Please try again."));
  refresh(cardId);
  return ok("Saved.");
}

export async function removeBreakout(cardId: string, id: string): Promise<ActionResult> {
  if (!isUuid(cardId) || !isUuid(id)) return fail("That room could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.from("live_breakouts").delete().eq("id", id).eq("card_id", cardId);
  if (error) return fail(friendlyDbError(error, "Could not remove that room. Please try again."));
  refresh(cardId);
  return ok("Room removed.");
}
