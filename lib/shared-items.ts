/**
 * Shared during the party (v6.5): recipes, notes, links, photos and PDFs (slides) that hosts
 * and guests share in the video room. Saved to the card (public.shared_items,
 * migration 008) so guests find them later on their invitation.
 *
 * This file is safe for the browser and the server.
 */

export const SHARED_KINDS = ["recipe", "note", "link", "photo", "pdf"] as const;
export type SharedKind = (typeof SHARED_KINDS)[number];

/** What the database hands back (shared_items_for_guest / _for_host). No storage paths, no ids of people. */
export type SharedItem = {
  id: string;
  kind: SharedKind;
  shared_by: string;
  by_host: boolean;
  mine: boolean;
  title: string | null;
  ingredients: string | null;
  steps: string | null;
  body: string | null;
  url: string | null;
  has_photo: boolean;
  created_at: string;
};

export const LIMITS = { title: 120, ingredients: 4000, steps: 6000, body: 6000, url: 500 } as const;
export const PHOTO_MAX_BYTES = 4 * 1024 * 1024;
export const PHOTO_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
/** Slides or a document, shown page by page in the room. Uploaded straight to storage (too big for a server request). */
export const PDF_MAX_BYTES = 25 * 1024 * 1024;
/** Storage path the database issues for an upload: <card id>/<32 random>.<ext>. */
export const UPLOAD_PATH_RE = /^[0-9a-f-]{36}\/[A-Za-z0-9]{32}\.(jpg|png|webp|pdf)$/;
/**
 * LiveKit data topic: `{ op: "add" | "remove", id }` (receivers refetch from the
 * server, the source of truth) and `{ op: "page", id, page }` (the presenter turns
 * a PDF page; everyone follows).
 */
export const SHARED_TOPIC = "shared";

/** Drop control characters and markup-looking angle brackets' tags; keep newlines. React escapes everything else on render. */
export function cleanSharedText(input: unknown, max: number): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

/** Only plain http(s) links, no credentials in the URL. */
export function safeLink(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const raw = input.trim();
  if (!raw || raw.length > LIMITS.url) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (u.username || u.password || !u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** "www.bbcgoodfood.com/recipes/…" → "bbcgoodfood.com" for the link button. */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "link";
  }
}

const ING_HEAD = /^(ingredients?|you(?:'|’)ll need|what you need|shopping list)\s*:?\s*$/i;
const STEP_HEAD = /^(steps?|directions?|method|instructions?|preparation|how to make it|to make)\s*:?\s*$/i;
const BULLET = /^\s*(?:[-*•·▪–—]|\d{1,2}[.)]|step\s*\d{1,2}\s*[:.)-]?)\s*/i;

/** List lines → plain lines (bullets and numbers removed). */
export function listLines(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split("\n")
    .map((l) => l.replace(BULLET, "").trim())
    .filter(Boolean);
}

export type ParsedRecipe = { title: string; ingredients: string; steps: string; notes: string };

/**
 * Turn pasted text into a recipe when it looks like one: a first line title,
 * an "Ingredients" section and a "Steps / Directions / Method" section. Text
 * before the headings (after the title) becomes notes. Returns null when no
 * headings are found, so the caller can keep it as a note.
 */
export function parseRecipeText(input: string): ParsedRecipe | null {
  const lines = cleanSharedText(input, LIMITS.body + LIMITS.ingredients + LIMITS.steps).split("\n");
  let section: "intro" | "ing" | "steps" = "intro";
  const intro: string[] = [];
  const ing: string[] = [];
  const steps: string[] = [];
  let sawHeading = false;
  for (const raw of lines) {
    const line = raw.trim();
    const bare = line.replace(/^#+\s*/, "").replace(/\*\*/g, "");
    if (ING_HEAD.test(bare)) {
      section = "ing";
      sawHeading = true;
      continue;
    }
    if (STEP_HEAD.test(bare)) {
      section = "steps";
      sawHeading = true;
      continue;
    }
    if (!line) continue;
    (section === "ing" ? ing : section === "steps" ? steps : intro).push(line);
  }
  if (!sawHeading || (ing.length === 0 && steps.length === 0)) return null;
  const title = (intro.shift() ?? "").replace(/^#+\s*/, "").slice(0, LIMITS.title);
  return {
    title,
    ingredients: ing.map((l) => l.replace(BULLET, "")).join("\n").slice(0, LIMITS.ingredients),
    steps: steps.map((l) => l.replace(BULLET, "")).join("\n").slice(0, LIMITS.steps),
    notes: intro.join("\n").slice(0, LIMITS.body),
  };
}

/** First real http(s) URL in free text, so a pasted link alone becomes a link card. */
export function onlyLink(text: string): string | null {
  const t = text.trim();
  if (!t || /\s/.test(t)) return null;
  return safeLink(t);
}

/** Short label for a card: "Recipe", "Photo"… */
export function kindLabel(kind: SharedKind): string {
  return kind === "recipe" ? "Recipe" : kind === "photo" ? "Photo" : kind === "pdf" ? "PDF" : kind === "link" ? "Link" : "Note";
}

/** Slides that can't be shown in the room (PowerPoint, Keynote, Google Slides): share a link instead. */
export function isSlidesFile(name: string): boolean {
  return /\.(pptx?|key|odp)$/i.test(name);
}

/** Button text for a link: "Open slides", "Open recipe", "Open document" or "Open link". */
export function linkAction(url: string, kind?: SharedKind): string {
  if (/docs\.google\.com\/presentation|\.(pptx?|key|odp)(\?|$)|slides|keynote|pitch\.com|canva\.com\/design/i.test(url)) return "Open slides";
  if (kind === "recipe" || /recipe/i.test(url)) return "Open recipe";
  if (/docs\.google\.com\/document|\.(pdf|docx?)(\?|$)/i.test(url)) return "Open document";
  return "Open link";
}

/** True for a real PDF (starts with "%PDF-"). */
export function isPdfBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
}

/** Check the first bytes so a renamed file can't pass as an image. */
export function sniffImage(bytes: Uint8Array): keyof typeof PHOTO_TYPES | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  )
    return "image/webp";
  return null;
}
