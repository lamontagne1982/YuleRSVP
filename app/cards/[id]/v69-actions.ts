"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { emailConfigured, emailSiteUrl, sendEmailBatch } from "@/lib/email/resend";
import { hostFirstName, viaDisplayName } from "@/lib/host-name";
import { loadHostName } from "@/lib/host-profile";
import { giftNudgeEmail } from "@/lib/gift-nudge";
import type { ActionResult } from "@/lib/form-state";
import { simpleEmailHtml, simpleEmailText } from "@/lib/messaging/gift-v2-messages";
import { MOMENT_KEY_RE } from "@/lib/moments";
import { isUuid } from "@/lib/validation";
import { hostSendSms } from "@/lib/messaging/host-sms";
import { smsConfigured } from "@/lib/messaging/providers";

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

export type MomentInput = { key: string; label: string | null; at: string | null; hidden: boolean };

/** v6.9: moment times, hidden presets and the host's own moments. */
export async function saveMoments(cardId: string, items: MomentInput[]): Promise<ActionResult> {
  if (!isUuid(cardId) || !Array.isArray(items) || items.length > 20) return fail("That card could not be found.");
  const clean: MomentInput[] = [];
  for (const it of items) {
    if (!it || typeof it.key !== "string" || !MOMENT_KEY_RE.test(it.key)) continue;
    const label = typeof it.label === "string" ? it.label.trim().slice(0, 60) : null;
    const at = typeof it.at === "string" && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(it.at) ? it.at : null;
    if (/^c[1-9]$/.test(it.key) && !label) continue;
    clean.push({ key: it.key, label: label || null, at, hidden: it.hidden === true });
  }
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("card_moments_save", { p_card_id: cardId, p_items: clean });
  if (error) return fail("We couldn't save the moments. Please try again.");
  revalidatePath("/cards/" + cardId);
  return { ok: true, message: "Moments saved", error: null };
}

type NudgePerson = { invitation_id: string; name: string; email: string | null; token: string; kind: "santa" | "grab" };

/**
 * v6.9 "Send a friendly reminder": one email to each player who hasn't marked
 * "I've got my gift" yet (Secret Santa givers after names go out, grab bag players).
 * Email only, never a text. Once a day per card (the database enforces it).
 */
export async function sendGiftReminder(cardId: string): Promise<ActionResult> {
  if (!isUuid(cardId)) return fail("That card could not be found.");
  // v6.11: "Remind people to shop" also texts guests who opted in to YuleRSVP texts.
  const canEmail = emailConfigured();
  const canText = smsConfigured();
  if (!canEmail && !canText) return fail("Email and texts aren't set up for this site yet, so reminders can't go out.");
  const site = canEmail ? emailSiteUrl() : ({ ok: true, url: "" } as const);
  if (!site.ok) return fail(site.error);
  const { supabase, userId, email, signupName } = await requireUser();
  const [listRes, optRes, cardRes, host] = await Promise.all([
    supabase.rpc("gift_nudge_list", { p_card_id: cardId }),
    supabase.rpc("card_email_opt_outs", { p_card_id: cardId }),
    supabase.from("cards").select("title, category, party_date, gift_budget, gift_currency").eq("id", cardId).maybeSingle(),
    loadHostName(supabase, { userId, email, signupName }),
  ]);
  if (listRes.error || !cardRes.data) return fail("We couldn't load who still needs a gift. Please try again.");
  const optedOut = new Set(((optRes.data ?? []) as (string | { card_email_opt_outs: string })[]).map((r) => (typeof r === "string" ? r : r.card_email_opt_outs)));
  const people = (((listRes.data as { people?: NudgePerson[] } | null)?.people ?? []) as NudgePerson[]).filter(
    (p, i, all) => all.findIndex((q) => q.invitation_id === p.invitation_id) === i,
  );
  if (people.length === 0) return fail("Everyone has their gift. Nothing to send.");
  const reachable = canEmail ? people.filter((p) => p.email && !optedOut.has(p.invitation_id)) : [];

  const mark = await supabase.rpc("gift_nudge_mark", { p_card_id: cardId });
  if (mark.error) return fail(mark.error.message.includes("tomorrow") ? mark.error.message : "We couldn't send the reminder. Please try again.");

  const c = cardRes.data;
  const origin = site.url.replace(/\/$/, "");
  const hostFirst = host.neutral ? null : hostFirstName(host.name);
  const day = new Date().toISOString().slice(0, 10);
  const messages = reachable.map((p) => {
    const link = origin + "/invite/" + encodeURIComponent(p.token) + "#gift";
    const unsubscribe = origin + "/optout/" + encodeURIComponent(p.token);
    const e = giftNudgeEmail({ name: p.name, hostFirst, title: c.title, partyDate: c.party_date, kind: p.kind, budget: c.gift_budget, currency: c.gift_currency });
    return {
      to: p.email as string,
      subject: e.subject,
      fromName: viaDisplayName(host),
      replyTo: email ?? null,
      html: simpleEmailHtml(e, link, unsubscribe),
      text: simpleEmailText(e, link) + "\n\nUnsubscribe: " + unsubscribe,
      tags: [{ name: "category", value: "gift_friendly_reminder" }],
      unsubscribeUrl: unsubscribe,
    };
  });
  const results = messages.length ? await sendEmailBatch(messages, "nudge-" + cardId + "-" + day) : [];
  const emailed = new Set(reachable.filter((_, i) => results[i]?.ok).map((p) => p.invitation_id));
  // Texts: only numbers that opted in (sms_host_claim checks opt-in, STOP and limits).
  const texted = new Set<string>();
  if (canText) {
    for (const p of people) {
      const r = await hostSendSms({ supabase }, p.invitation_id, "shop");
      if (r.ok) texted.add(p.invitation_id);
    }
  }
  revalidatePath("/cards/" + cardId);
  const reached = new Set([...emailed, ...texted]).size;
  if (reached === 0) return fail(reachable.length || canText ? "The reminder didn't go out. Please try again tomorrow." : "Nobody who still needs a gift has an email address or texts turned on.");
  const skipped = people.length - reached;
  const how = texted.size && emailed.size ? " (" + emailed.size + " by email, " + texted.size + " by text)" : texted.size ? " by text" : "";
  return {
    ok: true,
    message: "Reminder sent to " + reached + (reached === 1 ? " person" : " people") + how + (skipped ? ". " + skipped + " couldn't be reached." : ""),
    error: null,
  };
}
