"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import type { AddGuestsState } from "@/lib/form-state";
import { inviteContacts } from "@/lib/invitations";
import { formString, isUuid } from "@/lib/validation";

export async function addInvitations(
  _prev: AddGuestsState,
  formData: FormData,
): Promise<AddGuestsState> {
  const { supabase } = await requireUser();

  const cardId = formString(formData, "card_id");
  if (!isUuid(cardId)) {
    return { error: "That card could not be found.", message: null };
  }

  const contactIds = formData.getAll("contact_ids").filter(isUuid);
  if (contactIds.length === 0) {
    return { error: "Select at least one contact to invite.", message: null };
  }

  // RLS and the invitations_prepare trigger reject contacts or cards that aren't yours.
  const result = await inviteContacts(supabase, cardId, contactIds);
  if (result.error) {
    return { error: result.error, message: null };
  }

  revalidatePath(`/cards/${cardId}`);
  revalidatePath("/cards");
  revalidatePath("/dashboard");

  return {
    error: null,
    message:
      result.added === 0
        ? "Those contacts were already invited."
        : `Added ${result.added} ${result.added === 1 ? "guest" : "guests"}.`,
  };
}

export async function removeInvitation(formData: FormData): Promise<void> {
  const { supabase } = await requireUser();

  const cardId = formString(formData, "card_id");
  const invitationId = formString(formData, "invitation_id");
  if (!isUuid(cardId) || !isUuid(invitationId)) {
    redirect("/cards");
  }

  // The response row is removed by ON DELETE CASCADE. The guest's link stops working.
  const { error } = await supabase
    .from("invitations")
    .delete()
    .eq("id", invitationId)
    .eq("card_id", cardId);

  if (error) {
    console.error("removeInvitation", error);
    redirect(`/cards/${cardId}?notice=remove_failed`);
  }

  revalidatePath(`/cards/${cardId}`);
  revalidatePath("/cards");
  revalidatePath("/dashboard");
  redirect(`/cards/${cardId}?notice=removed`);
}

export async function deleteCard(formData: FormData): Promise<void> {
  const { supabase } = await requireUser();

  const cardId = formString(formData, "card_id");
  if (!isUuid(cardId)) {
    redirect("/cards");
  }

  // Invitations and responses are removed by ON DELETE CASCADE.
  const { error } = await supabase.from("cards").delete().eq("id", cardId);

  if (error) {
    console.error("deleteCard", error);
    redirect(`/cards/${cardId}?notice=delete_failed`);
  }

  revalidatePath("/cards");
  revalidatePath("/dashboard");
  redirect("/cards?notice=deleted");
}
