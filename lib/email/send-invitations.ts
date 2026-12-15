import "server-only";
import type { ServerClient } from "@/lib/auth";
import { emailConfigured, emailSiteUrl, sendEmail, sendEmailBatch, type EmailMessage, type SendResult } from "@/lib/email/resend";
import { invitationEmailHtml, invitationEmailText, invitationSubject } from "@/lib/email/invitation-email";
import { inviteUrl } from "@/lib/site";
import { resolveHostName, viaDisplayName, type HostName } from "@/lib/host-name";
import { effective } from "@/lib/invite-types";
import type { Card, InviteType } from "@/lib/types";
import { giftName, isGiftV2, todayIn } from "@/lib/gift-v2";
import { formatBudget } from "@/lib/gift";
import { dialinConfig, dialinFor, dialinSentence } from "@/lib/dialin";
import { momentsEmailLine, momentsFor, type MomentRow } from "@/lib/moments";
import { spokenTimeZone } from "@/lib/dialin-prompts";
import { partyWindow } from "@/lib/party-time";

type Host = { supabase: ServerClient; userId: string; email: string | null; signupName?: string | null };

type GuestRow = {
  id: string;
  card_id: string;
  token: string;
  recipient_name: string;
  last_emailed_at: string | null;
  invite_type_id: string | null;
  contacts: { email: string | null } | { email: string | null }[] | null;
};

export type InviteSendOutcome = { ok: true; message: string } | { ok: false; error: string };

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
const SEND_KEY = /^[A-Za-z0-9_-]{8,64}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Checks everything that has nothing to do with a particular guest. */
function preflight(sendKey: string): { ok: true; siteUrl: string } | { ok: false; error: string } {
  if (!SEND_KEY.test(sendKey)) return { ok: false, error: "Please try again." };
  if (!emailConfigured()) return { ok: false, error: "Email sending isn't turned on for this site yet." };
  const site = emailSiteUrl();
  return site.ok ? { ok: true, siteUrl: site.url } : site;
}

/** v6.5: guests should always see who's inviting them, so sending waits for the host's name. */
export const NAME_FIRST = "Add your first and last name first, so guests know who's inviting them.";

async function loadCard(host: Host, cardId: string) {
  // RLS already limits cards to the signed-in host; the owner check makes it explicit.
  const [{ data: card }, { data: profile }, { data: types, error: typesError }, { data: optOuts, error: optOutError }] = await Promise.all([
    host.supabase.from("cards").select("*").eq("id", cardId).maybeSingle<Card>(),
    host.supabase.from("profiles").select("*").eq("id", host.userId).maybeSingle<{ display_name: string | null; username: string | null; first_name?: string | null; last_name?: string | null }>(),
    host.supabase.from("invite_types").select("*").eq("card_id", cardId).returns<InviteType[]>(),
    host.supabase.rpc("card_email_opt_outs", { p_card_id: cardId }),
  ]);
  if (!card) return null;
  // v6.21: a co-host can send invitations too. They still come from the creator, with replies to the creator.
  type Prof = { display_name: string | null; username: string | null; first_name?: string | null; last_name?: string | null };
  let ownerProfile: Prof | null = profile;
  let cohost = false;
  if (card.owner_id !== host.userId) {
    const { data: ident, error: identError } = await host.supabase.rpc("card_creator_identity", { p_card_id: cardId });
    const who = ident as { owner_id: string; email: string | null; first_name: string | null; last_name: string | null; display_name: string | null; username: string | null } | null;
    if (identError || !who || who.owner_id !== card.owner_id) return null;
    cohost = true;
    ownerProfile = { display_name: who.display_name, username: who.username, first_name: who.first_name, last_name: who.last_name };
    host = { ...host, email: who.email, signupName: null };
  }
  // Never email without knowing each guest's invite type (it decides who gets the address).
  if (typesError || !types?.length) return { error: "Email invitations need the site's latest database update (see the update notes)." } as const;
  // Never email without knowing who unsubscribed.
  if (optOutError) return { error: "Email invitations need the site's latest database update (see the update notes)." } as const;
  const optedOut = new Set(((optOuts ?? []) as (string | { card_email_opt_outs: string })[]).map((r) => (typeof r === "string" ? r : r.card_email_opt_outs)));
  void cohost;
  const host_ = resolveHostName({ firstName: ownerProfile?.first_name, lastName: ownerProfile?.last_name, displayName: ownerProfile?.display_name, username: ownerProfile?.username, signupName: host.signupName, email: host.email });
  // v6.6: guests left out of the gift exchange don't get the join-by line.
  let giftExcluded = new Set<string>();
  if (isGiftV2(card)) {
    const { data } = await host.supabase.from("invitations").select("id, gift_excluded").eq("card_id", cardId);
    giftExcluded = new Set(((data ?? []) as { id: string; gift_excluded: boolean }[]).filter((r) => r.gift_excluded).map((r) => r.id));
  }
  // v6.9: the phone dial-in line, only when dial-in is fully set up (migration 012 has the code).
  let phoneLine: string | null = null;
  let momentsLine: string | null = null;
  if (card.live_room_enabled) {
    const { data } = await host.supabase.rpc("card_extras_v69", { p_card_id: cardId });
    const extras = data as { dialin_code?: string | null; moments?: MomentRow[] } | null;
    if (dialinConfig()) {
      const d = dialinFor(extras?.dialin_code ?? null);
      phoneLine = d ? dialinSentence(d) : null;
    }
    // v6.16: when the parts of the party happen, for guests who can join by video.
    const win = partyWindow(card);
    momentsLine = momentsEmailLine(momentsFor(extras?.moments, card.category), [], spokenTimeZone(card.timezone, win?.startsAt ?? Date.now()));
  }
  return { card, host: host_, types: types ?? [], optedOut, giftExcluded, phoneLine, momentsLine, replyTo: host.email };
}

type Loaded = { card: Card; host: HostName; types: InviteType[]; optedOut: Set<string>; giftExcluded?: Set<string>; phoneLine?: string | null; momentsLine?: string | null; replyTo?: string | null };

function buildMessage(host: Host, loaded: Loaded, guest: GuestRow, to: string, siteUrl: string): EmailMessage {
  const { card, host: hostInfo, types } = loaded;
  const type = types.find((t) => t.id === guest.invite_type_id) ?? types.find((t) => t.is_default) ?? null;
  const caps = type
    ? effective(type, {
        in_person: card.in_person ?? true,
        virtual: card.live_room_enabled,
        grab_bag: card.gift_grab_bag ?? false,
        secret_santa: card.gift_secret_santa ?? false,
      })
    : null;
  const unsubscribeUrl = `${siteUrl}/optout/${encodeURIComponent(guest.token)}`;
  const giftOpen =
    isGiftV2(card) &&
    !card.ss_drawn_at &&
    Boolean(card.ss_join_by) &&
    todayIn(card.timezone) <= (card.ss_join_by as string) &&
    (caps ? caps.secret_santa : true) &&
    !loaded.giftExcluded?.has(guest.id);
  const input = {
    gift: giftOpen
      ? { word: giftName(card.category), joinBy: card.ss_join_by as string, budget: formatBudget(card.gift_budget, card.gift_currency) }
      : null,
    card,
    hostName: hostInfo.neutral ? null : hostInfo.name,
    access: caps ? { in_person: caps.in_person, virtual: caps.virtual, sees_address: caps.sees_address, note: type?.guest_note ?? null } : null,
    unsubscribeUrl,
    recipientName: guest.recipient_name,
    inviteUrl: inviteUrl(siteUrl, encodeURIComponent(guest.token)),
    siteUrl,
    repliesGoToHost: Boolean(host.email),
    phoneLine: loaded.phoneLine ?? null,
    momentsLine: loaded.momentsLine ?? null,
  };
  return {
    to,
    subject: invitationSubject(input),
    fromName: viaDisplayName(hostInfo),
    html: invitationEmailHtml(input),
    text: invitationEmailText(input),
    replyTo: host.email,
    tags: [{ name: "category", value: "invitation" }],
    unsubscribeUrl,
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
  if ("error" in loaded && loaded.error) return { ok: false, error: loaded.error };
  if (loaded.host.neutral) return { ok: false, error: NAME_FIRST };

  const { data: guest } = await host.supabase
    .from("invitations")
    .select("id, card_id, token, recipient_name, last_emailed_at, invite_type_id, contacts(email)")
    .eq("id", invitationId)
    .eq("card_id", cardId)
    .maybeSingle<GuestRow>();
  if (!guest) return { ok: false, error: "That guest is no longer on this card." };
  if (loaded.optedOut.has(guest.id)) return { ok: false, error: `${guest.recipient_name} unsubscribed from YuleRSVP emails. Share their link another way.` };

  const to = one(guest.contacts)?.email?.trim() ?? "";
  if (!EMAIL.test(to)) return { ok: false, error: `Add an email address for ${guest.recipient_name} on the Contacts page first.` };

  const message = buildMessage(host, loaded, guest, to, ready.siteUrl);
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
  if ("error" in loaded && loaded.error) return { ok: false, error: loaded.error };
  if (loaded.host.neutral) return { ok: false, error: NAME_FIRST };

  const { data } = await host.supabase
    .from("invitations")
    .select("id, card_id, token, recipient_name, last_emailed_at, invite_type_id, contacts(email)")
    .eq("card_id", cardId)
    .is("last_emailed_at", null)
    .order("created_at", { ascending: true })
    .returns<GuestRow[]>();

  const targets = (data ?? [])
    .map((guest) => ({ guest, to: one(guest.contacts)?.email?.trim() ?? "" }))
    .filter((t) => EMAIL.test(t.to) && !loaded.optedOut.has(t.guest.id));
  if (targets.length === 0) return { ok: true, message: "Everyone with an email address already has their invitation." };

  const messages = targets.map((t) => buildMessage(host, loaded, t.guest, t.to, ready.siteUrl));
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
