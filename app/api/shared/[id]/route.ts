import { NextResponse, type NextRequest } from "next/server";
import { isSchemaOutdated } from "@/lib/db-error";
import { createClient } from "@/lib/supabase/server";
import { isGuestToken, NOT_READY } from "@/lib/shared-items-server";
import { isUuid } from "@/lib/validation";

/** DELETE ?token=… → a guest removes their own item; without a token the signed-in host removes any item on their card. */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const json = (body: Record<string, unknown>, status = 200) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!isUuid(id)) return json({ error: "Not found" }, 404);
  const token = request.nextUrl.searchParams.get("token");
  if (token && !isGuestToken(token)) return json({ error: "Not found" }, 404);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shared_item_remove", { p_token: token || null, p_item_id: id });
  if (error) {
    return json({ error: isSchemaOutdated(error) ? NOT_READY : "Couldn't remove that. Please try again." }, isSchemaOutdated(error) ? 503 : 400);
  }
  if (!data) return json({ error: "That item is already gone, or it isn't yours to remove." }, 404);
  return json({ ok: true });
}
