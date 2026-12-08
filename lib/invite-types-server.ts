import type { ServerClient } from "@/lib/auth";
import type { InviteTypeDraft } from "@/lib/form-state";
import type { InviteType } from "@/lib/types";

/** Save a card's invite types (owner-checked SECURITY DEFINER RPC). Returns the saved rows in order. */
export async function saveInviteTypes(
  supabase: ServerClient,
  cardId: string,
  types: InviteTypeDraft[],
): Promise<{ types: InviteType[]; error: { code?: string; message?: string } | null }> {
  const payload = types.map((t) => ({
    id: t.id ?? null,
    name: t.name,
    can_attend_in_person: t.can_attend_in_person,
    can_join_virtually: t.can_join_virtually,
    sees_address: t.sees_address,
    gift_grab_bag: t.gift_grab_bag,
    gift_secret_santa: t.gift_secret_santa,
    guest_note: t.guest_note || null,
    is_default: t.is_default,
  }));
  const { data, error } = await supabase.rpc("save_invite_types", { p_card_id: cardId, p_types: payload });
  return { types: (data ?? []) as InviteType[], error };
}

const TYPE_COLUMNS =
  "id, card_id, name, position, is_default, can_attend_in_person, can_join_virtually, sees_address, gift_grab_bag, gift_secret_santa, guest_note";

/**
 * A card's invite types in position order. Groups retired by a switch to the
 * v6.6 joining choice are left out. Works before migration 009 (no
 * system_key column) and returns [] on an older database.
 */
export async function loadInviteTypes(supabase: ServerClient, cardId: string): Promise<InviteType[]> {
  const withKeys = await supabase
    .from("invite_types")
    .select(`${TYPE_COLUMNS}, system_key, retired_at`)
    .eq("card_id", cardId)
    .order("position");
  if (!withKeys.error) {
    return ((withKeys.data ?? []) as InviteType[]).filter((t) => !t.retired_at);
  }
  const { data, error } = await supabase.from("invite_types").select(TYPE_COLUMNS).eq("card_id", cardId).order("position");
  if (error) return [];
  // No system_key key at all here: callers use that to tell migration 009 hasn't run.
  return (data ?? []) as InviteType[];
}

/** When the card was switched to the joining choice, if it can still be undone (30 days). */
export async function loadJoiningUndo(supabase: ServerClient, cardId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("joining_conversions")
    .select("converted_at")
    .eq("card_id", cardId)
    .maybeSingle<{ converted_at: string }>();
  if (error || !data) return null;
  return Date.now() - new Date(data.converted_at).getTime() < 30 * 86_400_000 ? data.converted_at : null;
}
