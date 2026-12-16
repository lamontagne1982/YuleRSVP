"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { readCardForm, validateCard, validateGiftV2 } from "@/lib/card-input";
import { giftName, giftV2Enabled } from "@/lib/gift-v2";
import { saveJoiningNotes } from "@/lib/joining-server";
import { friendlyDbError } from "@/lib/db-error";
import type { ActionResult, AddGuestsState, CardFormState } from "@/lib/form-state";
import { inviteWithGroupDefaults } from "@/lib/invitations";
import { saveInviteTypes } from "@/lib/invite-types-server";
import { sendAllUnsent, sendOneInvitation } from "@/lib/email/send-invitations";
import { HOST_SMS_KINDS, hostSendSms, type HostSmsKind } from "@/lib/messaging/host-sms";
import { loadHostName } from "@/lib/host-profile";
import { NAME_FIRST } from "@/lib/email/send-invitations";
import { formString, isUuid } from "@/lib/validation";
import { MOMENT_KEY_RE } from "@/lib/moments";
import { moveVerdict, moveWarning } from "@/lib/gift-caps";
import { cleanWelcomeText } from "@/lib/welcome";
import { saveV622Choices } from "@/lib/v622-server";

/** v6.16: a move can ask first (needsConfirm holds the question) when it would clear a Secret Santa draw. */
export type MoveResult = ActionResult & { needsConfirm?: string | null };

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
  const typeId = formString(formData, "invite_type_id");

  // RLS and the invitations_prepare / invitations_type_guard triggers reject contacts,
  // cards or invite types that aren't yours.
  // v6.7: a contact group's default way to join (In person / Online / Either) for its members.
  const result = await inviteWithGroupDefaults(supabase, cardId, contactIds, isUuid(typeId) ? typeId : null, formData.get("group_joining"));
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

export async function updateCard(_prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const { supabase } = await requireUser();

  const cardId = formString(formData, "card_id");
  const values = readCardForm(formData);
  if (!isUuid(cardId)) return { error: "That card could not be found.", values };

  const checked = validateCard(values);
  if ("error" in checked) return { error: checked.error, values };
  let giftCols = {};
  if (values.gift_v2 === "1" && giftV2Enabled()) {
    const current = await supabase.from("cards").select("ss_drawn_at, ss_join_by").eq("id", cardId).maybeSingle<{ ss_drawn_at: string | null; ss_join_by: string | null }>();
    const drawn = Boolean(current.data?.ss_drawn_at);
    const before = current.data?.ss_join_by ?? null;
    const gift = validateGiftV2(values, drawn || before === (values.ss_join_by || null), !before);
    if ("error" in gift) return { error: gift.error, values };
    // Once names are drawn the join-by date stays as it was.
    giftCols = drawn ? { ...gift.cols, ss_join_by: current.data?.ss_join_by ?? gift.cols.ss_join_by } : gift.cols;
  }

  // RLS limits this to the owner's own card; the cards_guard trigger protects the draw state.
  const { data, error } = await supabase.from("cards").update({ ...checked.row, ...giftCols }).eq("id", cardId).select("id");
  if (error || !data?.length) {
    console.error("updateCard", error);
    return { error: friendlyDbError(error, "Could not save the card. Please try again."), values };
  }
  if (values.joining === "1") {
    const noteError = await saveJoiningNotes(supabase, cardId, values);
    if (noteError) {
      console.error("updateCard save_joining_notes", noteError);
      return { error: friendlyDbError(noteError, "The card was saved, but the notes for guests couldn't be. Please try again."), values };
    }
  } else if (values.invite_types.length > 0) {
    const saved = await saveInviteTypes(supabase, cardId, values.invite_types);
    if (saved.error) {
      console.error("updateCard save_invite_types", saved.error);
      return { error: friendlyDbError(saved.error, "The card was saved, but the invite types couldn't be. Please try again."), values };
    }
  }

  if (values.morning_v67 === "1") {
    const { error: morningError } = await supabase.from("cards").update({ party_morning_email: values.party_morning_email === true }).eq("id", cardId);
    if (morningError) console.error("updateCard party_morning_email", morningError.message);
  }

  // v6.16 (016): when the room opens: N minutes before the start or before one of the moments.
  if (values.opens_v616 === "1") {
    const anchor = values.virtual_opens_anchor && MOMENT_KEY_RE.test(values.virtual_opens_anchor) ? values.virtual_opens_anchor : null;
    const { error: opensError } = await supabase
      .from("cards")
      .update({ virtual_opens_lead: Number(values.virtual_opens_minutes), virtual_opens_anchor: anchor })
      .eq("id", cardId);
    if (opensError) console.error("updateCard virtual_opens_anchor", opensError.message);
  }

  // v6.24 (021): the note's formatting. Saved separately so an older database still saves the card.
  {
    const { error: formatError } = await supabase.from("cards").update({ message_format: values.message_format === "basic" ? "basic" : "plain" }).eq("id", cardId);
    if (formatError) console.error("updateCard message_format", formatError.message);
  }

  // v6.16 (016): the optional welcome line. Saved separately so an older database still saves the card.
  if (values.welcome_v616 === "1") {
    const { error: welcomeError } = await supabase
      .from("cards")
      .update({ welcome_on: values.welcome_on === true, welcome_text: cleanWelcomeText(values.welcome_text) })
      .eq("id", cardId);
    if (welcomeError) console.error("updateCard welcome", welcomeError.message);
  }

  // v6.22 (019): gifts for the guest of honor.
  await saveV622Choices(supabase, cardId, values, false);

  revalidatePath(`/cards/${cardId}`);
  revalidatePath(`/cards/${cardId}/live`);
  revalidatePath("/cards");
  revalidatePath("/dashboard");
  redirect(`/cards/${cardId}?notice=saved`);
}

/* ----------------------------------------------------------------------------
 * Secret Santa and live room (small actions, results shown as toasts)
 * ------------------------------------------------------------------------- */

const ok = (message: string): ActionResult => ({ ok: true, message, error: null });
const fail = (error: string): ActionResult => ({ ok: false, message: null, error });

function cardIdFrom(formData: FormData): string | null {
  const cardId = formString(formData, "card_id");
  return isUuid(cardId) ? cardId : null;
}

export async function drawNames(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const cardId = cardIdFrom(formData);
  if (!cardId) return fail("That card could not be found.");

  const { data, error } = await supabase.rpc("draw_secret_santa", { p_card_id: cardId });
  if (error) {
    console.error("drawNames", error);
    return fail(friendlyDbError(error, "Could not draw names. Please try again."));
  }
  revalidatePath(`/cards/${cardId}`);
  return ok(`Names drawn for ${data} ${data === 1 ? "person" : "people"}. Lock them in when you're happy.`);
}

export async function lockDraw(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const cardId = cardIdFrom(formData);
  if (!cardId) return fail("That card could not be found.");

  const { error } = await supabase.rpc("lock_secret_santa", { p_card_id: cardId });
  if (error) {
    console.error("lockDraw", error);
    return fail(friendlyDbError(error, "Could not lock the draw. Please try again."));
  }
  revalidatePath(`/cards/${cardId}`);
  return ok("Names locked. Guests can now reveal who they're shopping for.");
}

export async function resetDraw(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const cardId = cardIdFrom(formData);
  if (!cardId) return fail("That card could not be found.");

  const { error } = await supabase.rpc("reset_secret_santa", { p_card_id: cardId });
  if (error) {
    console.error("resetDraw", error);
    return fail(friendlyDbError(error, "Could not reset the draw. Please try again."));
  }
  revalidatePath(`/cards/${cardId}`);
  return ok("Draw cleared. Opt-ins and wishlists are kept.");
}

async function setCardFlag(
  formData: FormData,
  column: "ss_host_can_view" | "live_room_locked",
  label: string,
): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const cardId = cardIdFrom(formData);
  if (!cardId) return fail("That card could not be found.");
  const value = formString(formData, "value") === "true";

  const { data, error } = await supabase
    .from("cards")
    .update({ [column]: value })
    .eq("id", cardId)
    .select("id");
  if (error || !data?.length) {
    console.error(label, error);
    return fail(friendlyDbError(error, "Could not save that. Please try again."));
  }
  revalidatePath(`/cards/${cardId}`);
  revalidatePath(`/cards/${cardId}/live`);
  return ok("");
}

export async function setHostCanView(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const result = await setCardFlag(formData, "ss_host_can_view", "setHostCanView");
  if (!result.ok) return result;
  return ok(formString(formData, "value") === "true" ? "Pairings are now visible to you." : "Pairings hidden.");
}

export async function setLiveRoomLocked(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const result = await setCardFlag(formData, "live_room_locked", "setLiveRoomLocked");
  if (!result.ok) return result;
  return ok(
    formString(formData, "value") === "true"
      ? "Room locked. Nobody new can join."
      : "Room unlocked. Guests can join again.",
  );
}

/**
 * Email one guest their invitation through Resend.
 * `sendKey` is made fresh by the button for each click and becomes part of the
 * Resend idempotency key, so a double-click or retry never sends twice.
 */
export async function sendInvitationEmail(cardId: string, invitationId: string, sendKey: string): Promise<ActionResult> {
  if (!isUuid(cardId) || !isUuid(invitationId)) return { ok: false, message: null, error: "That guest could not be found." };
  const { supabase, userId, email, signupName } = await requireUser();
  const outcome = await sendOneInvitation({ supabase, userId, email, signupName }, cardId, invitationId, sendKey);
  revalidatePath(`/cards/${cardId}`);
  return outcome.ok ? { ok: true, message: outcome.message, error: null } : { ok: false, message: null, error: outcome.error };
}

/** Email every guest who has an address and hasn't been emailed yet (Resend batch). */
export async function sendInvitationEmailsToUnsent(cardId: string, sendKey: string): Promise<ActionResult> {
  if (!isUuid(cardId)) return { ok: false, message: null, error: "That card could not be found." };
  const { supabase, userId, email, signupName } = await requireUser();
  const outcome = await sendAllUnsent({ supabase, userId, email, signupName }, cardId, sendKey);
  revalidatePath(`/cards/${cardId}`);
  return outcome.ok ? { ok: true, message: outcome.message, error: null } : { ok: false, message: null, error: outcome.error };
}

/** Move one guest to another invite type (RLS + invitations_type_guard check ownership and the card). */
type ServerClient = Awaited<ReturnType<typeof requireUser>>["supabase"];

/**
 * v6.16: before moving guests to a type, work out who would lose their Secret Santa spot.
 * The database refuses a move out of a locked draw and clears an unlocked draw; this lets the app say so first.
 */
async function planMove(supabase: ServerClient, cardId: string, invitationIds: string[], typeId: string) {
  const [{ data: type }, { data: card }, { data: invs }] = await Promise.all([
    supabase.from("invite_types").select("id, name, gift_secret_santa, system_key").eq("id", typeId).eq("card_id", cardId).maybeSingle(),
    supabase.from("cards").select("ss_drawn_at, ss_locked_at, category").eq("id", cardId).maybeSingle(),
    supabase.from("invitations").select("id, gift_opt_in, invite_type_id").eq("card_id", cardId).in("id", invitationIds),
  ]);
  if (!type || !card) return null;
  const t = type as { id: string; name: string; gift_secret_santa: boolean; system_key: string | null };
  const rows = (invs ?? []) as { id: string; gift_opt_in: boolean; invite_type_id: string | null }[];
  const moving = rows.filter((r) => r.invite_type_id !== typeId);
  const leaving = t.gift_secret_santa ? 0 : moving.filter((r) => r.gift_opt_in).length;
  const c = card as { ss_drawn_at: string | null; ss_locked_at: string | null; category?: string | null };
  const verdict = moveVerdict(leaving, Boolean(c.ss_drawn_at), Boolean(c.ss_locked_at));
  return { name: t.system_key === "drop_in" ? "Drop in, no pressure" : t.name, moving: moving.map((r) => r.id), leaving, verdict, word: giftName(c.category ?? null) };
}

export async function setGuestInviteType(cardId: string, invitationId: string, typeId: string, confirm = false): Promise<MoveResult> {
  if (!isUuid(cardId) || !isUuid(invitationId) || !isUuid(typeId)) return fail("That guest could not be found.");
  const { supabase } = await requireUser();
  const plan = await planMove(supabase, cardId, [invitationId], typeId);
  if (plan?.verdict === "blocked") return fail(moveWarning(plan.leaving, "blocked", plan.name, plan.word) ?? "Reset the draw first.");
  if (plan?.verdict === "confirm" && !confirm) return { ok: false, message: null, error: null, needsConfirm: moveWarning(plan.leaving, "confirm", plan.name, plan.word) };
  const { data, error } = await supabase
    .from("invitations")
    .update({ invite_type_id: typeId })
    .eq("id", invitationId)
    .eq("card_id", cardId)
    .select("id");
  if (error || !data?.length) {
    console.error("setGuestInviteType", error);
    return fail(friendlyDbError(error, "Could not change that guest's invitation. Please try again."));
  }
  revalidatePath(`/cards/${cardId}`);
  const left = plan && plan.leaving > 0 ? " They're out of the " + (plan.word === "Secret Santa" ? "Secret Santa" : "gift exchange") + "." + (plan.verdict === "confirm" ? " The draw was cleared." : "") : "";
  return ok("Invitation updated. Their link shows the change right away." + left);
}

/**
 * v6.16: put a whole contact group on one type in one step ("Extended family" on Drop in, no pressure).
 * Only guests already on this card, and only people in that group, change. Same Secret Santa safety as one guest.
 */
export async function setGroupInviteType(cardId: string, groupId: string, typeId: string, confirm = false): Promise<MoveResult> {
  if (!isUuid(cardId) || !isUuid(groupId) || !isUuid(typeId)) return fail("That group could not be found.");
  const { supabase } = await requireUser();
  const { data: members } = await supabase.from("contact_group_members").select("contact_id").eq("group_id", groupId);
  const contactIds = ((members ?? []) as { contact_id: string }[]).map((m) => m.contact_id);
  if (contactIds.length === 0) return fail("That group has nobody in it yet.");
  const { data: invs } = await supabase.from("invitations").select("id").eq("card_id", cardId).in("contact_id", contactIds);
  const ids = ((invs ?? []) as { id: string }[]).map((r) => r.id);
  if (ids.length === 0) return fail("Nobody from that group is on this card yet.");
  const plan = await planMove(supabase, cardId, ids, typeId);
  if (!plan) return fail("That choice could not be found.");
  if (plan.moving.length === 0) return ok(`Everyone from that group is already on ${plan.name}.`);
  if (plan.verdict === "blocked") return fail(moveWarning(plan.leaving, "blocked", plan.name, plan.word) ?? "Reset the draw first.");
  if (plan.verdict === "confirm" && !confirm) return { ok: false, message: null, error: null, needsConfirm: moveWarning(plan.leaving, "confirm", plan.name, plan.word) };
  const { data, error } = await supabase.from("invitations").update({ invite_type_id: typeId }).eq("card_id", cardId).in("id", plan.moving).select("id");
  if (error || !data?.length) {
    console.error("setGroupInviteType", error);
    return fail(friendlyDbError(error, "Could not change that group. Please try again."));
  }
  revalidatePath(`/cards/${cardId}`);
  const n = data.length;
  const left = plan.leaving > 0 ? ` ${plan.leaving === 1 ? "1 guest was" : plan.leaving + " guests were"} taken out of the ${plan.word === "Secret Santa" ? "Secret Santa" : "gift exchange"}.` : "";
  return ok(`${n} ${n === 1 ? "guest" : "guests"} moved to ${plan.name}.${left}`);
}

/**
 * Texts (v6.3): text an opted-in guest the invitation link, the party-day
 * reminder or the Secret Santa notice. Opt-in, STOP and rate limits are
 * enforced by sms_host_claim in the database.
 */
export async function sendGuestText(cardId: string, invitationId: string, kind: HostSmsKind): Promise<ActionResult> {
  if (!isUuid(cardId) || !isUuid(invitationId)) return fail("That guest could not be found.");
  if (!HOST_SMS_KINDS.includes(kind)) return fail("Unknown text.");
  const { supabase, userId, email, signupName } = await requireUser();
  if ((await loadHostName(supabase, { userId, email, signupName })).neutral) return fail(NAME_FIRST);
  const outcome = await hostSendSms({ supabase }, invitationId, kind);
  revalidatePath(`/cards/${cardId}`);
  return outcome.ok ? ok(outcome.message) : fail(outcome.error);
}

/**
 * v6.8: text the invitation to several opted-in guests in one go. The loop runs
 * on the server (so leaving the page doesn't stop it halfway); each send still
 * goes through sms_host_claim (opt-in, STOP and limits) one guest at a time.
 */
export async function sendGuestTexts(cardId: string, invitationIds: string[], kind: HostSmsKind): Promise<ActionResult> {
  if (!isUuid(cardId) || !Array.isArray(invitationIds)) return fail("That card could not be found.");
  if (!HOST_SMS_KINDS.includes(kind)) return fail("Unknown text.");
  const ids = [...new Set(invitationIds.filter(isUuid))].slice(0, 200);
  if (ids.length === 0) return fail("Nobody to text.");
  const { supabase, userId, email, signupName } = await requireUser();
  if ((await loadHostName(supabase, { userId, email, signupName })).neutral) return fail(NAME_FIRST);
  let sent = 0;
  let lastError: string | null = null;
  for (const id of ids) {
    const outcome = await hostSendSms({ supabase }, id, kind);
    if (outcome.ok) sent += 1;
    else lastError = outcome.error;
  }
  revalidatePath(`/cards/${cardId}`);
  if (sent === 0) return fail(lastError ?? "Nothing was sent.");
  if (lastError) return { ok: false, message: null, error: `Texted ${sent} of ${ids.length} guests. Some didn't send: ${lastError}` };
  return ok(`Texted the invitation to ${sent} ${sent === 1 ? "guest" : "guests"}.`);
}
