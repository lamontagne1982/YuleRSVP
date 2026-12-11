import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { emailSiteUrl } from "@/lib/email/resend";
import { getSiteOrigin } from "@/lib/site";

/** Keyed hash of the visitor's IP: used only for rate limits, never stored raw. */
export async function visitorHash(): Promise<string> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  return createHmac("sha256", process.env.CRON_SECRET ?? "yulersvp").update(`share:${ip}`).digest("base64url").slice(0, 32);
}

/** Public origin for share links: NEXT_PUBLIC_SITE_URL (www.yulersvp.com) when set, else this request's origin. */
export async function shareOrigin(): Promise<string> {
  const site = emailSiteUrl();
  return site.ok ? site.url : await getSiteOrigin();
}

export function shareUrl(origin: string, code: string): string {
  return `${origin}/i/${code}`;
}

export type SharePreview =
  | { enabled: true; host_short: string | null; /** v6.20 (017): first and last name. */ host_full?: string | null; title: string; category: string | null; design: string | null; party_date: string; party_time: string | null; timezone: string | null; in_person?: boolean; virtual?: boolean }
  | { enabled: false };
