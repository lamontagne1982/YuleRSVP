import { NextResponse, type NextRequest } from "next/server";
import { isSchemaOutdated } from "@/lib/db-error";
import { createClient } from "@/lib/supabase/server";
import { PDF_MAX_BYTES } from "@/lib/shared-items";
import { isGuestToken, NOT_READY } from "@/lib/shared-items-server";
import { isUuid } from "@/lib/validation";

/**
 * POST { token | cardId, size } → { path }: a one-time storage path for a PDF
 * (10 minutes). The browser uploads the file straight to Supabase Storage,
 * because 25 MB is more than a server request can carry; the storage policy
 * only accepts uploads to a path issued here.
 */
export async function POST(request: NextRequest) {
  const json = (body: Record<string, unknown>, status = 200) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  let body: { token?: unknown; cardId?: unknown; size?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const token = typeof body.token === "string" && body.token ? body.token : null;
  const cardId = !token && typeof body.cardId === "string" && isUuid(body.cardId) ? body.cardId : null;
  if ((token && !isGuestToken(token)) || (!token && !cardId)) return json({ error: "Not found" }, 404);
  const size = Number(body.size);
  if (!Number.isFinite(size) || size <= 0) return json({ error: "Choose a PDF to share." }, 400);
  if (size > PDF_MAX_BYTES) return json({ error: "That PDF is over 25 MB. Try exporting it smaller (fewer images or “reduce file size”)." }, 413);

  const supabase = await createClient();
  const { data: path, error } = await supabase.rpc("shared_photo_ticket", { p_token: token, p_card_id: cardId, p_ext: "pdf" });
  if (error || typeof path !== "string") {
    const msg = error && isSchemaOutdated(error) ? NOT_READY : error?.code === "P0001" && error.message ? error.message : "Couldn't start that upload.";
    return json({ error: msg }, 400);
  }
  return json({ path });
}
