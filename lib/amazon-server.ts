import "server-only";
import type { ServerClient } from "@/lib/auth";
import { amazonTag } from "@/lib/affiliate";
import {
  AMAZON_CATEGORIES,
  amazonProductHref,
  amazonSearchHref,
  asinFromStoredUrl,
  cleanTag,
  isPickCategory,
  parseAmazonLink,
  type AmazonEarner,
  type AmazonPick,
  type InviteShop,
} from "@/lib/amazon";

/**
 * v6.8 Amazon gift ideas (server side).
 * - On unless AMAZON_WISHLIST=off. Hides itself until migration 011 runs.
 * - Links carry a commission tag only when the host saved their own Amazon
 *   tracking ID in Account settings, or, if the site owner opts in with
 *   AMAZON_TAG_FALLBACK=site, the site-wide AMAZON_ASSOCIATE_TAG.
 * - Product photos come from Amazon's image server only with AMAZON_PRODUCT_IMAGES=true;
 *   otherwise a placeholder is shown. Nothing is ever scraped from Amazon.
 */
export function amazonWishlistOn(): boolean {
  return (process.env.AMAZON_WISHLIST ?? "").trim().toLowerCase() !== "off";
}

export function amazonImagesOn(): boolean {
  return (process.env.AMAZON_PRODUCT_IMAGES ?? "").trim() === "true";
}

/** The tag that goes on links for this host, and who earns from it. */
export function amazonTagFor(hostTag: string | null | undefined): { tag: string | null; earner: AmazonEarner } {
  const own = cleanTag(hostTag);
  if (own) return { tag: own, earner: "host" };
  if ((process.env.AMAZON_TAG_FALLBACK ?? "").trim() === "site") {
    const site = amazonTag();
    if (site) return { tag: site, earner: "site" };
  }
  return { tag: null, earner: null };
}

const SHORT_OK = /^(?:a\.co|(?:www\.)?amzn\.to|(?:www\.)?amzn\.com)$/i;
const FULL_OK = /^(?:www\.|smile\.|m\.)?amazon\.com$/i;

/**
 * An Amazon link -> its product (ASIN). Share links from the Amazon app ("a.co/d/…",
 * "amzn.to/…") are followed for their redirect address only (no page is read).
 */
export async function resolveAmazonLink(raw: string): Promise<{ asin: string; titleHint: string | null } | { error: string }> {
  const parsed = parseAmazonLink(raw);
  if (parsed?.kind === "product") return { asin: parsed.asin, titleHint: parsed.titleHint };
  if (parsed?.kind === "other_store") return { error: "Only amazon.com (US) links can be added here. You can still add it as a regular link." };
  if (parsed?.kind !== "short") return { error: "That doesn't look like an Amazon product link. Open the product on Amazon and copy the address." };

  let next = parsed.url;
  for (let hop = 0; hop < 4; hop++) {
    let res: Response;
    try {
      res = await fetch(next, { method: "HEAD", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(5000) });
    } catch {
      break;
    }
    const location = res.headers.get("location");
    if (!location || res.status < 300 || res.status >= 400) break;
    let target: URL;
    try {
      target = new URL(location, next);
    } catch {
      break;
    }
    if (FULL_OK.test(target.hostname)) {
      const found = parseAmazonLink(target.toString());
      if (found?.kind === "product") return { asin: found.asin, titleHint: found.titleHint };
      break;
    }
    if (!SHORT_OK.test(target.hostname)) break;
    next = target.toString();
  }
  return { error: "We couldn't open that short link. On Amazon, open the product and copy the full address from your browser instead." };
}

export type ShopRow = {
  amazon_tag: string | null;
  picks: { id: string; asin: string; title: string; price: string | null; category: string | null }[];
  my_prices: Record<string, string>;
  match_prices: Record<string, string>;
};

/**
 * Everything the guest page needs for Amazon gifts, or null (turned off, or
 * migration 011 not run yet: the page then looks exactly as before).
 */
export async function loadInviteShop(
  supabase: ServerClient,
  token: string,
  wishUrls: (string | null | undefined)[] = [],
): Promise<InviteShop | null> {
  if (!amazonWishlistOn()) return null;
  const { data, error } = await supabase.rpc("get_invite_shop", { p_token: token });
  if (error || !data) return null;
  const row = data as ShopRow;
  const { tag, earner } = amazonTagFor(row.amazon_tag);
  const picks: AmazonPick[] = (row.picks ?? []).map((p) => ({
    id: p.id,
    asin: p.asin,
    title: p.title,
    price: p.price ?? null,
    category: isPickCategory(p.category) ? p.category : null,
    href: amazonProductHref(p.asin, tag),
  }));
  const links: Record<string, string> = {};
  for (const url of wishUrls) {
    const asin = asinFromStoredUrl(url);
    if (url && asin) links[url] = amazonProductHref(asin, tag);
  }
  return {
    tagged: Boolean(tag),
    tag,
    earner: tag ? earner : null,
    images: amazonImagesOn(),
    picks,
    // Browse links are a convenience for shoppers; only shown when they support the host.
    browse: tag ? AMAZON_CATEGORIES.map((c) => ({ id: c.id, label: c.label, examples: c.examples, href: amazonSearchHref(c.search, c.dept, tag) })) : [],
    links,
    myPrices: row.my_prices ?? {},
    matchPrices: row.match_prices ?? {},
  };
}

/** Product links for a list of stored wish urls (the Santa's view of their match's list). */
export function amazonLinksFor(urls: (string | null | undefined)[], tag: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const url of urls) {
    const asin = asinFromStoredUrl(url);
    if (url && asin) out[url] = amazonProductHref(asin, tag);
  }
  return out;
}
