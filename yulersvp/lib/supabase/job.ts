import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * A cookie-less client for scheduled jobs. It uses the publishable key (anon role),
 * so it can only call the narrow RPCs granted to anon. The cron RPCs additionally
 * require CRON_SECRET, checked against a hash in private.app_secrets.
 */
export function createJobClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
