import { NextResponse, type NextRequest } from "next/server";
import { createJobClient } from "@/lib/supabase/job";

/**
 * v6.12: one-click unsubscribe from the November note to past hosts.
 * GET (the footer link) and POST (List-Unsubscribe-Post: List-Unsubscribe=One-Click) both
 * unsubscribe immediately. No sign-in needed; the 64-character token is the key.
 */
async function unsubscribe(token: string): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/.test(token)) return false;
  const { data, error } = await createJobClient().rpc("host_email_unsubscribe", { p_token: token });
  return !error && data === true;
}

function page(ok: boolean): NextResponse {
  const msg = ok
    ? "You're unsubscribed. YuleRSVP won't send you the yearly November note again."
    : "That unsubscribe link didn't work. It may be old or incomplete.";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>YuleRSVP</title></head><body style="margin:0;font:16px/1.6 -apple-system,Segoe UI,Roboto,sans-serif;background:#f7f1e3;color:#1a3a2a"><main style="max-width:520px;margin:15vh auto;padding:24px"><h1 style="font:600 26px/1.25 Georgia,serif">YuleRSVP</h1><p>${msg}</p><p><a href="/" style="color:#1a3a2a">Go to YuleRSVP</a></p></main></body></html>`;
  return new NextResponse(html, { status: ok ? 200 : 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return page(await unsubscribe(token));
}

export async function POST(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ok = await unsubscribe(token);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
