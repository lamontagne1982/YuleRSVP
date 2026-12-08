import "server-only";
import { Resend } from "resend";

/**
 * The one place the app talks to Resend (official SDK).
 * Server-only: RESEND_API_KEY must never reach the browser.
 */

export const DEFAULT_EMAIL_FROM = "YuleRSVP <invites@yulersvp.com>";

export type SendResult = { ok: true; id: string | null } | { ok: false; error: string };

export type EmailMessage = {
  to: string;
  subject: string;
  /** Sender display name, e.g. "Daniel via YuleRSVP". The address always comes from EMAIL_FROM. */
  fromName?: string | null;
  html: string;
  text: string;
  /** Replies go here (e.g. the host). Falls back to EMAIL_REPLY_TO when set. */
  replyTo?: string | null;
  /** ASCII letters, numbers, _ and - only. */
  tags?: { name: string; value: string }[];
  /** One-click unsubscribe page for this recipient (adds List-Unsubscribe headers). */
  unsubscribeUrl?: string | null;
};

let client: Resend | null = null;
function resend(): Resend {
  // The SDK reads RESEND_BASE_URL itself, which the local smoke tests point at a mock.
  client ??= new Resend(process.env.RESEND_API_KEY);
  return client;
}

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export function emailFrom(): string {
  return process.env.EMAIL_FROM?.trim() || DEFAULT_EMAIL_FROM;
}

/** The address part of EMAIL_FROM ("YuleRSVP <invites@yulersvp.com>" → "invites@yulersvp.com"). */
export function emailFromAddress(): string {
  const raw = emailFrom();
  const m = /<([^>]+)>/.exec(raw);
  return (m ? m[1] : raw).trim();
}

/** `"Daniel via YuleRSVP" <invites@yulersvp.com>`: quoted display name, nothing that could break the header. */
export function formatFrom(displayName: string | null | undefined): string {
  const name = (displayName ?? "").replace(/[\u0000-\u001f"\\<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 70);
  return name ? `"${name}" <${emailFromAddress()}>` : emailFrom();
}

function toPayload(msg: EmailMessage) {
  const replyTo = msg.replyTo || process.env.EMAIL_REPLY_TO || undefined;
  return {
    from: formatFrom(msg.fromName),
    to: [msg.to],
    subject: msg.subject,
    html: msg.html,
    text: msg.text,
    ...(replyTo ? { replyTo } : {}),
    ...(msg.tags?.length ? { tags: msg.tags } : {}),
    ...(msg.unsubscribeUrl
      ? { headers: { "List-Unsubscribe": `<${msg.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }
      : {}),
  };
}

function describe(error: { message?: string; name?: string; statusCode?: number | null } | null): string {
  if (!error) return "Unknown error";
  return [error.statusCode, error.message || error.name].filter(Boolean).join(" ").slice(0, 300) || "Unknown error";
}

/**
 * Send one email. `idempotencyKey` makes retries of the same send safe:
 * Resend returns the original result instead of sending twice (keys last 24h).
 */
export async function sendEmail(msg: EmailMessage, idempotencyKey: string): Promise<SendResult> {
  if (!emailConfigured()) return { ok: false, error: "Email sending isn't turned on" };
  try {
    const { data, error } = await resend().emails.send(toPayload(msg), { idempotencyKey });
    if (error) return { ok: false, error: describe(error) };
    return { ok: true, id: data?.id ?? null };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Network error" };
  }
}

const BATCH_LIMIT = 100;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Send many emails with Resend's batch endpoint (up to 100 per request), one
 * request at a time so it stays under the API rate limit. Results line up with
 * `messages`. Permissive validation means one bad address doesn't sink the rest.
 */
export async function sendEmailBatch(messages: EmailMessage[], idempotencyKey: string): Promise<SendResult[]> {
  if (!emailConfigured()) return messages.map(() => ({ ok: false, error: "Email sending isn't turned on" }));
  const results: SendResult[] = [];
  for (let start = 0; start < messages.length; start += BATCH_LIMIT) {
    if (start > 0) await pause(600);
    const chunk = messages.slice(start, start + BATCH_LIMIT);
    try {
      const response = await resend().batch.send(chunk.map(toPayload), {
        idempotencyKey: `${idempotencyKey}/${start / BATCH_LIMIT}`,
        batchValidation: "permissive",
      });
      if (response.error) {
        const message = describe(response.error);
        results.push(...chunk.map((): SendResult => ({ ok: false, error: message })));
        continue;
      }
      // With permissive validation, accepted emails come back in order, skipping rejected indexes.
      const failed = new Map((response.data.errors ?? []).map((e) => [e.index, e.message]));
      const ids = [...(response.data.data ?? [])];
      chunk.forEach((_, i) => {
        const err = failed.get(i);
        results.push(err ? { ok: false, error: err.slice(0, 300) } : { ok: true, id: ids.shift()?.id ?? null });
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Network error";
      results.push(...chunk.map((): SendResult => ({ ok: false, error: message })));
    }
  }
  return results;
}

/**
 * The public site URL used in email links. Emails are opened on other devices,
 * so a localhost link would be broken: it is refused unless
 * EMAIL_ALLOW_LOCALHOST_LINKS=true (for local testing only).
 */
export function emailSiteUrl(): { ok: true; url: string } | { ok: false; error: string } {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) {
    return { ok: false, error: "Set NEXT_PUBLIC_SITE_URL (e.g. https://yulersvp.com) so emails can link to invitations." };
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, error: `NEXT_PUBLIC_SITE_URL isn't a valid URL: ${raw}` };
  }
  const host = url.hostname;
  const local = host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1" || host === "[::1]" || host === "0.0.0.0" || host.endsWith(".local");
  if (local && process.env.EMAIL_ALLOW_LOCALHOST_LINKS !== "true") {
    return {
      ok: false,
      error: `NEXT_PUBLIC_SITE_URL is ${url.origin}, which guests can't open. Use your public URL, or set EMAIL_ALLOW_LOCALHOST_LINKS=true while testing locally.`,
    };
  }
  if (!local && url.protocol !== "https:") {
    return { ok: false, error: "NEXT_PUBLIC_SITE_URL must start with https:// for emails." };
  }
  return { ok: true, url: url.origin + url.pathname.replace(/\/+$/, "") };
}
