"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import type { ActionResult } from "@/lib/form-state";
import { resolveShareRequest, shareDbFail } from "@/lib/share-actions-core";
import { formString, isUuid } from "@/lib/validation";

/** v6.4 host actions for the card's shared invite link and "add me" requests. */

function refresh(cardId: string | null) {
  if (cardId) revalidatePath(`/cards/${cardId}`);
  revalidatePath("/dashboard");
}

export async function rotateShareLink(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const cardId = formString(formData, "card_id");
  if (!isUuid(cardId)) return { ok: false, message: null, error: "That card could not be found." };
  const { error } = await supabase.rpc("share_rotate_code", { p_card_id: cardId });
  if (error) return shareDbFail(error, "Could not make a new link. Please try again.");
  refresh(cardId);
  return { ok: true, message: "New invite link ready. The old link no longer works.", error: null };
}

export async function setShareLinkEnabled(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const cardId = formString(formData, "card_id");
  const enabled = formString(formData, "enabled") === "1";
  if (!isUuid(cardId)) return { ok: false, message: null, error: "That card could not be found." };
  const { error } = await supabase.rpc("share_set_enabled", { p_card_id: cardId, p_enabled: enabled });
  if (error) return shareDbFail(error, "Could not update the link. Please try again.");
  refresh(cardId);
  return { ok: true, message: enabled ? "Invite link turned on." : "Invite link turned off.", error: null };
}

async function resolve(formData: FormData, approve: boolean): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const id = formString(formData, "request_id");
  const cardId = formString(formData, "card_id");
  if (!isUuid(id)) return { ok: false, message: null, error: "That request could not be found." };
  const { data, error } = await resolveShareRequest(supabase, id, approve);
  if (error) return shareDbFail(error, approve ? "Could not add this guest. Please try again." : "Could not dismiss. Please try again.");
  refresh(isUuid(cardId) ? cardId : null);
  const status = (data as { status?: string } | null)?.status;
  if (approve) {
    return status === "approved"
      ? { ok: true, message: "Added to your guest list. They can open the invite link now.", error: null }
      : { ok: true, message: "That request was already handled.", error: null };
  }
  return { ok: true, message: status === "dismissed" ? "Request dismissed." : "That request was already handled.", error: null };
}

export async function approveShareRequest(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return resolve(formData, true);
}

export async function dismissShareRequest(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  return resolve(formData, false);
}
