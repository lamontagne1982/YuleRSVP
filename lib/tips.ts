import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** v6.7 tip cards: ids a host can dismiss. Stored on profiles.tips_seen (migration 010). */
export const TIP_IDS = ["gift", "virtual", "guests", "contacts"] as const;
export type TipId = (typeof TIP_IDS)[number];

/**
 * Which tips this host already dismissed. Before migration 010 there is no column:
 * then no tips are shown at all (returns every id), so nothing changes.
 */
export async function loadTipsSeen(supabase: SupabaseClient, userId: string): Promise<Set<string>> {
  const { data, error } = await supabase.from("profiles").select("tips_seen").eq("id", userId).maybeSingle();
  if (error || !data) return new Set(TIP_IDS);
  const seen = (data as { tips_seen?: string[] | null }).tips_seen;
  return new Set(Array.isArray(seen) ? seen : TIP_IDS);
}
