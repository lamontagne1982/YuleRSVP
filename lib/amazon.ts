/**
 * v6.8 Amazon gift ideas: browser-safe helpers (no env, no network).
 *
 * Links always point at amazon.com product pages (https://www.amazon.com/dp/ASIN)
 * or an amazon.com search. v6.9: the site's own Amazon Associates tag
 * (AMAZON_ASSOCIATE_TAG, default yulersvp-20) goes on every link, including links
 * guests paste. Hosts never add their own. Nothing about the guest is ever added.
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

/** Holiday-friendly Amazon departments (used for the host's gift idea categories). */
export const AMAZON_CATEGORIES: { id: AmazonCategory; label: string; examples: string; search: string; dept: string }[] = [
  { id: "kitchen", label: "Kitchen", examples: "Mugs, cocoa sets, baking tools", search: "kitchen gifts", dept: "kitchen" },
  { id: "apparel", label: "Cozy clothes", examples: "Socks, scarves, slippers", search: "cozy gifts socks slippers", dept: "fashion" },
  { id: "home", label: "Home", examples: "Candles, throws, frames", search: "home gifts", dept: "garden" },
  { id: "toys", label: "Toys & games", examples: "Puzzles, card games, kids' gifts", search: "family games puzzles", dept: "toys-and-games" },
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

/**
 * v6.9: any amazon.com product or search link, with the site tag in place of any
 * tag it carried (a guest-pasted link keeps its search words, never someone else's tag).
 * Returns null for links that aren't amazon.com (other stores, other Amazon countries).
 */
export function tagAmazonUrl(raw: string | null | undefined, tag: string | null): string | null {
  if (!raw) return null;
  const parsed = parseAmazonLink(raw);
  if (parsed?.kind === "product") return amazonProductHref(parsed.asin, tag);
  const url = toUrl(raw);
  if (!url || !US_HOSTS.has(url.hostname.toLowerCase()) || url.pathname !== "/s") return null;
  const k = url.searchParams.get("k");
  if (!k) return null;
  return amazonSearchHref(k.slice(0, 200), url.searchParams.get("i"), tag);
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
  /** Does a commission tag go on the links? (v6.9: always, the site's own tag.) */
  tagged: boolean;
  /** The site tag (it is part of every link anyway), so new wishes link the same way. */
  tag: string | null;
  /** Amazon's image server for product photos (AMAZON_PRODUCT_IMAGES=true), else tasteful placeholders. */
  images: boolean;
  picks: AmazonPick[];
  browse: { id: AmazonCategory; label: string; examples: string; href: string }[];
  /** Product links for Amazon wishes, by stored url. */
  links: Record<string, string>;
  myPrices: Record<string, string>;
  matchPrices: Record<string, string>;
};

/** One honest line, shown near Amazon links. YuleRSVP (the site) earns; hosts never do. */
export const AMAZON_DISCLOSURE_LINE = "As an Amazon Associate, YuleRSVP earns from qualifying purchases. Your price is the same.";

/** Amazon's product photo for an ASIN (used only when AMAZON_PRODUCT_IMAGES=true). */
export function amazonImageSrc(asin: string): string {
  return "https://m.media-amazon.com/images/P/" + asin + ".01._SCLZZZZZZZ_.jpg";
}
