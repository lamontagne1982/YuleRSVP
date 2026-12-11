import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { isSchemaOutdated } from "@/lib/db-error";
import type { FindResult } from "@/lib/find-invitation";
import { toFoundInvitation, type InvitationSummaryRow } from "@/lib/find-invitation-server";
import { detectContact } from "@/lib/share-link";
import { visitorHash } from "@/lib/share-link-server";
import { createJobClient } from "@/lib/supabase/job";

/**
 * v6.20 Find my invitation (the home page box).
 *   POST { value: "<email or phone>" } -> FindResult
 *
 * The guest types the email address or phone number their invitation went to. The database
 * (public.find_my_invitations, migration 017) matches it against guest lists and returns only
 * that guest's own invitations. It runs here on the server with the job secret (CRON_SECRET)
 * and the publishable key, the same way the shared invite link checks a guest: no admin key,
 * nothing privileged in the browser.
 *
 * Limits, so nobody can walk through guest lists: in the database, 8 tries per visitor per
 * 15 minutes, 5 per email or phone per hour, 600 site-wide per 15 minutes; and here, a quick
 * per-server-instance limit of 12 per visitor per 15 minutes in front of it.
 */

const WINDOW_MS = 15 * 60 * 1000;
const LOCAL_MAX = 12;
const seen = new Map<string, number[]>();

function locallyLimited(key: string, now = Date.now()): boolean {
  if (seen.size > 5000) {
    for (const [k, times] of seen) if (!times.some((t) => now - t < WINDOW_MS)) seen.delete(k);
  }
  const recent = (seen.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LOCAL_MAX) {
    seen.set(key, recent);
    return true;
  }
  recent.push(now);
  seen.set(key, recent);
  return false;
}

const reply = (body: FindResult, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

export async function POST(request: NextRequest) {
  // Same-site form posts only (a page elsewhere can't use visitors' browsers to look people up).
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return reply({ status: "error" }, 403);
    } catch {
      return reply({ status: "error" }, 403);
    }
  }

  let value = "";
  try {
    const body = (await request.json()) as { value?: unknown };
    value = typeof body?.value === "string" ? body.value.trim().slice(0, 320) : "";
  } catch {
    return reply({ status: "invalid" }, 400);
  }
  if (detectContact(value).kind === "invalid") return reply({ status: "invalid" });

  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24) return reply({ status: "unavailable" });

  const ip = await visitorHash();
  if (locallyLimited(createHash("sha256").update(ip).digest("hex"))) return reply({ status: "limited" }, 429);

  let data: unknown;
  try {
    const res = await createJobClient().rpc("find_my_invitations", { p_secret: secret, p_ip_hash: ip, p_value: value });
    if (res.error) {
      if (isSchemaOutdated(res.error)) return reply({ status: "unavailable" });
      console.error("find_my_invitations", res.error);
      return reply({ status: "error" }, 500);
    }
    data = res.data;
  } catch (e) {
    console.error("find_my_invitations", e);
    return reply({ status: "error" }, 500);
  }

  const r = (data ?? {}) as { status?: string; items?: InvitationSummaryRow[] };
  if (r.status === "match") {
    const items = (r.items ?? []).map(toFoundInvitation).filter((x) => x !== null);
    return items.length ? reply({ status: "match", items }) : reply({ status: "no_match" });
  }
  if (r.status === "limited") return reply({ status: "limited" }, 429);
  if (r.status === "no_match" || r.status === "invalid") return reply({ status: r.status });
  return reply({ status: "error" }, 500);
}
