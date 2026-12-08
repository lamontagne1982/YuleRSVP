import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isGuestToken, SHARED_BUCKET } from "@/lib/shared-items-server";
import { isUuid } from "@/lib/validation";

/**
 * GET ?t=<invitation token> (guest) or signed-in host → a 10-minute signed link
 * to a shared PDF. PDFs can be up to 25 MB, too big to pass through a server
 * function, so the browser reads them from storage directly with a short-lived link.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const notFound = () => new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!isUuid(id)) return notFound();
  const token = request.nextUrl.searchParams.get("t");
  if (token && !isGuestToken(token)) return notFound();
  const supabase = await createClient();
  const { data: path, error } = await supabase.rpc("shared_item_photo", { p_token: token || null, p_item_id: id });
  if (error || typeof path !== "string" || !path.endsWith(".pdf")) return notFound();
  const { data, error: signError } = await supabase.storage.from(SHARED_BUCKET).createSignedUrl(path, 600);
  if (signError || !data?.signedUrl) return notFound();
  return NextResponse.json({ url: data.signedUrl }, { headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
