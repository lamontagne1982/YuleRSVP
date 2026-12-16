"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { VIA_COOKIE } from "@/lib/share-link";
import { canText, sendSms, smsConfigured } from "@/lib/messaging/providers";
import { publicHostName } from "@/lib/host-name";
import { CONSENT_LABEL, CONSENT_VERSION, optInWelcomeSms, toUsE164 } from "@/lib/messaging/sms-copy";
import { createJobClient } from "@/lib/supabase/job";
import { createClient } from "@/lib/supabase/server";
import { normalizeWishUrl } from "@/lib/gift";
import { ideaById, ideasFor, MAX_WISHES } from "@/lib/gift-ideas";
import { affiliateOn, partnerLink } from "@/lib/affiliate";
import { canonicalAmazonUrl, cleanPrice, parseAmazonLink } from "@/lib/amazon";
import { amazonImagesOn, amazonLinksFor, resolveAmazonLink, siteAmazonTag, type ShopRow } from "@/lib/amazon-server";
import { runGiftSends, sendJoinRequestNotice, sendQuestionNotice } from "@/lib/messaging/gift-sends";
import { isUuid } from "@/lib/validation";
import { isSchemaOutdated } from "@/lib/db-error";
import { detectTracking, type Carrier } from "@/lib/tracking";
import type { GiftAddress, PublicRsvpResult, RsvpPick, SecretSantaMatch, WishlistItem } from "@/lib/types";

const PICKS: readonly RsvpPick[] = ["in_person", "virtual", "declined"];

/**
 * Guest RSVP: Coming in person / Joining online / Can't make it.
 * Uses respond_to_invite (migration 003). On an older database it falls back to
 * the original submit_public_rsvp for in person / can't make it.
 */
export async function submitRsvp(
  token: string,
  pick: RsvpPick,
  note: string,
): Promise<{ data: PublicRsvpResult | null; error: string | null }> {
  if (!token || token.length < 16) {
    return { data: null, error: "Invite not found." };
  }
  if (!PICKS.includes(pick)) {
    return { data: null, error: "Choose how you're joining." };
  }

  const cleanedNote = note.trim();
  if (cleanedNote.length > 1000) {
    return { data: null, error: "Note is too long (1,000 characters max)." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("respond_to_invite", {
    p_token: token,
    p_choice: pick,
    p_note: cleanedNote.length ? cleanedNote : null,
  });

  if (error && isSchemaOutdated(error) && pick !== "virtual") {
    const legacy = await supabase.rpc("submit_public_rsvp", {
      p_token: token,
      p_status: pick === "in_person" ? "accepted" : "declined",
      p_note: cleanedNote.length ? cleanedNote : null,
    });
    if (legacy.error) return { data: null, error: guestError(legacy.error) };
    revalidatePath(`/invite/${token}`);
    const r = legacy.data as Omit<PublicRsvpResult, "rsvp_mode">;
    return { data: { ...r, rsvp_mode: pick === "in_person" ? "in_person" : null }, error: null };
  }
  if (error) {
    return { data: null, error: guestError(error) };
  }

  revalidatePath(`/invite/${token}`);
  await logLinkRsvp(token);
  return { data: data as PublicRsvpResult, error: null };
}

/** v6.4: an RSVP from someone who arrived through the card's shared link shows in the host's activity. */
async function logLinkRsvp(token: string) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return;
  if ((await cookies()).get(VIA_COOKIE)?.value !== token) return;
  after(async () => {
    const { error } = await createJobClient().rpc("share_log", { p_secret: secret, p_kind: "rsvp", p_code: null, p_token: token, p_ip_hash: null });
    if (error && !isSchemaOutdated(error)) console.error("share_log rsvp", error);
  });
}

/* ----------------------------------------------------------------------------
 * Secret Santa (guest side). Everything goes through token-checked RPCs.
 * ------------------------------------------------------------------------- */

type GuestResult<T> = { data: T | null; error: string | null };

function badToken(token: string) {
  return !token || token.length < 16 || token.length > 200;
}

function guestError(error: { code?: string; message?: string }): string {
  return error.code === "P0001" && error.message ? error.message : "Something went wrong. Please try again.";
}

export async function setGiftOptIn(token: string, optIn: boolean): Promise<GuestResult<boolean>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_gift_opt_in", { p_token: token, p_opt_in: optIn === true });
  if (error) return { data: null, error: guestError(error) };
  // v6.10 (migration 013): joined after the draw and matched on the spot. Send the
  // new match email (and the "your match changed" email to the one giver affected).
  if ((data as { matched?: boolean } | null)?.matched) {
    after(() => runGiftSends().catch((e) => console.error("gift sends after instant match", e)));
  }
  revalidatePath(`/invite/${token}`);
  return { data: optIn === true, error: null };
}

export async function saveWishlist(token: string, items: WishlistItem[]): Promise<GuestResult<WishlistItem[]>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  if (!Array.isArray(items) || items.length > MAX_WISHES) return { data: null, error: `Keep your wish list to ${MAX_WISHES} items.` };

  const cleaned: WishlistItem[] = [];
  for (const item of items) {
    const label = typeof item?.label === "string" ? item.label.trim() : "";
    const rawUrl = typeof item?.url === "string" ? item.url : "";
    if (!label) continue;
    if (label.length > 200) return { data: null, error: "Each wish can be up to 200 characters." };
    let url = rawUrl.trim() ? normalizeWishUrl(rawUrl) : null;
    if (rawUrl.trim() && !url) return { data: null, error: `That link for "${label}" doesn't look right.` };
    // v6.8: Amazon product links are stored plain (no one else's tag, no tracking): https://www.amazon.com/dp/ASIN
    const amazon = url ? parseAmazonLink(url) : null;
    if (amazon?.kind === "product") url = canonicalAmazonUrl(amazon.asin);
    const price = url ? cleanPrice(item?.price) : null;
    // v6.6: idea chips carry their catalog id; a short size/color note is optional.
    const idea = typeof item?.idea_id === "string" && ideaById(item.idea_id) ? item.idea_id : null;
    const note = typeof item?.note === "string" ? item.note.trim().slice(0, 120) : "";
    cleaned.push({ label, url, ...(idea ? { kind: "idea" as const, idea_id: idea } : { kind: "custom" as const }), ...(note ? { note } : {}), ...(price ? { price } : {}) });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_wishlist", { p_token: token, p_items: cleaned });
  if (error) return { data: null, error: guestError(error) };
  revalidatePath(`/invite/${token}`);
  return { data: (data ?? []) as WishlistItem[], error: null };
}

/**
 * v6.8: read an Amazon link the guest pasted (a full amazon.com link, or a share
 * link from the Amazon app). Returns the plain product link and a suggested name
 * taken from the link's own words. Nothing is read from Amazon's pages.
 */
export async function lookupAmazonLink(token: string, link: string): Promise<GuestResult<{ url: string; asin: string; titleHint: string | null }>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  if (typeof link !== "string" || !link.trim() || link.length > 2000) return { data: null, error: "Paste an Amazon link first." };
  const found = await resolveAmazonLink(link);
  if ("error" in found) return { data: null, error: found.error };
  return { data: { url: canonicalAmazonUrl(found.asin), asin: found.asin, titleHint: found.titleHint }, error: null };
}

/* v6.6 gift exchange: "I've got my gift" / "It arrived", and anonymous questions. */

export async function markGift(token: string, what: "sent" | "received", on: boolean): Promise<GuestResult<boolean>> {
  if (badToken(token) || (what !== "sent" && what !== "received")) return { data: null, error: "Invite not found." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("gift_mark", { p_token: token, p_what: what, p_on: on === true });
  if (error) return { data: null, error: guestError(error) };
  revalidatePath(`/invite/${token}`);
  return { data: on === true, error: null };
}

/** Ask the person you're shopping for ("giftee"), or your own Secret Santa ("santa"). Emailed, never texted. */
export async function askGiftQuestion(token: string, to: "giftee" | "santa", body: string): Promise<GuestResult<boolean>> {
  if (badToken(token) || (to !== "giftee" && to !== "santa")) return { data: null, error: "Invite not found." };
  const text = typeof body === "string" ? body.trim() : "";
  if (!text) return { data: null, error: "Write a question first." };
  if (text.length > 300) return { data: null, error: "Keep it under 300 characters." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("gift_question_ask", { p_token: token, p_to: to, p_body: text });
  if (error) return { data: null, error: guestError(error) };
  const id = data as string | null;
  if (id) after(() => sendQuestionNotice(id, "asked").catch((e) => console.error("question email", e)));
  revalidatePath(`/invite/${token}`);
  return { data: true, error: null };
}

export async function answerGiftQuestion(token: string, questionId: string, answer: string): Promise<GuestResult<boolean>> {
  if (badToken(token) || !isUuid(questionId)) return { data: null, error: "Question not found." };
  const text = typeof answer === "string" ? answer.trim() : "";
  if (!text) return { data: null, error: "Write an answer first." };
  if (text.length > 300) return { data: null, error: "Keep it under 300 characters." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("gift_question_answer", { p_token: token, p_question_id: questionId, p_answer: text });
  if (error) return { data: null, error: guestError(error) };
  after(() => sendQuestionNotice(questionId, "answered").catch((e) => console.error("answer email", e)));
  revalidatePath(`/invite/${token}`);
  return { data: true, error: null };
}

/** The guest's own match, only after the host locks the draw. */
/** v6.7: after the join-by date, ask the host to be added to the gift exchange. */
export async function askToJoinGift(token: string): Promise<GuestResult<string>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("gift_ask_to_join", { p_token: token });
  if (error) return { data: null, error: guestError(error) };
  const r = (data ?? {}) as { status?: string; request_id?: string | null };
  if (r.request_id && r.status === "pending") after(() => sendJoinRequestNotice(r.request_id as string).catch((e) => console.error("join request email", e)));
  revalidatePath(`/invite/${token}`);
  return { data: r.status ?? "pending", error: null };
}

export async function revealMatch(token: string): Promise<GuestResult<SecretSantaMatch>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_secret_santa", { p_token: token });
  if (error) return { data: null, error: guestError(error) };
  if (!data) return { data: null, error: "Your match isn't ready yet. Check back after names are drawn." };
  const match = data as SecretSantaMatch;
  // v6.11: referral links in the shopping view use the site's tag.
  match.tag = siteAmazonTag();
  // v6.8: typed prices (migration 011; skipped on an older database). v6.9: the site's own tag.
  const tag = siteAmazonTag();
  if (tag) {
    const shop = await supabase.rpc("get_invite_shop", { p_token: token });
    if (!shop.error && shop.data) {
      const row = shop.data as ShopRow;
      const list = Array.isArray(match.wishlist) ? match.wishlist : [];
      const links = amazonLinksFor(list.map((w) => w.url), tag);
      match.amazon = { links, prices: row.match_prices ?? {}, tagged: true, images: amazonImagesOn(), tag };
    }
  }
  // v6.7: shopping links for the giver only, and only with AFFILIATE_ENABLED=true.
  if (affiliateOn()) {
    const list = Array.isArray(match.wishlist) ? match.wishlist : [];
    const shop = list.map((w) => (w.kind === "idea" || w.idea_id ? partnerLink(w.idea_id) : null));
    if (shop.some(Boolean)) match.shop = shop;
    if (list.length === 0) {
      const suggestions = ideasFor(match.budget)
        .flatMap((idea) => {
          const link = partnerLink(idea.id);
          return link ? [{ label: idea.label, link }] : [];
        })
        .slice(0, 4);
      if (suggestions.length) match.suggestions = suggestions;
    }
  }
  return { data: match, error: null };
}

/** v6.11: "I bought the gift" (or undo), with an optional note only the giver sees. */
export async function giftMarkBought(token: string, on: boolean, note: string | null = null): Promise<GuestResult<{ bought: boolean; bought_note: string | null }>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const clean = typeof note === "string" ? note.trim().slice(0, 200) : null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("gift_mark_bought", { p_token: token, p_on: on === true, p_note: clean || null });
  if (error) return { data: null, error: isSchemaOutdated(error) ? "This needs the site's latest update." : guestError(error) };
  revalidatePath(`/invite/${token}`);
  return { data: data as { bought: boolean; bought_note: string | null }, error: null };
}

/** v6.24: tracking for the gift this guest is sending. Only the giver sees it; the person getting the gift never does. */
export type MyTracking = { url: string; carrier: Carrier; number: string | null; added_at: string } | null;

export async function giftTrackingLoad(token: string): Promise<GuestResult<MyTracking>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("gift_tracking_mine", { p_token: token });
  if (error) return { data: null, error: isSchemaOutdated(error) ? "schema" : guestError(error) };
  return { data: (data as MyTracking) ?? null, error: null };
}

export async function giftTrackingSave(token: string, raw: string | null): Promise<GuestResult<MyTracking>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  let t: { carrier: Carrier; url: string; number: string | null } | null = null;
  if (raw !== null) {
    const d = detectTracking(raw);
    if ("error" in d) return { data: null, error: d.error };
    t = d;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("gift_tracking_set", { p_token: token, p_url: t?.url ?? null, p_carrier: t?.carrier ?? null, p_number: t?.number ?? null });
  if (error) return { data: null, error: isSchemaOutdated(error) ? "Tracking needs the site's latest update." : guestError(error) };
  revalidatePath("/invite/" + token);
  const r = data as { url: string | null; carrier: Carrier | null; number: string | null; added_at: string | null };
  return { data: r.url && r.carrier ? { url: r.url, carrier: r.carrier, number: r.number, added_at: r.added_at ?? "" } : null, error: null };
}

/** v6.11: the guest's own mailing address in parts (prefilled from an earlier party with the same host). */
export async function loadGiftAddress(token: string): Promise<GuestResult<GiftAddress>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_gift_address", { p_token: token });
  if (error) return { data: null, error: guestError(error) };
  return { data: (data as GiftAddress | null) ?? { source: null, asked: false }, error: null };
}

const ADDRESS_KEYS = ["full_name", "street", "unit", "city", "region", "postal"] as const;

/** v6.11: confirm (or change) the mailing address. Only their Secret Santa sees it; the host never does. */
export async function saveGiftAddress(token: string, parts: Partial<Record<(typeof ADDRESS_KEYS)[number], string>> | null): Promise<GuestResult<GiftAddress>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const clean: Record<string, string> = {};
  if (parts) for (const k of ADDRESS_KEYS) if (typeof parts[k] === "string") clean[k] = parts[k]!.trim().slice(0, 160);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_gift_address", { p_token: token, p_parts: parts ? clean : null });
  if (error) return { data: null, error: guestError(error) };
  revalidatePath(`/invite/${token}`);
  return { data: data as GiftAddress, error: null };
}

/** Private mailing address for a far-away Santa (empty clears it). Only their Santa can read it. */
export async function saveShipping(token: string, address: string): Promise<GuestResult<string | null>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const clean = typeof address === "string" ? address.trim() : "";
  if (clean.length > 500) return { data: null, error: "Keep the address under 500 characters." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_gift_shipping", { p_token: token, p_address: clean || null });
  if (error) return { data: null, error: guestError(error) };
  revalidatePath(`/invite/${token}`);
  return { data: (data as { shipping_address: string | null })?.shipping_address ?? null, error: null };
}

/**
 * Texts (v6.3): the guest ticks the (unchecked by default) box on the
 * invitation page and enters a mobile number. That opts the NUMBER in to
 * YuleRSVP texts once, for every host. The first time, one welcome text goes
 * out. Ticking is optional: RSVPs never depend on it.
 */
export async function joinTexts(
  token: string,
  agreed: boolean,
  phone: string,
): Promise<GuestResult<{ opted_in: boolean; phone_last4: string | null; already: boolean; welcome_sent: boolean }>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  if (agreed !== true) return { data: null, error: "Tick the box to join texts." };
  const e164 = toUsE164(phone);
  if (!e164 || !canText(e164)) return { data: null, error: "Enter a US or Canadian mobile number, like (555) 123-4567." };
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24) return { data: null, error: "Texts aren't available yet. You'll still get your invitations by email." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
  const ua = h.get("user-agent");
  const job = createJobClient();
  const { data, error } = await job.rpc("sms_opt_in", {
    p_secret: secret,
    p_token: token,
    p_phone: e164,
    p_version: CONSENT_VERSION,
    p_consent_text: CONSENT_LABEL,
    p_ip: ip,
    p_user_agent: ua,
    p_can_send: smsConfigured(),
  });
  if (error) {
    if (isSchemaOutdated(error)) return { data: null, error: "Texts aren't available yet. You'll still get your invitations by email." };
    return { data: null, error: guestError(error) };
  }
  const r = data as { already: boolean; phone_last4: string | null; send_id: string | null };

  let welcomeSent = false;
  if (r.send_id) {
    // v6.12: signed with the name of the host whose invitation the guest opted in on.
    const { data: hostRaw } = await job.rpc("sms_host_name", { p_secret: secret, p_token: token, p_phone: null });
    const sent = await sendSms({ to: e164, body: optInWelcomeSms(publicHostName(typeof hostRaw === "string" ? hostRaw : null)) });
    welcomeSent = sent.ok;
    const { error: finishError } = await job.rpc("sms_finish_send", {
      p_send_id: r.send_id,
      p_ok: sent.ok,
      p_provider_id: sent.ok ? sent.id : null,
      p_error: sent.ok ? null : sent.error,
      p_secret: secret,
    });
    if (finishError) console.error("sms_finish_send", finishError);
    if (!sent.ok) console.error("joinTexts welcome", sent.error);
  }
  revalidatePath(`/invite/${token}`);
  revalidatePath(`/optout/${token}`);
  // v6.12: the number opts in for every host, so refresh every card page (the guest row then
  // shows "Opted in" and "Text from YuleRSVP" on the host's next load, never a stale state).
  revalidatePath("/cards/[id]", "page");
  return { data: { opted_in: true, phone_last4: r.phone_last4, already: r.already, welcome_sent: welcomeSent }, error: null };
}

/** Turn texts OFF (site-wide, same as replying STOP). */
export async function setSmsConsent(
  token: string,
  optIn: boolean,
  _phone?: string,
): Promise<GuestResult<{ opted_in: boolean; phone_last4: string | null }>> {
  void _phone;
  if (badToken(token)) return { data: null, error: "Invite not found." };
  if (optIn) return { data: null, error: "To get texts, tick the box on your invitation and enter your number." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_sms_consent", { p_token: token, p_opt_in: false, p_phone: null, p_version: null });
  if (error) return { data: null, error: guestError(error) };
  const result = data as { phone_last4: string | null };
  revalidatePath(`/invite/${token}`);
  revalidatePath(`/optout/${token}`);
  revalidatePath("/cards/[id]", "page");
  return { data: { opted_in: false, phone_last4: result?.phone_last4 ?? null }, error: null };
}

/* ----------------------------------------------------------------------------
 * Guest privacy: email opt-out and erase-my-details (from /optout/[token]).
 * ------------------------------------------------------------------------- */

export async function setEmailOptOut(token: string, optOut: boolean): Promise<GuestResult<boolean>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_email_opt_out", { p_token: token, p_opt_out: optOut === true });
  if (error) return { data: null, error: guestError(error) };
  revalidatePath(`/optout/${token}`);
  return { data: optOut === true, error: null };
}

export async function eraseMyDetails(token: string): Promise<GuestResult<boolean>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("guest_erase_my_data", { p_token: token });
  if (error) return { data: null, error: guestError(error) };
  revalidatePath(`/optout/${token}`);
  revalidatePath(`/invite/${token}`);
  return { data: true, error: null };
}

/** v6.9: the one or two moments this guest will drop in for (empty clears them). */
export async function saveMomentPicks(token: string, keys: string[]): Promise<GuestResult<string[]>> {
  if (badToken(token) || !Array.isArray(keys)) return { data: null, error: "Invite not found." };
  const clean = [...new Set(keys.filter((k) => typeof k === "string" && /^(toast|gifts|kids|hi|c[1-9])$/.test(k)))];
  if (clean.length > 2) return { data: null, error: "Pick up to two moments." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_moment_picks", { p_token: token, p_keys: clean });
  if (error) return { data: null, error: guestError(error) };
  revalidatePath(`/invite/${token}`);
  return { data: clean, error: null };
}

/** v6.9: grab bag "I've got my gift" (the host sees who's ready, nothing else). */
export async function markGrabBag(token: string, on: boolean): Promise<GuestResult<boolean>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("grab_bag_mark", { p_token: token, p_on: on === true });
  if (error) return { data: null, error: guestError(error) };
  revalidatePath(`/invite/${token}`);
  return { data: on === true, error: null };
}
