"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { cleanPrice, isPickCategory } from "@/lib/amazon";
import { resolveAmazonLink } from "@/lib/amazon-server";
import { friendlyDbError } from "@/lib/db-error";
import type { ActionResult } from "@/lib/form-state";
import { isUuid } from "@/lib/validation";

/* v6.8: the host's Amazon gift ideas on a card (migration 011). */

const fail = (error: string): ActionResult => ({ ok: false, message: null, error });

export async function addGiftPick(
  cardId: string,
  input: { link: string; title: string; price: string; category: string },
): Promise<ActionResult & { titleHint?: string | null }> {
  if (!isUuid(cardId)) return fail("That card could not be found.");
  const link = typeof input?.link === "string" ? input.link.trim() : "";
  if (!link) return fail("Paste a link to the product on Amazon first.");
  const { supabase } = await requireUser();
  const found = await resolveAmazonLink(link);
  if ("error" in found) return fail(found.error);
  const title = typeof input.title === "string" ? input.title.trim().slice(0, 200) : "";
  if (!title) {
    // Ask for a name, suggesting one from the link's own words when it has them.
    return { ok: false, message: null, error: "Add a short name for this gift, like “Cozy throw blanket”.", titleHint: found.titleHint };
  }
  const { error } = await supabase.rpc("card_gift_pick_add", {
    p_card_id: cardId,
    p_asin: found.asin,
    p_title: title,
    p_price: cleanPrice(input.price),
    p_category: isPickCategory(input.category) ? input.category : null,
  });
  if (error) {
    console.error("addGiftPick", error.message);
    return fail(friendlyDbError(error, "Couldn't add that gift idea. Please try again."));
  }
  revalidatePath("/cards/" + cardId);
  return { ok: true, message: "Gift idea added. Guests see it on their invitation.", error: null };
}

/** Suggest a name from an Amazon link's own words (nothing is read from Amazon's pages). */
export async function readGiftLink(link: string): Promise<{ titleHint: string | null; error: string | null }> {
  await requireUser();
  if (typeof link !== "string" || !link.trim()) return { titleHint: null, error: null };
  const found = await resolveAmazonLink(link);
  if ("error" in found) return { titleHint: null, error: found.error };
  return { titleHint: found.titleHint, error: null };
}

export async function removeGiftPick(cardId: string, pickId: string): Promise<ActionResult> {
  if (!isUuid(cardId) || !isUuid(pickId)) return fail("That gift idea could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("card_gift_pick_remove", { p_card_id: cardId, p_pick_id: pickId });
  if (error) {
    console.error("removeGiftPick", error.message);
    return fail(friendlyDbError(error, "Couldn't remove that gift idea. Please try again."));
  }
  revalidatePath("/cards/" + cardId);
  return { ok: true, message: "Gift idea removed.", error: null };
}
