import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveHostName, type HostName } from "@/lib/host-name";

type Row = { display_name: string | null; username?: string | null; first_name?: string | null; last_name?: string | null };

/** The signed-in host's name as guests see it (select * so it works before and after migration 008). */
export async function loadHostName(
  supabase: SupabaseClient,
  user: { userId: string; email?: string | null; signupName?: string | null },
): Promise<HostName> {
  const { data } = await supabase.from("profiles").select("*").eq("id", user.userId).maybeSingle<Row>();
  return resolveHostName({
    firstName: data?.first_name,
    lastName: data?.last_name,
    displayName: data?.display_name,
    username: data?.username,
    signupName: user.signupName,
    email: user.email,
  });
}
