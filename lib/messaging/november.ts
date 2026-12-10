import "server-only";
import { emailConfigured, emailSiteUrl, sendEmail } from "@/lib/email/resend";
import { novemberHostEmail, simpleEmailHtml, simpleEmailText } from "@/lib/messaging/gift-v2-messages";
import { createJobClient } from "@/lib/supabase/job";

/**
 * v6.12: one email a year, in early November (1-14, enforced by the database), to people
 * who hosted a party with YuleRSVP before. Never to guests, never a text.
 * OFF unless NOVEMBER_HOST_EMAIL=on AND MAILING_ADDRESS is set (CAN-SPAM: a postal address
 * in the footer, plus a one-click unsubscribe link and List-Unsubscribe headers).
 */
export function novemberEnabled(): boolean {
  return process.env.NOVEMBER_HOST_EMAIL?.trim().toLowerCase() === "on" && Boolean(process.env.MAILING_ADDRESS?.trim());
}

type Claim = { send_id: string; email: string; name: string | null; unsub_token: string };

export async function runNovemberHostEmails(): Promise<{ ok: boolean; skipped?: string; sent: number; failed: number }> {
  if (!novemberEnabled()) return { ok: true, skipped: "NOVEMBER_HOST_EMAIL is off", sent: 0, failed: 0 };
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24 || !emailConfigured()) return { ok: true, skipped: "Email isn't set up", sent: 0, failed: 0 };
  const site = emailSiteUrl();
  if (!site.ok) return { ok: false, sent: 0, failed: 0 };
  const origin = site.url.replace(/\/$/, "");
  const supabase = createJobClient();
  const { data, error } = await supabase.rpc("november_claim_hosts", { p_secret: secret });
  if (error) return { ok: true, skipped: "Migration 015 not run", sent: 0, failed: 0 };
  const address = (process.env.MAILING_ADDRESS ?? "").trim();
  let sent = 0;
  let failed = 0;
  for (const c of (data ?? []) as Claim[]) {
    const e = novemberHostEmail(c.name);
    e.footer = `${e.footer} YuleRSVP, ${address}`;
    const link = origin + "/cards/new";
    const unsubscribe = origin + "/unsubscribe/host/" + encodeURIComponent(c.unsub_token);
    const r = await sendEmail(
      {
        to: c.email,
        subject: e.subject,
        fromName: "YuleRSVP",
        html: simpleEmailHtml(e, link, unsubscribe),
        text: simpleEmailText(e, link) + "\n\nUnsubscribe: " + unsubscribe,
        tags: [{ name: "category", value: "november_host" }],
        unsubscribeUrl: unsubscribe,
      },
      "november-" + c.send_id,
    );
    await supabase.rpc("november_finish", { p_secret: secret, p_send_id: c.send_id, p_ok: r.ok, p_error: r.ok ? null : r.error });
    if (r.ok) sent++;
    else failed++;
  }
  return { ok: true, sent, failed };
}
