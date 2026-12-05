import { headers } from "next/headers";

/**
 * Origin used to build public invite links, e.g. https://yulersvp.example.com
 * Uses the request's host (and x-forwarded-* when behind a proxy), then falls back
 * to NEXT_PUBLIC_SITE_URL. Returns "" if neither is known (links become relative).
 */
export async function getSiteOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");

  if (host) {
    const forwardedProto = h.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const isLocal =
      host.startsWith("localhost") ||
      host.startsWith("127.0.0.1") ||
      host.startsWith("[::1]");
    const proto = forwardedProto || (isLocal ? "http" : "https");
    return `${proto}://${host}`;
  }

  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL;
  return fromEnv ? fromEnv.replace(/\/+$/, "") : "";
}

export function inviteUrl(origin: string, token: string) {
  return `${origin}/invite/${token}`;
}
