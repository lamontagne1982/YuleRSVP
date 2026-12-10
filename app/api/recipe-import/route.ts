import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { recipeFromHtml, tidySteps } from "@/lib/recipe-import";
import { isGuestToken, listSharedItems, type SharedActor } from "@/lib/shared-items-server";
import { isUuid } from "@/lib/validation";

/**
 * v6.12: load a recipe from a web link (the page's schema.org Recipe data).
 *   POST { url, token | cardId } → { recipe: { title, ingredients, steps, notes } } | { error }
 * Only for people in the party (same check as Shared during the party). Fetches https pages
 * only, never private or local addresses, at most 2 MB, 8 seconds, 3 redirects.
 */
const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const MAX_BYTES = 2 * 1024 * 1024;

function privateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return privateIp(v.slice(7));
  return v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb") || v.startsWith("ff");
}

async function safeUrl(raw: string): Promise<URL | null> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return null;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return privateIp(host) ? null : u;
  if (!host.includes(".") || /\.(local|internal|localhost)$/i.test(host)) return null;
  try {
    const addrs = await lookup(host, { all: true });
    if (addrs.length === 0 || addrs.some((a) => privateIp(a.address))) return null;
  } catch {
    return null;
  }
  return u;
}

async function fetchPage(start: string): Promise<string | null> {
  let url = start;
  for (let hop = 0; hop < 4; hop++) {
    const u = await safeUrl(url);
    if (!u) return null;
    const res = await fetch(u, {
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": "YuleRSVP recipe import (+https://www.yulersvp.com)", Accept: "text/html,application/xhtml+xml" },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return null;
      url = new URL(loc, u).toString();
      continue;
    }
    if (!res.ok || !/html/i.test(res.headers.get("content-type") ?? "")) return null;
    const reader = res.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) {
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
    const all = new Uint8Array(Math.min(total, MAX_BYTES));
    let o = 0;
    for (const c of chunks) {
      all.set(c.subarray(0, all.length - o), o);
      o += c.byteLength;
      if (o >= all.length) break;
    }
    return new TextDecoder("utf-8").decode(all);
  }
  return null;
}

export async function POST(request: NextRequest) {
  let body: { url?: unknown; token?: unknown; cardId?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const actor: SharedActor | null =
    typeof body.token === "string" && isGuestToken(body.token)
      ? { token: body.token, cardId: null }
      : typeof body.cardId === "string" && isUuid(body.cardId)
        ? { token: null, cardId: body.cardId }
        : null;
  if (!actor || typeof body.url !== "string" || body.url.length > 2000) return json({ error: "Not found" }, 404);
  const supabase = await createClient();
  const access = await listSharedItems(supabase, actor);
  if (!access.ok) return json({ error: access.error }, access.status);

  const raw = /^https?:\/\//i.test(body.url.trim()) ? body.url.trim().replace(/^http:/i, "https:") : "https://" + body.url.trim();
  let html: string | null = null;
  try {
    html = await fetchPage(raw);
  } catch {
    html = null;
  }
  if (!html) return json({ error: "Couldn't open that page. Check the link, or paste the recipe text instead." }, 422);
  const r = recipeFromHtml(html);
  if (!r) return json({ error: "That page doesn't share its recipe in a form we can read. Paste the recipe text instead." }, 422);
  return json({ recipe: { title: r.title, ingredients: r.ingredients, steps: tidySteps(r.steps), notes: r.notes } });
}
