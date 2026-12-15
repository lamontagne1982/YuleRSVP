"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { emailConfigured, emailSiteUrl, sendEmailBatch } from "@/lib/email/resend";
import { hostFirstName, viaDisplayName } from "@/lib/host-name";
import { loadHostName } from "@/lib/host-profile";
import { giftNudgeEmail } from "@/lib/gift-nudge";
import type { ActionResult } from "@/lib/form-state";
import { simpleEmailHtml, simpleEmailText } from "@/lib/messaging/gift-v2-messages";
import { giftName } from "@/lib/gift-v2";
import { MOMENT_KEY_RE } from "@/lib/moments";
import { isUuid } from "@/lib/validation";
import { isSchemaOutdated } from "@/lib/db-error";

const fail = (error: string): ActionResult => ({ ok: false, message: null, error });

export type HostReplyChoice = "in_person" | "virtual" | "tentative" | "declined" | "pending";
const CHOICES: HostReplyChoice[] = ["in_person", "virtual", "tentative", "declined", "pending"];

/** v6.9: the host marks a reply for a guest who answered in person, by phone or by text. */
export async function hostSetReply(cardId: string, invitationId: string, choice: HostReplyChoice): Promise<ActionResult> {
  if (!isUuid(cardId) || !isUuid(invitationId) || !CHOICES.includes(choice)) return fail("That guest could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("host_set_rsvp", { p_invitation_id: invitationId, p_choice: choice });
  if (error) return fail(error.message.includes("could not") ? error.message : "We couldn't save that reply. Please try again.");
  revalidatePath("/cards/" + cardId);
  return { ok: true, message: choice === "pending" ? "Reply cleared" : "Reply saved", error: null };
}

export type MomentInput = { key: string; label: string | null; at: string | null; hidden: boolean; /** v6.16: "about" (default) or exactly "at". */ approx?: boolean };

/** v6.9: moment times, hidden presets and the host's own moments. */
export async function saveMoments(cardId: string, items: MomentInput[]): Promise<ActionResult> {
  if (!isUuid(cardId) || !Array.isArray(items) || items.length > 20) return fail("That card could not be found.");
  const clean: MomentInput[] = [];
  for (const it of items) {
    if (!it || typeof it.key !== "string" || !MOMENT_KEY_RE.test(it.key)) continue;
    const label = typeof it.label === "string" ? it.label.trim().slice(0, 60) : null;
    const at = typeof it.at === "string" && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(it.at) ? it.at : null;
    if (/^c[1-9]$/.test(it.key) && !label) continue;
    clean.push({ key: it.key, label: label || null, at, hidden: it.hidden === true, approx: it.approx !== false });
  }
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("card_moments_save", { p_card_id: cardId, p_items: clean });
  if (error) return fail("We couldn't save the moments. Please try again.");
  revalidatePath("/cards/" + cardId);
  revalidatePath("/cards/" + cardId + "/edit");
  revalidatePath("/cards/" + cardId + "/live");
  return { ok: true, message: "Moments saved", error: null };
}

/**
 * v6.16 (016): when the video room opens: `lead` minutes before the party start (anchor null) or before one of the
 * card's moments. The database keeps cards.virtual_opens_minutes (minutes before the start) up to date from these,
 * so every place that reads it follows. RLS limits the update to the owner's own card.
 */
export async function saveRoomOpens(cardId: string, lead: number, anchor: string | null): Promise<ActionResult> {
  if (!isUuid(cardId) || !Number.isInteger(lead) || lead < 0 || lead > 240) return fail("Choose when the room opens.");
  if (anchor !== null && (typeof anchor !== "string" || !MOMENT_KEY_RE.test(anchor))) return fail("Choose the start or one of the moments.");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("cards").update({ virtual_opens_lead: lead, virtual_opens_anchor: anchor }).eq("id", cardId).select("id");
  if (error) {
    console.error("saveRoomOpens", error.message);
    return fail(isSchemaOutdated(error) ? "Run migrations/016_v6.16.sql in Supabase first, then try again." : "We couldn't save when the room opens. Please try again.");
  }
  if (!data?.length) return fail("That card could not be found.");
  revalidatePath("/cards/" + cardId);
  revalidatePath("/cards/" + cardId + "/live");
  return { ok: true, message: "Room opening saved", error: null };
}

type NudgePerson = { invitation_id: string; name: string; email: string | null; token: string; kind: "santa" | "grab" };

/**
 * v6.12 "Remind the N still shopping": ONE reminder email per guest per party (the
 * database claims it in gift_reminders, so pressing again emails nobody new, and the
 * daily job won't send its automatic one afterwards). Email only, never a text. The
 * free group-text copy is recordGroupTextReminder.
 */
export async function sendGiftReminder(cardId: string): Promise<ActionResult> {
  if (!isUuid(cardId)) return fail("That card could not be found.");
  if (!emailConfigured()) return fail("Email isn't set up for this site yet. Copy the message for your group text instead.");
  const site = emailSiteUrl();
  if (!site.ok) return fail(site.error);
  const { supabase, userId, email, signupName } = await requireUser();
  const [claimRes, cardRes, host] = await Promise.all([
    supabase.rpc("gift_remind_claim", { p_card_id: cardId }),
    supabase.from("cards").select("title, category, party_date, gift_budget, gift_currency").eq("id", cardId).maybeSingle(),
    loadHostName(supabase, { userId, email, signupName }),
  ]);
  if (claimRes.error) {
    if (isSchemaOutdated(claimRes.error)) return fail("Reminders need the site's latest database update (see UPDATE-6.12.md).");
    return fail(claimRes.error.message.includes("already happened") ? claimRes.error.message : "We couldn't send the reminder. Please try again.");
  }
  if (!cardRes.data) return fail("That card could not be found.");
  const claim = claimRes.data as { people: NudgePerson[]; still_shopping: number };
  if (claim.still_shopping === 0) return fail("Everyone has their gift. Nothing to send.");
  if (claim.people.length === 0) return fail("Everyone still shopping already got their one reminder email (or has no email address). Copy the message for your group text instead.");

  const c = cardRes.data;
  const origin = site.url.replace(/\/$/, "");
  const hostFirst = host.neutral ? null : hostFirstName(host.name);
  const messages = claim.people.map((p) => {
    const link = origin + "/invite/" + encodeURIComponent(p.token) + "#gift";
    const unsubscribe = origin + "/optout/" + encodeURIComponent(p.token);
    const m = giftNudgeEmail({ name: p.name, hostFirst, title: c.title, partyDate: c.party_date, kind: p.kind, budget: c.gift_budget, currency: c.gift_currency, word: giftName((c as { category?: string | null }).category ?? null) });
    return {
      to: p.email as string,
      subject: m.subject,
      fromName: viaDisplayName(host),
      replyTo: email ?? null,
      html: simpleEmailHtml(m, link, unsubscribe),
      text: simpleEmailText(m, link) + "\n\nUnsubscribe: " + unsubscribe,
      tags: [{ name: "category", value: "gift_friendly_reminder" }],
      unsubscribeUrl: unsubscribe,
    };
  });
  const results = await sendEmailBatch(messages, "remind-" + cardId + "-" + claim.people.map((p) => p.invitation_id.slice(0, 8)).join(""));
  const sent = results.filter((r) => r.ok).length;
  revalidatePath("/cards/" + cardId);
  if (sent === 0) return fail("The reminder email didn't go out. Copy the message for your group text instead.");
  const skipped = claim.still_shopping - sent;
  return {
    ok: true,
    message: "Reminder emailed to " + sent + (sent === 1 ? " person" : " people") + (skipped > 0 ? ". " + skipped + " already had theirs or have no email." : "."),
    error: null,
  };
}

/** v6.12: the host copied the group-text message. Counts as a manual reminder (no automatic email follows). */
export async function recordGroupTextReminder(cardId: string): Promise<ActionResult> {
  if (!isUuid(cardId)) return fail("That card could not be found.");
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("gift_remind_group_text", { p_card_id: cardId });
  if (error && !isSchemaOutdated(error)) return fail("Couldn't note the reminder.");
  return { ok: true, message: null, error: null };
}
