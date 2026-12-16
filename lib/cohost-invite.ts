import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { emailSiteUrl, sendEmail } from "@/lib/email/resend";
import { cohostEmailHtml, cohostEmailText, cohostSubject } from "@/lib/email/cohost-email";

/** sha256 of the one-time invite token. Only the hash is stored; the token lives only in the email. */
export function hashCohostToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isCohostToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

export type CohostSendOutcome = { sent: true } | { sent: false; error: string; code?: string };

/**
 * v6.24: email one co-host their invitation (creator only; the database checks it and the send limit:
 * once every 10 minutes, 5 a day). Records how it went, so the card page can say so honestly.
 */
export async function sendCohostInvite(supabase: SupabaseClient, cardId: string, cohostId: string): Promise<CohostSendOutcome> {
  const site = emailSiteUrl();
  if (!site.ok) return { sent: false, error: "Email isn't set up on this site yet, so we couldn't email them." };
  const token = randomBytes(32).toString("base64url");
  const { data, error } = await supabase.rpc("cohost_invite_prepare", { p_card_id: cardId, p_cohost_id: cohostId, p_token_hash: hashCohostToken(token) });
  if (error) return { sent: false, error: "We couldn't email them. Please try again." };
  const p = data as { ok: boolean; error?: string; code?: string; email?: string; title?: string; party_date?: string | null; design?: string | null; host_name?: string; host_email?: string | null };
  if (!p?.ok || !p.email) return { sent: false, error: p?.error ?? "We couldn't email them.", code: p?.code };
  const input = {
    hostName: p.host_name || "Your host",
    title: p.title || "a party",
    partyDate: p.party_date ?? null,
    design: p.design ?? null,
    siteUrl: site.url,
    acceptUrl: site.url + "/cohost/" + token,
  };
  const res = await sendEmail(
    {
      to: p.email,
      subject: cohostSubject(input),
      fromName: input.hostName + " via YuleRSVP",
      html: cohostEmailHtml(input),
      text: cohostEmailText(input),
      replyTo: p.host_email ?? null,
      tags: [{ name: "kind", value: "cohost_invite" }],
    },
    "cohost-invite/" + cohostId + "/" + hashCohostToken(token).slice(0, 16),
  );
  await supabase.rpc("cohost_invite_record", { p_card_id: cardId, p_cohost_id: cohostId, p_ok: res.ok, p_error: res.ok ? null : res.error });
  return res.ok ? { sent: true } : { sent: false, error: "The email didn't go through. You can send it again in a moment." };
}
