"use server";

import { publicHostName } from "@/lib/host-name";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { normalizeWishUrl } from "@/lib/gift";
import { isSchemaOutdated } from "@/lib/db-error";
import { canText, sendSms, smsConfigured, toE164 } from "@/lib/messaging/providers";
import { CONSENT_VERSION, confirmationSms } from "@/lib/messaging/sms-copy";
import { createJobClient } from "@/lib/supabase/job";
import type { PublicRsvpResult, RsvpPick, SecretSantaMatch, WishlistItem } from "@/lib/types";

const PICKS: readonly RsvpPick[] = ["in_person", "virtual", "declined"];

/**
 * Guest RSVP: Coming in person / Joining virtually / Can't make it.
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
  return { data: data as PublicRsvpResult, error: null };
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
  const { error } = await supabase.rpc("set_gift_opt_in", { p_token: token, p_opt_in: optIn === true });
  if (error) return { data: null, error: guestError(error) };
  revalidatePath(`/invite/${token}`);
  return { data: optIn === true, error: null };
}

export async function saveWishlist(token: string, items: WishlistItem[]): Promise<GuestResult<WishlistItem[]>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  if (!Array.isArray(items) || items.length > 10) return { data: null, error: "Keep your wishlist to 10 items." };

  const cleaned: WishlistItem[] = [];
  for (const item of items) {
    const label = typeof item?.label === "string" ? item.label.trim() : "";
    const rawUrl = typeof item?.url === "string" ? item.url : "";
    if (!label) continue;
    if (label.length > 200) return { data: null, error: "Each wish can be up to 200 characters." };
    const url = rawUrl.trim() ? normalizeWishUrl(rawUrl) : null;
    if (rawUrl.trim() && !url) return { data: null, error: `That link for "${label}" doesn't look right.` };
    cleaned.push({ label, url });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_wishlist", { p_token: token, p_items: cleaned });
  if (error) return { data: null, error: guestError(error) };
  revalidatePath(`/invite/${token}`);
  return { data: (data ?? []) as WishlistItem[], error: null };
}

/** The guest's own match, only after the host locks the draw. */
export async function revealMatch(token: string): Promise<GuestResult<SecretSantaMatch>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_secret_santa", { p_token: token });
  if (error) return { data: null, error: guestError(error) };
  if (!data) return { data: null, error: "Your match isn't ready yet. Check back after names are drawn." };
  return { data: data as SecretSantaMatch, error: null };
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
 * Text-message consent, given by the guest on their own invitation (never by the host).
 * Stores the time and the wording version; sends one confirmation text.
 */
export async function setSmsConsent(
  token: string,
  optIn: boolean,
  phone: string,
): Promise<GuestResult<{ opted_in: boolean; phone_last4: string | null }>> {
  if (badToken(token)) return { data: null, error: "Invite not found." };
  const e164 = optIn ? toE164(typeof phone === "string" ? phone : "") : null;
  if (optIn && !e164) return { data: null, error: "Enter a US or Canadian mobile number, like (555) 123-4567." };
  if (optIn && e164 && !canText(e164)) return { data: null, error: "Texts can only go to US and Canadian mobile numbers right now. You can still RSVP and get your reminders by email." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_sms_consent", {
    p_token: token,
    p_opt_in: optIn === true,
    p_phone: e164,
    p_version: CONSENT_VERSION,
  });
  if (error) return { data: null, error: guestError(error) };
  const result = data as { opted_in: boolean; phone_last4: string | null; send_confirmation: boolean };

  const secret = process.env.CRON_SECRET;
  if (result.opted_in && result.send_confirmation && smsConfigured() && secret && secret.length >= 24) {
    const job = createJobClient();
    const { data: claim } = await job.rpc("sms_claim_confirmation", { p_secret: secret, p_token: token });
    const c = claim as { send_id: string; to_phone: string; host_name: string | null } | null;
    if (c?.send_id) {
      const sent = await sendSms({ to: c.to_phone, body: confirmationSms(publicHostName(c.host_name)) });
      await job.rpc("gift_finish_send", {
        p_secret: secret,
        p_send_id: c.send_id,
        p_ok: sent.ok,
        p_provider_id: sent.ok ? sent.id : null,
        p_error: sent.ok ? null : sent.error,
      });
    }
  }
  revalidatePath(`/invite/${token}`);
  return { data: { opted_in: result.opted_in, phone_last4: result.phone_last4 }, error: null };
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
