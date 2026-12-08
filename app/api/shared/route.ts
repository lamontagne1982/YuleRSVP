import { NextResponse, type NextRequest } from "next/server";
import { isSchemaOutdated } from "@/lib/db-error";
import { createClient } from "@/lib/supabase/server";
import {
  cleanSharedText,
  LIMITS,
  onlyLink,
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  isPdfBytes,
  UPLOAD_PATH_RE,
  safeLink,
  SHARED_KINDS,
  sniffImage,
  type SharedKind,
} from "@/lib/shared-items";
import { isGuestToken, listSharedItems, NOT_READY, SHARED_BUCKET, type SharedActor } from "@/lib/shared-items-server";
import { isUuid } from "@/lib/validation";

/**
 * Shared during the party (v6.5).
 *   GET  ?token=… (guest) | ?cardId=… (signed-in host) → { items }
 *   POST multipart { token | cardId, kind, title, ingredients, steps, body, url, photo? | filePath? } → { id }
 *     photo: ≤4 MB image sent through here; filePath: a PDF the browser already
 *     uploaded to its issued path (see /api/shared/upload).
 * A route handler (not a server action) so photos up to 4 MB fit. No admin key:
 * guests are checked by the shared_* RPCs, hosts by card ownership (auth.uid()).
 */
const json = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

function actorFrom(token: unknown, cardId: unknown): SharedActor | null {
  if (typeof token === "string" && token) return isGuestToken(token) ? { token, cardId: null } : null;
  if (typeof cardId === "string" && isUuid(cardId)) return { token: null, cardId };
  return null;
}

function rpcMessage(error: { code?: string; message?: string }, fallback: string): string {
  if (isSchemaOutdated(error)) return NOT_READY;
  return error.code === "P0001" && error.message ? error.message : fallback;
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const actor = actorFrom(sp.get("token"), sp.get("cardId"));
  if (!actor) return json({ error: "Not found" }, 404);
  const supabase = await createClient();
  const result = await listSharedItems(supabase, actor);
  return result.ok ? json({ items: result.items }) : json({ error: result.error }, result.status);
}

export async function POST(request: NextRequest) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > PHOTO_MAX_BYTES + 64 * 1024) return json({ error: "That photo is too big. Please use one under 4 MB." }, 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const actor = actorFrom(form.get("token"), form.get("cardId"));
  if (!actor) return json({ error: "Not found" }, 404);

  let kind = String(form.get("kind") ?? "") as SharedKind;
  if (!SHARED_KINDS.includes(kind)) return json({ error: "Pick what you're sharing." }, 400);
  const title = cleanSharedText(form.get("title"), LIMITS.title);
  const ingredients = kind === "recipe" ? cleanSharedText(form.get("ingredients"), LIMITS.ingredients) : "";
  const steps = kind === "recipe" ? cleanSharedText(form.get("steps"), LIMITS.steps) : "";
  let body = cleanSharedText(form.get("body"), LIMITS.body);
  const rawUrl = String(form.get("url") ?? "").trim();
  let url = rawUrl ? safeLink(rawUrl) : null;
  if (rawUrl && !url) return json({ error: "That link doesn't look right. It should start with https://" }, 400);
  // A note that's only a link becomes a link card.
  if (kind === "note" && !url && onlyLink(body)) {
    url = onlyLink(body);
    body = "";
    kind = "link";
  }
  if (kind === "link" && !url) return json({ error: "Paste the link to share." }, 400);

  const supabase = await createClient();

  // Photo: check size and real type, get a one-time upload path, upload.
  let photoPath: string | null = null;
  const photo = form.get("photo");
  if (photo && typeof photo !== "string" && photo.size > 0) {
    if (photo.size > PHOTO_MAX_BYTES) return json({ error: "That photo is too big. Please use one under 4 MB." }, 413);
    const bytes = new Uint8Array(await photo.arrayBuffer());
    const type = sniffImage(bytes);
    if (!type) return json({ error: "Please share a JPEG, PNG or WebP photo." }, 415);
    const { data: path, error: ticketError } = await supabase.rpc("shared_photo_ticket", {
      p_token: actor.token,
      p_card_id: actor.cardId,
      p_ext: PHOTO_TYPES[type],
    });
    if (ticketError || typeof path !== "string") {
      return json({ error: ticketError ? rpcMessage(ticketError, "Couldn't add that photo.") : "Couldn't add that photo." }, 400);
    }
    const { error: uploadError } = await supabase.storage
      .from(SHARED_BUCKET)
      .upload(path, bytes, { contentType: type, upsert: false, cacheControl: "3600" });
    if (uploadError) {
      console.error("shared photo upload", uploadError.message);
      return json({ error: "Couldn't upload that photo. Please try again." }, 502);
    }
    photoPath = path;
    kind = kind === "recipe" ? "recipe" : "photo";
  } else if (kind === "photo") {
    return json({ error: "Choose a photo to share." }, 400);
  } else if (kind === "pdf") {
    const filePath = String(form.get("filePath") ?? "");
    if (!UPLOAD_PATH_RE.test(filePath) || !filePath.endsWith(".pdf")) return json({ error: "Choose a PDF to share." }, 400);
    // Make sure it really is a PDF: read its first bytes through a short-lived link.
    const { data: signed } = await supabase.storage.from(SHARED_BUCKET).createSignedUrl(filePath, 60);
    const head = signed?.signedUrl
      ? await fetch(signed.signedUrl, { headers: { Range: "bytes=0-7" } }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)
      : null;
    if (!head) return json({ error: "That upload didn't finish. Please try again." }, 400);
    if (!isPdfBytes(new Uint8Array(head))) return json({ error: "That file isn't a PDF. Export your slides as a PDF and try again." }, 415);
    photoPath = filePath;
  }

  const { data, error } = await supabase.rpc("shared_item_add", {
    p_token: actor.token,
    p_card_id: actor.cardId,
    p_kind: kind,
    p_title: title || null,
    p_ingredients: ingredients || null,
    p_steps: steps || null,
    p_body: body || null,
    p_url: url,
    p_photo_path: photoPath,
    p_name: null,
  });
  if (error) return json({ error: rpcMessage(error, "Couldn't share that. Please try again.") }, 400);
  const id = (data as { id?: string } | null)?.id;
  return json({ id: id ?? null });
}
