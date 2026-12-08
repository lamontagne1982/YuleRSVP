import type { SupabaseClient } from "@supabase/supabase-js";
import { friendlyDbError, isSchemaOutdated } from "@/lib/db-error";
import type { ActionResult } from "@/lib/form-state";

const NEEDS_007 = "Run migrations/007_v6.4.sql in Supabase to turn on invite links.";

export function shareDbFail(error: { message?: string; code?: string } | null, fallback: string): ActionResult {
  if (isSchemaOutdated(error)) return { ok: false, message: null, error: NEEDS_007 };
  return { ok: false, message: null, error: friendlyDbError(error, fallback) };
}

export async function resolveShareRequest(supabase: SupabaseClient, requestId: string, approve: boolean) {
  return supabase.rpc("share_resolve_request", { p_request_id: requestId, p_approve: approve });
}
