import "server-only";
import type { ServerClient } from "@/lib/auth";
import { emailConfigured, emailSiteUrl, sendEmail, sendEmailBatch, type EmailMessage, type SendResult } from "@/lib/email/resend";
import { invitationEmailHtml, invitationEmailText, invitationSubject } from "@/lib/email/invitation-email";
import { inviteUrl } from "@/lib/site";
import type { Card } from "@/lib/types";

type Host = { supabase: ServerClient; userId: string; email: string | null };

type GuestRow = {
  id: string;
  card_id: string;
  token: string;
  recipient_name: string;
  last_emailed_at: string | null;
  contacts: { email: string | null } | { email: string | null }[] | null;
};

export type InviteSendOutcome = { ok: true; message: string } | { ok: false; error: string };

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
const SEND_KEY = /^[A-Za-z0-9_-]{8,64}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Checks everything that has nothing to do with a particular guest. */
function preflight(sendKey: string): { ok: true; siteUrl: string } | { ok: false; error: string } {
  if (!SEND_KEY.test(sendKey)) return { ok: false, error: "Please try again." };
  if (!emailConfigured()) return { ok: false, error: "Email isn't set up yet: add RESEND_API_KEY to your environment." };
  const site = emailSiteUrl();
  return site.ok ? { ok: true, siteUrl: site.url } : site;
}

async function loadCard(host: Host, cardId: string) {
  // RLS already limits cards to the signed-in host; the owner check makes it explicit.
  const [{ data: card }, { data: profile }] = await Promise.all([
    host.supabase.from("cards").select("*").eq("id", cardId).maybeSingle<Card>(),
    host.supabase.from("profiles").select("display_name").eq("id", host.userId).maybeSingle<{ display_name: string | null }>(),
  ]);
  if (!card || card.owner_id !== host.userId) return null;
  return { card, hostName: profile?.display_name?.trim() || null };
}

function buildMessage(host: Host, card: Card, hostName: string | null, guest: GuestRow, to: string, siteUrl: string): EmailMessage {
  const input = {
    card,
    hostName,
    recipientName: guest.recipient_name,
    inviteUrl: inviteUrl(siteUrl, encodeURIComponent(guest.token)),
    siteUrl,
    repliesGoToHost: Boolean(host.email),
  };
  return {
    to,
    subject: invitationSubject(input),
    html: invitationEmailHtml(input),
    text: invitationEmailText(input),
    replyTo: host.email,
    tags: [{ name: "category", value: "invitation" }],
  };
}

async function logSends(host: Host, cardId: string, rows: { guest: GuestRow; to: string; result: SendResult }[]) {
  if (rows.length === 0) return;
  const { error } = await host.supabase.from("invitation_sends").insert(
    rows.map(({ guest, to, result }) => ({
      invitation_id: guest.id,
      card_id: cardId,
      sent_by: host.userId,
      to_address: to,
      status: result.ok ? "sent" : "failed",
      provider_id: result.ok ? result.id : null,
      error: result.ok ? null : result.error.slice(0, 500),
    })),
  );
  // The email already went out; a logging failure must not make the host send it again.
  if (error) console.error("invitation_sends insert", error);
}

/** Email one guest their private invitation. */
export async function sendOneInvitation(host: Host, cardId: string, invitationId: string, sendKey: string): Promise<InviteSendOutcome> {
  const ready = preflight(sendKey);
  if (!ready.ok) return ready;

  const loaded = await loadCard(host, cardId);
  if (!loaded) return { ok: false, error: "That card could not be found." };

  const { data: guest } = await host.supabase
    .from("invitations")
    .select("id, card_id, token, recipient_name, last_emailed_at, contacts(email)")
    .eq("id", invitationId)
    .eq("card_id", cardId)
    .maybeSingle<GuestRow>();
  if (!guest) return { ok: false, error: "That guest is no longer on this card." };

  const to = one(guest.contacts)?.email?.trim() ?? "";
  if (!EMAIL.test(to)) return { ok: false, error: `Add an email address for ${guest.recipient_name} on the Contacts page first.` };

  const message = buildMessage(host, loaded.card, loaded.hostName, guest, to, ready.siteUrl);
  // One key per invitation per click: a double-click or network retry can't send twice.
  const result = await sendEmail(message, `invite/${guest.id}/${sendKey}`);
  await logSends(host, cardId, [{ guest, to, result }]);

  if (!result.ok) {
    console.error("sendOneInvitation", result.error);
    return { ok: false, error: `Couldn't email ${guest.recipient_name}: ${result.error}` };
  }
  return { ok: true, message: `${guest.last_emailed_at ? "Invitation resent" : "Invitation emailed"} to ${guest.recipient_name}` };
}

/** Email every guest with an address who hasn't been emailed yet. */
export async function sendAllUnsent(host: Host, cardId: string, sendKey: string): Promise<InviteSendOutcome> {
  const ready = preflight(sendKey);
  if (!ready.ok) return ready;

  const loaded = await loadCard(host, cardId);
  if (!loaded) return { ok: false, error: "That card could not be found." };

  const { data } = await host.supabase
    .from("invitations")
    .select("id, card_id, token, recipient_name, last_emailed_at, contacts(email)")
    .eq("card_id", cardId)
    .is("last_emailed_at", null)
    .order("created_at", { ascending: true })
    .returns<GuestRow[]>();

  const targets = (data ?? [])
    .map((guest) => ({ guest, to: one(guest.contacts)?.email?.trim() ?? "" }))
    .filter((t) => EMAIL.test(t.to));
  if (targets.length === 0) return { ok: true, message: "Everyone with an email address already has their invitation." };

  const messages = targets.map((t) => buildMessage(host, loaded.card, loaded.hostName, t.guest, t.to, ready.siteUrl));
  const results = await sendEmailBatch(messages, `invite-all/${cardId}/${sendKey}`);
  await logSends(host, cardId, targets.map((t, i) => ({ ...t, result: results[i] })));

  const sent = results.filter((r) => r.ok).length;
  const failed = targets.filter((_, i) => !results[i].ok).map((t) => t.guest.recipient_name);
  if (sent === 0) return { ok: false, error: `Couldn't send the invitations: ${(results[0] as { error?: string }).error ?? "unknown error"}` };
  const plural = (n: number) => `${n} ${n === 1 ? "invitation" : "invitations"}`;
  return failed.length
    ? { ok: false, error: `Sent ${plural(sent)}. Couldn't email ${failed.join(", ")}.` }
    : { ok: true, message: `Sent ${plural(sent)}` };
}
