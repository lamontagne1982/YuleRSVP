import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isSchemaOutdated } from "@/lib/db-error";
import { looksLikeHandle } from "@/lib/host-name";
import { SHARED_KINDS, type SharedItem } from "@/lib/shared-items";

export const SHARED_BUCKET = "shared-items";
export const NOT_READY = "Sharing is almost ready: the site's database needs its latest update (see UPDATE-6.5.md).";

/** Guest invitation tokens are URL-safe random strings. */
export function isGuestToken(v: unknown): v is string {
  return typeof v === "string" && /^[A-Za-z0-9_-]{8,200}$/.test(v);
}

/** Who's asking: a guest (their invitation token) or the signed-in host of `cardId`. */
export type SharedActor = { token: string; cardId: null } | { token: null; cardId: string };

function tidy(raw: unknown): SharedItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r): r is SharedItem => !!r && typeof r === "object" && SHARED_KINDS.includes((r as SharedItem).kind))
    .map((r) => ({
      ...r,
      // Never show an email or handle as a person's name.
      shared_by: r.shared_by && !r.shared_by.includes("@") && !(r.by_host && looksLikeHandle(r.shared_by)) ? r.shared_by : r.by_host ? "The host" : "A guest",
    }));
}

export async function listSharedItems(
  supabase: SupabaseClient,
  actor: SharedActor,
): Promise<{ ok: true; items: SharedItem[] } | { ok: false; error: string; status: number }> {
  const { data, error } = actor.token
    ? await supabase.rpc("shared_items_for_guest", { p_token: actor.token })
    : await supabase.rpc("shared_items_for_host", { p_card_id: actor.cardId });
  if (error) {
    if (isSchemaOutdated(error)) return { ok: false, error: NOT_READY, status: 503 };
    return { ok: false, error: error.code === "P0001" && error.message ? error.message : "Couldn't load shared items.", status: 400 };
  }
  return { ok: true, items: tidy(data) };
}
