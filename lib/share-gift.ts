import { giftV2Enabled, shortDay } from "@/lib/gift-v2";
import { formatBudget } from "@/lib/gift";
import { SHARE_CODE_RE } from "@/lib/share-link";
import { createJobClient } from "@/lib/supabase/job";

export type ShareGift = { join_by: string; budget: number | string | null; currency: string | null };

/**
 * v6.6: the open gift exchange on a shared link (join-by date and spending
 * limit only). Null when GIFT_V2 is off, joining has closed, or migration 009
 * hasn't run. Public and anonymous, like the rest of the link preview.
 */
export async function loadShareGift(code: string): Promise<ShareGift | null> {
  if (!giftV2Enabled() || !SHARE_CODE_RE.test(code)) return null;
  try {
    const { data, error } = await createJobClient().rpc("get_share_gift", { p_code: code });
    if (error || !data) return null;
    return data as ShareGift;
  } catch {
    return null;
  }
}

/** "Secret Santa · join by Fri, Dec 11" for the preview ribbon. */
export function shareGiftRibbon(gift: ShareGift, word: string): string {
  return `${word} · join by ${shortDay(gift.join_by)}`;
}

/** Sentence for the link description. */
export function shareGiftSentence(gift: ShareGift, word: string): string {
  const budget = formatBudget(gift.budget as number | null, gift.currency ?? "USD");
  return `Join the ${word === "Secret Santa" ? "Secret Santa" : "gift exchange"} by ${shortDay(gift.join_by)}${budget ? ` (spending limit ${budget})` : ""}.`;
}
