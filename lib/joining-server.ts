import type { ServerClient } from "@/lib/auth";
import type { CardFormValues } from "@/lib/form-state";
import { loadInviteTypes } from "@/lib/invite-types-server";
import { JOIN_KEYS, typeIdFor } from "@/lib/joining";
import type { JoinKey } from "@/lib/types";

/** True once migration 009 has run (invite_types has the joining choice). */
export async function joiningReady(supabase: ServerClient): Promise<boolean> {
  const { error } = await supabase.from("invite_types").select("system_key").limit(1);
  return !error;
}

/**
 * Save the two joining notes. On an online-only card every guest sees the
 * online note (they may be on Either, the default).
 */
export async function saveJoiningNotes(
  supabase: ServerClient,
  cardId: string,
  v: Pick<CardFormValues, "join_in_person_note" | "join_online_note" | "in_person">,
): Promise<{ code?: string; message?: string } | null> {
  const online = v.join_online_note ?? "";
  const inPersonNote = v.in_person ? (v.join_in_person_note ?? "") : online;
  const { error } = await supabase.rpc("save_joining_notes", {
    p_card_id: cardId,
    p_in_person: inPersonNote,
    p_online: online,
  });
  return error;
}

/** The joining type id for guests added on the create form. */
export async function joiningTypeId(supabase: ServerClient, cardId: string, key: string | undefined): Promise<string | null> {
  if (!JOIN_KEYS.includes(key as JoinKey)) return null;
  const types = await loadInviteTypes(supabase, cardId);
  return typeIdFor(types, key as JoinKey);
}
