/**
 * v6.8 Amazon gift ideas: browser-safe helpers (no env, no network).
 *
 * Links always point at amazon.com product pages (https://www.amazon.com/dp/ASIN)
 * or an amazon.com search. The host's Amazon Associates tracking ID is added as
 * the "tag" query parameter only when the server says there is one. Nothing about
 * the guest is ever added to a link.
 *
 * Product details are never fetched from Amazon. The person adding a gift types
 * its name (we suggest one from the link's words when the link has them) and,
 * if they like, the price they saw.
 */

export const ASIN_RE = /^[A-Z0-9]{10}$/;
/** Amazon tracking IDs look like "daniel-20": letters, numbers and dashes. */
export const AMAZON_TAG_RE = /^[A-Za-z0-9][A-Za-z0-9-]{1,38}[A-Za-z0-9]$/;
export const MAX_PICKS = 12;

export type AmazonCategory = "kitchen" | "apparel" | "home" | "toys";
export type PickCategory = AmazonCategory | "other";

/**
 * Default suggestions. Holiday-friendly departments that also pay hosts a little more.
 * hostRate is shown only to the host (in settings and on their card page), never to guests.
 */
export const AMAZON_CATEGORIES: { id: AmazonCategory; label: string; examples: string; search: string; dept: string; hostRate: string }[] = [
  { id: "kitchen", label: "Kitchen", examples: "Mugs, cocoa sets, baking tools", search: "kitchen gifts", dept: "kitchen", hostRate: "4.5%" },
  { id: "apparel", label: "Cozy clothes", examples: "Socks, scarves, slippers", search: "cozy gifts socks slippers", dept: "fashion", hostRate: "4%" },
  { id: "home", label: "Home", examples: "Candles, throws, frames", search: "home gifts", dept: "garden", hostRate: "3%" },
  { id: "toys", label: "Toys & games", examples: "Puzzles, card games, kids' gifts", search: "family games puzzles", dept: "toys-and-games", hostRate: "3%" },
];

export const PICK_CATEGORY_LABEL: Record<PickCategory, string> = {
  kitchen: "Kitchen",
  apparel: "Cozy clothes",
  home: "Home",
  toys: "Toys & games",
  other: "Gift",
};

export function isPickCategory(value: unknown): value is PickCategory {
  return typeof value === "string" && value in PICK_CATEGORY_LABEL;
}

export function cleanTag(value: unknown): string | null {
  const tag = typeof value === "string" ? value.trim() : "";
  return AMAZON_TAG_RE.test(tag) ? tag : null;
}

const US_HOSTS = new Set(["amazon.com", "www.amazon.com", "smile.amazon.com", "m.amazon.com"]);
const SHORT_HOSTS = new Set(["a.co", "amzn.to", "www.amzn.to", "amzn.com", "www.amzn.com"]);

export type ParsedAmazon =
  | { kind: "product"; asin: string; titleHint: string | null }
  | { kind: "short"; url: string }
  | { kind: "other_store" }
  | null;

function toUrl(raw: string): URL | null {
  const value = raw.trim();
  if (!value || value.length > 2000) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

const PATH_ASIN = /\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/(?:tg\/detail\/-\/)?(?:ASIN\/)?|o\/ASIN|product-reviews)\/([A-Za-z0-9]{10})(?=[/?#]|$)/;

/** "Amazon-Basics-Throw-Blanket" (the words before /dp/) -> "Amazon Basics Throw Blanket". */
function titleFromSlug(pathname: string): string | null {
  const m = /^\/([^/]+)\/(?:dp|gp\/product)\//.exec(pathname);
  if (!m) return null;
  let slug = m[1];
  try {
    slug = decodeURIComponent(slug);
  } catch {
    /* keep as is */
  }
  const words = slug.replace(/[-_+]+/g, " ").replace(/\s+/g, " ").trim();
  if (words.length < 3 || /^[A-Z0-9]{10}$/.test(words)) return null;
  return words.slice(0, 120);
}

/** Read an Amazon link. Only amazon.com products can carry a US Associates tag. */
export function parseAmazonLink(raw: string): ParsedAmazon {
  const url = toUrl(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  if (SHORT_HOSTS.has(host)) {
    // amzn.com/B0XXXXXXXX is a plain product link.
    const direct = /^\/(?:dp\/)?([A-Za-z0-9]{10})\/?$/.exec(url.pathname);
    if (host.endsWith("amzn.com") && direct) return { kind: "product", asin: direct[1].toUpperCase(), titleHint: null };
    return { kind: "short", url: "https://" + host + url.pathname };
  }
  if (US_HOSTS.has(host)) {
    const m = PATH_ASIN.exec(url.pathname);
    const q = url.searchParams.get("asin") ?? url.searchParams.get("ASIN");
    const asin = (m?.[1] ?? (q && /^[A-Za-z0-9]{10}$/.test(q) ? q : null))?.toUpperCase() ?? null;
    if (asin && ASIN_RE.test(asin)) return { kind: "product", asin, titleHint: titleFromSlug(url.pathname) };
    return null;
  }
  if (/(^|\.)amazon\.[a-z.]+$/.test(host)) return { kind: "other_store" };
  return null;
}

export function looksLikeAmazon(raw: string): boolean {
  const url = toUrl(raw);
  if (!url) return false;
  const host = url.hostname.toLowerCase();
  return SHORT_HOSTS.has(host) || /(^|\.)amazon\.[a-z.]+$/.test(host);
}

/** The stored form of an Amazon wish (no tag, no tracking): https://www.amazon.com/dp/ASIN */
export function canonicalAmazonUrl(asin: string): string {
  return "https://www.amazon.com/dp/" + asin;
}

/** ASIN from a stored wish link (only the canonical form or a plain amazon.com product link). */
export function asinFromStoredUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const parsed = parseAmazonLink(url);
  return parsed?.kind === "product" ? parsed.asin : null;
}

export function amazonProductHref(asin: string, tag: string | null): string {
  return canonicalAmazonUrl(asin) + (tag ? "?tag=" + encodeURIComponent(tag) : "");
}

export function amazonSearchHref(search: string, dept: string | null, tag: string | null): string {
  const params = new URLSearchParams({ k: search });
  if (dept) params.set("i", dept);
  if (tag) params.set("tag", tag);
  return "https://www.amazon.com/s?" + params.toString();
}

/** A tidy price for display ("$24.99"), or null. Mirrors private.clean_price in migration 011. */
export function cleanPrice(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const m = /([0-9]{1,6}(?:[.,][0-9]{2})?)/.exec(raw.replace(/([0-9]),([0-9]{3})/g, "$1$2"));
  return m ? "$" + m[1].replace(",", ".") : null;
}

/** What the guest page needs to show Amazon gifts (built on the server). */
export type AmazonPick = { id: string; asin: string; title: string; price: string | null; category: PickCategory | null; href: string };
export type InviteShop = {
  /** Does a commission tag go on the links? */
  tagged: boolean;
  /** The tag itself (it is part of every link anyway), so new wishes link the same way. */
  tag: string | null;
  /** Who earns, for the disclosure: the host (their own tag) or the site (AMAZON_TAG_FALLBACK=site). */
  earner: AmazonEarner;
  /** Amazon's image server for product photos (AMAZON_PRODUCT_IMAGES=true), else tasteful placeholders. */
  images: boolean;
  picks: AmazonPick[];
  browse: { id: AmazonCategory; label: string; examples: string; href: string }[];
  /** Product links for Amazon wishes, by stored url. */
  links: Record<string, string>;
  myPrices: Record<string, string>;
  matchPrices: Record<string, string>;
};

export type AmazonEarner = "host" | "site" | null;

/** One honest line, shown near Amazon links whenever a commission tag is on them. */
export function amazonDisclosure(earner: AmazonEarner, hostFirst: string | null): string {
  const who = earner === "site" ? "YuleRSVP" : hostFirst || "your host";
  return "As an Amazon Associate, " + who + " earns from qualifying purchases. Your price is the same.";
}

/** Amazon's product photo for an ASIN (used only when AMAZON_PRODUCT_IMAGES=true). */
export function amazonImageSrc(asin: string): string {
  return "https://m.media-amazon.com/images/P/" + asin + ".01._SCLZZZZZZZ_.jpg";
}
