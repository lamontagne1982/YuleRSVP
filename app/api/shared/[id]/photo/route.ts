import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isGuestToken, SHARED_BUCKET } from "@/lib/shared-items-server";
import { sniffImage } from "@/lib/shared-items";
import { isUuid } from "@/lib/validation";

/**
 * GET ?t=<invitation token> (guest) or signed-in host → the photo bytes.
 * The database checks that the item is on the guest's (or host's) card and
 * hands back its storage path; the path never reaches the browser.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const notFound = () => new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!isUuid(id)) return notFound();
  const token = request.nextUrl.searchParams.get("t");
  if (token && !isGuestToken(token)) return notFound();
  const supabase = await createClient();
  const { data: path, error } = await supabase.rpc("shared_item_photo", { p_token: token || null, p_item_id: id });
  if (error || typeof path !== "string" || !path) return notFound();
  const { data: blob, error: dlError } = await supabase.storage.from(SHARED_BUCKET).download(path);
  if (dlError || !blob) return notFound();
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return notFound();
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
      "Referrer-Policy": "no-referrer",
    },
  });
}
