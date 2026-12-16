"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import type { ActionResult } from "@/lib/form-state";
import { isSchemaOutdated } from "@/lib/db-error";
import { isUuid } from "@/lib/validation";
import { sendCohostInvite } from "@/lib/cohost-invite";

const fail = (error: string): ActionResult => ({ ok: false, message: null, error });
const ok = (message: string): ActionResult => ({ ok: true, message, error: null });
const NEEDS_018 = "This needs the site's latest database update (migrations/018_v6.21.sql).";

/** v6.21: the host marks a guest as bringing a grab bag gift, or in the Secret Santa (null: leave as is). */
export async function hostSetGiftMarks(cardId: string, invitationId: string, secretSanta: boolean | null, grabBag: boolean | null): Promise<ActionResult> {
  if (!isUuid(cardId) || !isUuid(invitationId)) return fail("That guest could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("host_set_gift_marks", { p_invitation_id: invitationId, p_secret_santa: secretSanta, p_grab_bag: grabBag });
  if (error) return fail(error.message.includes("locked") ? "Names are locked, so the list of who's in the draw can't change now." : isSchemaOutdated(error) ? NEEDS_018 : "We couldn't save that. Please try again.");
  revalidatePath("/cards/" + cardId);
  return ok("Saved");
}

export async function setPartyKind(cardId: string, kind: "gathering" | "online"): Promise<ActionResult> {
  if (!isUuid(cardId) || (kind !== "gathering" && kind !== "online")) return fail("That card could not be found.");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("cards").update({ party_kind: kind }).eq("id", cardId).select("id");
  if (error) return fail(isSchemaOutdated(error) ? NEEDS_018 : "We couldn't change the kind of party. Please try again.");
  if (!data?.length) return fail("That card could not be found.");
  revalidatePath("/cards/" + cardId);
  return ok(kind === "online" ? "This is now an Online Party" : "This is now a Gathering");
}

export async function setAnimatedBackground(cardId: string, on: boolean): Promise<ActionResult> {
  if (!isUuid(cardId)) return fail("That card could not be found.");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("cards").update({ animated_background: on ? "auto" : "none" }).eq("id", cardId).select("id");
  if (error) return fail(isSchemaOutdated(error) ? NEEDS_018 : "We couldn't save that. Please try again.");
  if (!data?.length) return fail("That card could not be found.");
  revalidatePath("/cards/" + cardId);
  revalidatePath("/cards/" + cardId + "/edit");
  return ok(on ? "Animated background on" : "Animated background off");
}

export async function setBringList(cardId: string, on: boolean): Promise<ActionResult> {
  if (!isUuid(cardId)) return fail("That card could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("bring_list_set", { p_card_id: cardId, p_on: on });
  if (error) return fail(isSchemaOutdated(error) ? NEEDS_018 : "We couldn't save that. Please try again.");
  revalidatePath("/cards/" + cardId);
  return ok(on ? "Guests can now say what they're bringing" : "Who's bringing what is off");
}

export async function hostBringChange(cardId: string, itemId: string | null, label: string, invitationId: string | null): Promise<ActionResult> {
  if (!isUuid(cardId) || (itemId !== null && !isUuid(itemId)) || (invitationId !== null && !isUuid(invitationId))) return fail("That item could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("bring_item_host_change", { p_card_id: cardId, p_item_id: itemId, p_label: label.slice(0, 80), p_invitation_id: invitationId });
  if (error) return fail(isSchemaOutdated(error) ? NEEDS_018 : "We couldn't save that. Please try again.");
  revalidatePath("/cards/" + cardId);
  return ok("Saved");
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function inviteCohost(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = String(formData.get("card_id") ?? "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!isUuid(cardId)) return fail("That card could not be found.");
  if (!EMAIL.test(email) || email.length > 254) return fail("Type the co-host's email address.");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("cohost_invite", { p_card_id: cardId, p_email: email });
  if (error) return fail(isSchemaOutdated(error) ? NEEDS_018 : "We couldn't add that co-host. Please try again.");
  const r = data as { ok?: boolean; error?: string; added?: boolean } | null;
  if (!r?.ok) return fail(r?.error ?? "We couldn't add that co-host.");
  revalidatePath("/cards/" + cardId);
  if (!r.added) return ok("That co-host is already added.");
  // v6.24: email them right away. Without migration 021 the add still works and we say they weren't emailed.
  const { data: row } = await supabase.from("card_cohosts").select("id").eq("card_id", cardId).eq("email", email).maybeSingle();
  const sent = row?.id ? await sendCohostInvite(supabase, cardId, row.id as string) : { sent: false as const, error: "" };
  return sent.sent
    ? ok("Co-host added. We emailed " + email + " a link to help host.")
    : fail("Co-host added, but we couldn't email " + email + ". " + (sent.error || "Use Send the invitation again below."));
}

/** v6.24: the creator sends the co-host invitation email again. */
export async function resendCohostInvite(cardId: string, cohostId: string): Promise<ActionResult> {
  if (!isUuid(cardId) || !isUuid(cohostId)) return fail("That co-host could not be found.");
  const { supabase } = await requireUser();
  const r = await sendCohostInvite(supabase, cardId, cohostId);
  revalidatePath("/cards/" + cardId);
  return r.sent ? ok("Sent. We emailed them the invitation again.") : fail(r.error);
}

export async function removeCohost(cardId: string, cohostId: string): Promise<ActionResult> {
  if (!isUuid(cardId) || !isUuid(cohostId)) return fail("That co-host could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("cohost_remove", { p_card_id: cardId, p_cohost_id: cohostId });
  if (error) return fail(error.message.includes("Only the person") ? "Only the person who created this party can remove a co-host." : "We couldn't remove that co-host.");
  revalidatePath("/cards/" + cardId);
  return ok("Co-host removed");
}
