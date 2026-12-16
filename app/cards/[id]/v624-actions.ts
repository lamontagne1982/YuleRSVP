"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import type { ActionResult } from "@/lib/form-state";
import { isSchemaOutdated } from "@/lib/db-error";
import { isUuid } from "@/lib/validation";

const fail = (error: string): ActionResult => ({ ok: false, message: null, error });
const ok = (message: string): ActionResult => ({ ok: true, message, error: null });
const NEEDS_021 = "This needs the site's latest database update (migrations/021_v6.24.sql).";

/** v6.24: the host asks one guest to bring an item on the list (null: still needed). */
export async function hostBringAssign(cardId: string, itemId: string, invitationId: string | null): Promise<ActionResult> {
  if (!isUuid(cardId) || !isUuid(itemId) || (invitationId !== null && !isUuid(invitationId))) return fail("That item could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("bring_item_assign", { p_card_id: cardId, p_item_id: itemId, p_invitation_id: invitationId });
  if (error) return fail(isSchemaOutdated(error) ? NEEDS_021 : "We couldn't save that. Please try again.");
  revalidatePath("/cards/" + cardId);
  return ok("Saved");
}

/** v6.24: plain or formatted invitation message. */
export async function setMessageFormat(cardId: string, format: "plain" | "basic"): Promise<ActionResult> {
  if (!isUuid(cardId) || (format !== "plain" && format !== "basic")) return fail("That card could not be found.");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("cards").update({ message_format: format }).eq("id", cardId).select("id");
  if (error) return fail(isSchemaOutdated(error) ? NEEDS_021 : "We couldn't save that. Please try again.");
  if (!data?.length) return fail("That card could not be found.");
  revalidatePath("/cards/" + cardId);
  return ok("Saved");
}
