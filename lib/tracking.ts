/**
 * v6.24: gift tracking, with free carrier pages only (no paid tracking service).
 * Paste a tracking number or a tracking link; we work out the carrier and the link to open.
 * Amazon numbers (TBA…) have no public page, so for Amazon we ask for the "Share tracking" link.
 */
export type Carrier = "amazon" | "ups" | "usps" | "fedex" | "dhl" | "other";

export type Tracking = { carrier: Carrier; url: string; number: string | null };

export const CARRIER_NAMES: Record<Carrier, string> = {
  amazon: "Amazon",
  ups: "UPS",
  usps: "USPS",
  fedex: "FedEx",
  dhl: "DHL",
  other: "Carrier",
};

const AMAZON_HOSTS = /(^|\.)amazon\.(com|ca|co\.uk|de|fr|it|es|co\.jp|in|com\.au|com\.mx|nl|se|pl|com\.br|sg|ae|sa|com\.tr|eg|com\.be)$/;

export function detectTracking(raw: string): Tracking | { error: string } {
  const value = raw.trim();
  if (!value) return { error: "Paste a tracking number or a tracking link." };
  if (/^https?:\/\//i.test(value)) {
    let u: URL;
    try {
      u = new URL(value);
    } catch {
      return { error: "That link doesn't look right." };
    }
    if (u.protocol !== "https:") return { error: "Use the https:// link from the carrier." };
    if (value.length > 500) return { error: "That link is too long." };
    const host = u.hostname.toLowerCase();
    if (AMAZON_HOSTS.test(host) || host === "a.co" || host === "amzn.to") return { carrier: "amazon", url: u.toString(), number: null };
    if (host.endsWith("ups.com")) return { carrier: "ups", url: u.toString(), number: null };
    if (host.endsWith("usps.com")) return { carrier: "usps", url: u.toString(), number: null };
    if (host.endsWith("fedex.com")) return { carrier: "fedex", url: u.toString(), number: null };
    if (host.endsWith("dhl.com")) return { carrier: "dhl", url: u.toString(), number: null };
    return { carrier: "other", url: u.toString(), number: null };
  }
  const n = value.replace(/[\s-]/g, "").toUpperCase();
  if (!/^[A-Z0-9]{6,40}$/.test(n)) return { error: "That doesn't look like a tracking number. Paste the number or the link from the shipping email." };
  if (/^TBA\d{9,15}$/.test(n)) return { error: "That's an Amazon number. On Amazon, open the order, tap Track package, then Share tracking, and paste that link here." };
  if (/^1Z[0-9A-Z]{16}$/.test(n)) return { carrier: "ups", url: "https://www.ups.com/track?tracknum=" + n, number: n };
  if (/^(9[1-5]\d{18,20}|[A-Z]{2}\d{9}US|420\d{27,31})$/.test(n)) return { carrier: "usps", url: "https://tools.usps.com/go/TrackConfirmAction?tLabels=" + n, number: n };
  if (/^(\d{12}|\d{15}|\d{20}|\d{22})$/.test(n)) return { carrier: "fedex", url: "https://www.fedex.com/fedextrack/?trknbr=" + n, number: n };
  if (/^\d{10,11}$/.test(n) || /^JD\d{18}$/.test(n)) return { carrier: "dhl", url: "https://www.dhl.com/us-en/home/tracking/tracking-express.html?tracking-id=" + n, number: n };
  return { error: "We couldn't tell which carrier that is. Paste the tracking link from the shipping email instead." };
}
