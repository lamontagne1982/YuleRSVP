"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { readCardForm, validateCard } from "@/lib/card-input";
import { friendlyDbError } from "@/lib/db-error";
import type { CardFormState } from "@/lib/form-state";
import { inviteContacts } from "@/lib/invitations";
import { saveInviteTypes } from "@/lib/invite-types-server";

export async function createCard(_prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const { supabase, userId } = await requireUser();

  const values = readCardForm(formData);
  const checked = validateCard(values);
  if ("error" in checked) return { error: checked.error, values };

  const { data: card, error } = await supabase
    .from("cards")
    .insert({ owner_id: userId, ...checked.row })
    .select("id")
    .single();

  if (error || !card) {
    console.error("createCard", error);
    return { error: friendlyDbError(error, "Could not create the card. Please try again."), values };
  }

  // The card exists now, so never return an error after this point (a retry would
  // create a duplicate). If inviting fails, land on the card and say so.
  let notice = "?notice=created";
  let guestTypeId: string | null = null;
  if (values.invite_types.length > 0) {
    const saved = await saveInviteTypes(supabase, card.id, values.invite_types);
    if (saved.error) {
      console.error("createCard save_invite_types", saved.error);
      notice = "?notice=types_failed";
    } else {
      guestTypeId = saved.types[Number(values.new_guest_type) || 0]?.id ?? null;
    }
  }
  if (values.contact_ids.length > 0) {
    const result = await inviteContacts(supabase, card.id, values.contact_ids, guestTypeId);
    if (result.error) notice = "?notice=invites_failed";
  }

  revalidatePath("/cards");
  revalidatePath("/dashboard");
  redirect(`/cards/${card.id}${notice}`);
}
