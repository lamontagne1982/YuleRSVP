/** User-facing text for a Supabase/PostgREST error. Only our own RAISE EXCEPTION messages (P0001) are shown. */
export function friendlyDbError(
  error: { code?: string; message?: string } | null | undefined,
  fallback = "Something went wrong. Please try again.",
): string {
  if (error?.code === "P0001" && error.message) return error.message;
  if (isSchemaOutdated(error)) {
    return "This needs the site's latest database update. The steps are in the update notes (UPDATE-6.md and later).";
  }
  return fallback;
}

/**
 * True when a query failed because the database is behind the app (a migration
 * hasn't been run yet): unknown column, function, or table.
 */
export function isSchemaOutdated(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return ["42703", "42883", "42P01", "PGRST202", "PGRST204", "PGRST200"].includes(error.code ?? "") ||
    /does not exist|could not find the function|schema cache/i.test(error.message ?? "");
}
