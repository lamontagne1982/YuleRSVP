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

/** A card's invite types, default first-sorted by position. Empty on an older database. */
export async function loadInviteTypes(supabase: ServerClient, cardId: string): Promise<InviteType[]> {
  const { data, error } = await supabase
    .from("invite_types")
    .select("id, card_id, name, position, is_default, can_attend_in_person, can_join_virtually, sees_address, gift_grab_bag, gift_secret_santa, guest_note")
    .eq("card_id", cardId)
    .order("position");
  if (error) return [];
  return (data ?? []) as InviteType[];
}
