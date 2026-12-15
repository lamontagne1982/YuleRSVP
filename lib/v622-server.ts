import type { ServerClient } from "@/lib/auth";
import type { CardFormValues } from "@/lib/form-state";
import { categoryOf } from "@/lib/occasions";

/**
 * v6.22: the card form's new choices, saved separately after the card itself so a database before migration 019
 * still creates and saves cards (the error is logged and the card is kept).
 * - Gifts for the guest of honor (cards.honoree_gifts, 019): honoree kinds and Birthday only.
 * - Who's bringing what (cards.bring_list_enabled, 018): on a new card of a kind with no gifts by default.
 */
export async function saveV622Choices(supabase: ServerClient, cardId: string, v: CardFormValues, created: boolean): Promise<void> {
  if (v.v622 !== "1") return;
  const cat = categoryOf(v.category);
  if (cat.giftSetup === "honoree" || cat.id === "birthday") {
    const { error } = await supabase.from("cards").update({ honoree_gifts: v.honoree_gifts === true }).eq("id", cardId);
    if (error) console.error("saveV622Choices honoree_gifts", error.message);
  }
  if (created && cat.giftSetup === "potluck" && v.bring_list === true) {
    const { error } = await supabase.from("cards").update({ bring_list_enabled: true }).eq("id", cardId);
    if (error) console.error("saveV622Choices bring_list_enabled", error.message);
  }
}
