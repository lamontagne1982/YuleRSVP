import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { InviteExtras } from "@/lib/moments";

/** v6.9 extras for an invitation (moments, grab bag status, dial-in code). Null before migration 012. */
export async function loadInviteExtras(supabase: SupabaseClient, token: string): Promise<InviteExtras | null> {
  const { data, error } = await supabase.rpc("get_invite_extras", { p_token: token });
  if (error || !data) return null;
  const x = data as Partial<InviteExtras>;
  return {
    moments: Array.isArray(x.moments) ? x.moments : [],
    my_moments: Array.isArray(x.my_moments) ? x.my_moments : [],
    grab_player: Boolean(x.grab_player),
    grab_ready: Boolean(x.grab_ready),
    santa_ready: Boolean(x.santa_ready),
    dialin_code: typeof x.dialin_code === "string" ? x.dialin_code : null,
    timezone: typeof x.timezone === "string" ? x.timezone : null,
    party_time: typeof x.party_time === "string" ? x.party_time : null,
    welcome_on: x.welcome_on === true,
    welcome_text: typeof x.welcome_text === "string" ? x.welcome_text : null,
  };
}

/** A guest who isn't joining online for the whole party can still drop in for the moments they picked. */
export async function isDropInGuest(supabase: SupabaseClient, token: string): Promise<boolean> {
  return ((await loadInviteExtras(supabase, token))?.my_moments.length ?? 0) > 0;
}
