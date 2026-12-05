/** User-facing text for a Supabase/PostgREST error. Only our own RAISE EXCEPTION messages (P0001) are shown. */
export function friendlyDbError(
  error: { code?: string; message?: string } | null | undefined,
  fallback = "Something went wrong. Please try again.",
): string {
  if (error?.code === "P0001" && error.message) return error.message;
  return fallback;
}
