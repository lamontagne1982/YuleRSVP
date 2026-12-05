import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createLiveToken, liveServerUrl, missingLiveEnv, pingLiveServer, HOST_IDENTITY_PREFIX } from "@/lib/live";

export type LiveTestResponse = {
  configured: boolean;
  missing: string[];
  urlOk: boolean;
  server: "ok" | "unreachable" | "rejected" | "timeout" | "skipped";
  token?: string;
  serverUrl?: string;
  room?: string;
  error?: string;
};

/**
 * POST → signed-in hosts only. Checks the video settings, pings the video server
 * with the API key, and returns a short token for a private solo test room.
 * Secrets never leave the server; only the names of missing settings are returned.
 */
export async function POST() {
  const json = (body: LiveTestResponse, status = 200) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) {
    return json({ configured: false, missing: [], urlOk: false, server: "skipped", error: "Please sign in as a host." }, 401);
  }

  const missing = missingLiveEnv();
  if (missing.length) return json({ configured: false, missing, urlOk: false, server: "skipped" });

  const serverUrl = liveServerUrl() ?? "";
  const urlOk = /^wss?:\/\/[^\s/]+/.test(serverUrl);
  if (!urlOk) return json({ configured: true, missing: [], urlOk: false, server: "skipped" });

  const ping = await pingLiveServer();
  if (!ping.ok) return json({ configured: true, missing: [], urlOk: true, server: ping.reason });

  const room = `yule-test-${userId}`;
  const token = await createLiveToken({
    room,
    identity: `${HOST_IDENTITY_PREFIX}test-${userId}`,
    name: "Video test",
    role: "host",
    ttlSeconds: 600,
  });
  return json({ configured: true, missing: [], urlOk: true, server: "ok", token, serverUrl, room });
}
