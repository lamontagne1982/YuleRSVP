"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireUser } from "@/lib/auth";
import { friendlyDbError } from "@/lib/db-error";
import type { ActionResult } from "@/lib/form-state";
import { parsePeopleLines } from "@/lib/gift-v2";
import { inviteContacts } from "@/lib/invitations";
import { runGiftSends } from "@/lib/messaging/gift-sends";
import { formString, isUuid } from "@/lib/validation";

/* v6.6 gift exchange (GIFT_V2) and joining-model host actions. */

const ok = (message: string): ActionResult => ({ ok: true, message, error: null });
const fail = (error: string): ActionResult => ({ ok: false, message: null, error });

function cardIdFrom(formData: FormData): string | null {
  const id = formString(formData, "card_id");
  return isUuid(id) ? id : null;
}

function refresh(cardId: string) {
  revalidatePath(`/cards/${cardId}`);
}

/** Send due emails (matches) in the background, right after the response. */
function sendSoon() {
  after(() => runGiftSends().then((r) => (r.ok ? undefined : console.error("gift sends", r.error))).catch((e) => console.error("gift sends", e)));
}

type DrawResult = { ok: boolean; reason?: string; count?: number; held?: boolean };

function drawMessage(r: DrawResult): ActionResult {
  if (r.ok) {
    return ok(r.held ? `Names drawn for ${r.count} people. Nobody has been told yet.` : `Names drawn for ${r.count} people. Their match emails are on the way.`);
  }
  if (r.reason === "short") return fail(`At least 3 people need to be in. ${r.count ?? 0} are so far.`);
  if (r.reason === "households") return fail("One household is more than half the group, so someone would have to draw their own household. Remove a group or add more people.");
  if (r.reason === "locked") return fail("Names have already gone out.");
  return fail("Could not draw names. Please try again.");
}

/** Draw now, or Draw again before names go out (one tap). */
export async function giftDrawNow(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = cardIdFrom(formData);
  if (!cardId) return fail("That card could not be found.");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("gift_draw_now", { p_card_id: cardId });
  if (error) return fail(friendlyDbError(error, "Could not draw names. Please try again."));
  const r = data as DrawResult;
  if (r.ok && !r.held) sendSoon();
  refresh(cardId);
  return drawMessage(r);
}

/** Names go out (after "Let me look first"). */
export async function giftSendMatches(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = cardIdFrom(formData);
  if (!cardId) return fail("That card could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("gift_send_matches", { p_card_id: cardId });
  if (error) return fail(friendlyDbError(error, "Could not send the matches. Please try again."));
  sendSoon();
  refresh(cardId);
  return ok("Matches sent. Each person gets a private email.");
}

export async function giftRemindJoin(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = cardIdFrom(formData);
  if (!cardId) return fail("That card could not be found.");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("gift_queue_join_reminders", { p_card_id: cardId });
  if (error) return fail(friendlyDbError(error, "Could not send reminders. Please try again."));
  const n = Number(data ?? 0);
  if (n > 0) sendSoon();
  refresh(cardId);
  return ok(n > 0 ? `Reminder emails are going to ${n} ${n === 1 ? "guest" : "guests"}.` : "Everyone who said yes has joined or was already reminded.");
}

/** Leave someone out of the exchange (or put them back). */
export async function giftSetExcluded(cardId: string, invitationId: string, excluded: boolean): Promise<ActionResult> {
  if (!isUuid(cardId) || !isUuid(invitationId)) return fail("That guest could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("gift_set_excluded", { p_invitation_id: invitationId, p_excluded: excluded === true });
  if (error) return fail(friendlyDbError(error, "Could not change that. Please try again."));
  refresh(cardId);
  return ok(excluded ? "Left out of the gift exchange." : "They can join the gift exchange again.");
}

/**
 * Fast start: tick guests already on the card, and/or type names (one per line,
 * with an email if you have one). Typed people are saved to your contacts and
 * added to this card; everyone picked goes straight into the exchange.
 */
export async function giftAddPeople(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = cardIdFrom(formData);
  if (!cardId) return fail("That card could not be found.");
  const { supabase, userId } = await requireUser();
  const picked = formData.getAll("invitation_ids").map(String).filter(isUuid);
  const typed = parsePeopleLines(formString(formData, "names"));
  if (picked.length === 0 && typed.length === 0) return fail("Tick some guests or type a few names.");

  const newInvitationIds: string[] = [];
  if (typed.length > 0) {
    const { data: existing, error: lookErr } = await supabase.from("contacts").select("id, name, email").eq("owner_id", userId);
    if (lookErr) return fail("Could not look up your contacts.");
    const rows = (existing ?? []) as { id: string; name: string; email: string | null }[];
    const contactIds: string[] = [];
    for (const p of typed) {
      const found = rows.find((c) => (p.email && c.email?.toLowerCase() === p.email) || (!p.email && c.name.trim().toLowerCase() === p.name.toLowerCase()));
      if (found) {
        contactIds.push(found.id);
        continue;
      }
      const { data: made, error } = await supabase.from("contacts").insert({ owner_id: userId, name: p.name, email: p.email }).select("id").single();
      if (error || !made) return fail(friendlyDbError(error, `Could not add ${p.name}. Please check the name and email.`));
      contactIds.push((made as { id: string }).id);
    }
    const res = await inviteContacts(supabase, cardId, contactIds, null);
    if (res.error) return fail(res.error);
    const { data: invs } = await supabase.from("invitations").select("id, contact_id").eq("card_id", cardId).in("contact_id", contactIds);
    for (const r of (invs ?? []) as { id: string }[]) newInvitationIds.push(r.id);
  }

  const all = [...new Set([...picked, ...newInvitationIds])];
  const { data, error } = await supabase.rpc("gift_host_add_people", { p_card_id: cardId, p_invitations: all });
  if (error) return fail(friendlyDbError(error, "Could not add them. Please try again."));
  refresh(cardId);
  revalidatePath("/contacts");
  const n = Number(data ?? 0);
  return ok(
    `${n} ${n === 1 ? "person is" : "people are"} in the gift exchange.${typed.length ? " New people were added to your guest list too; send them their invitation below." : ""}`,
  );
}

export async function giftSaveGroup(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = cardIdFrom(formData);
  if (!cardId) return fail("That card could not be found.");
  const ids = formData.getAll("member_ids").map(String).filter(isUuid);
  if (ids.length < 2) return fail("Pick two or more people for a group.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("gift_group_save", { p_card_id: cardId, p_name: formString(formData, "name"), p_invitations: ids });
  if (error) return fail(friendlyDbError(error, "Could not save that group. Please try again."));
  refresh(cardId);
  return ok("Saved. They won't draw each other.");
}

export async function giftRemoveGroup(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = cardIdFrom(formData);
  const groupId = formString(formData, "group_id");
  if (!cardId || !isUuid(groupId)) return fail("That group could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("gift_group_remove", { p_group_id: groupId });
  if (error) return fail(friendlyDbError(error, "Could not remove that group. Please try again."));
  refresh(cardId);
  return ok("Group removed.");
}

/* Joining model: optional switch from custom groups, with a 30-day undo. */

export async function convertJoining(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = cardIdFrom(formData);
  if (!cardId) return fail("That card could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("convert_to_joining_types", { p_card_id: cardId });
  if (error) return fail(friendlyDbError(error, "Could not switch. Please try again."));
  refresh(cardId);
  return ok("Switched to In person / Online / Either. You can undo this for 30 days.");
}

export async function undoJoining(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = cardIdFrom(formData);
  if (!cardId) return fail("That card could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("undo_joining_conversion", { p_card_id: cardId });
  if (error) return fail(friendlyDbError(error, "Could not undo. Please try again."));
  refresh(cardId);
  return ok("Your custom guest groups are back.");
}

/* ---------------- v6.7: fix a match, ask to join, households from groups ---------------- */

type FixResult = { ok: boolean; affected?: number; already?: boolean };

function fixMessage(r: FixResult, verb: "added" | "removed"): string {
  if (r.already) return verb === "added" ? "They were already in." : "They weren't in the draw.";
  const n = r.affected ?? 0;
  if (verb === "added") return "Added. They and one other person get a new match by email. Nobody else changes.";
  return n > 1 ? "Taken out. Two people get a new match by email. Nobody else changes." : "Taken out. One person gets a new match by email. Nobody else changes.";
}

/** Add someone late: only the person added and one other giver get a new match. */
export async function giftFixAdd(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = cardIdFrom(formData);
  const invitationId = formString(formData, "invitation_id");
  if (!cardId) return fail("That card could not be found.");
  if (!isUuid(invitationId)) return fail("Pick someone to add.");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("gift_fix_add", { p_card_id: cardId, p_invitation_id: invitationId });
  if (error) return fail(friendlyDbError(error, "Could not add them. Please try again."));
  sendSoon();
  refresh(cardId);
  return ok(fixMessage(data as FixResult, "added"));
}

/** Take someone out: their Santa (and at most one other person) get a new match. */
export async function giftFixRemove(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = cardIdFrom(formData);
  const invitationId = formString(formData, "invitation_id");
  if (!cardId) return fail("That card could not be found.");
  if (!isUuid(invitationId)) return fail("Pick someone to take out.");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("gift_fix_remove", { p_card_id: cardId, p_invitation_id: invitationId });
  if (error) return fail(friendlyDbError(error, "Could not take them out. Please try again."));
  sendSoon();
  refresh(cardId);
  return ok(fixMessage(data as FixResult, "removed"));
}

/** Approve or say no to an "Ask to join" request. */
export async function giftResolveJoinRequest(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = cardIdFrom(formData);
  const requestId = formString(formData, "request_id");
  const approve = formString(formData, "approve") === "true";
  if (!cardId || !isUuid(requestId)) return fail("That request could not be found.");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("gift_resolve_join_request", { p_request_id: requestId, p_approve: approve });
  if (error) return fail(friendlyDbError(error, "Could not save that. Please try again."));
  const r = data as { status: string; fix?: FixResult | null };
  if (approve && r.fix) sendSoon();
  refresh(cardId);
  if (!approve) return ok("Request declined. They won't be told by email.");
  return ok(r.fix ? "Approved. They get a match, and one other person gets a new one, both by email." : "Approved. They're in the exchange.");
}

/** Use the host's household contact groups as gift households on this card. */
export async function giftHouseholdsFromGroups(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const cardId = cardIdFrom(formData);
  if (!cardId) return fail("That card could not be found.");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("gift_groups_from_contacts", { p_card_id: cardId });
  if (error) return fail(friendlyDbError(error, "Could not add the households. Please try again."));
  const n = Number(data ?? 0);
  refresh(cardId);
  return n > 0 ? ok(`Added ${n} ${n === 1 ? "household" : "households"} from your guest list.`) : ok("No new households to add: they need two or more guests on this card.");
}
