/**
 * v6.4 shared invite link helpers (safe for client and server).
 * One link per card: /i/<code>. Guests confirm a phone or email; the server
 * matches it against that card's existing guest list (share_confirm).
 */

export type ContactInput =
  | { kind: "email"; value: string }
  | { kind: "phone"; value: string; display: string }
  | { kind: "invalid" };

const EMAIL = /^[^@\s<>"(),;:\\]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

/** Auto-detect phone vs email. Phones: parens, spaces, dots, hyphens, leading +1/1 are fine. */
export function detectContact(raw: string): ContactInput {
  const v = (raw ?? "").trim();
  if (!v) return { kind: "invalid" };
  if (v.includes("@")) return EMAIL.test(v) && v.length <= 320 ? { kind: "email", value: v.toLowerCase() } : { kind: "invalid" };
  if (/[^\d\s().+\-]/.test(v)) return { kind: "invalid" };
  const digits = v.replace(/\D/g, "");
  let us: string | null = null;
  if (digits.length === 10 && /^[2-9]/.test(digits)) us = digits;
  else if (digits.length === 11 && digits.startsWith("1") && /^[2-9]/.test(digits.slice(1))) us = digits.slice(1);
  if (us) return { kind: "phone", value: `+1${us}`, display: `(${us.slice(0, 3)}) ${us.slice(3, 6)}-${us.slice(6)}` };
  if (v.startsWith("+") && digits.length >= 8 && digits.length <= 15) return { kind: "phone", value: `+${digits}`, display: v };
  return { kind: "invalid" };
}

/** "Daniel L." -> "Daniel" (for "Ask Daniel to add me"). */
export function hostFirst(short: string | null | undefined): string {
  return (short ?? "").trim().split(/\s+/)[0] || "the host";
}

/** Who to name when the host has no usable name. */
export function hostLabel(short: string | null | undefined): string {
  return short?.trim() || "your host";
}

export const SHARE_CODE_RE = /^[A-Za-z0-9]{8,16}$/;

/** Link preview bots: don't count them as opens. */
export function isPreviewBot(ua: string | null | undefined): boolean {
  return /bot|crawl|spider|facebookexternalhit|facebot|whatsapp|telegram|slack|discord|skype|linkedin|embedly|preview|google-?inspection|bingpreview|vkshare|pinterest|redditbot|applebot|twitterbot/i.test(ua ?? "");
}

/** "Sun, Dec 20 · 7:30 PM" from a Postgres date and optional time (no time-zone shift). */
export function shareWhen(isoDate: string, time: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate ?? "");
  if (!m) return isoDate ?? "";
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  const date = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const t = /^(\d{1,2}):(\d{2})/.exec(time ?? "");
  if (!t) return date;
  const h = Number(t[1]);
  const min = Number(t[2]);
  const clock = `${h % 12 === 0 ? 12 : h % 12}${min ? `:${String(min).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
  return `${date} · ${clock}`;
}

/**
 * v6.16: a short, type-neutral hint for the link preview: how people can be there.
 * The shared link is generic (the same for everyone), so it never mentions gifts per person,
 * and it never carries the address. Null when the party is in person only.
 */
export function shareFormats(p: { in_person?: boolean | null; virtual?: boolean | null }, phone: boolean): string[] {
  const out: string[] = [];
  if (p.in_person) out.push("In person");
  if (p.virtual) out.push("Video");
  if (p.virtual && phone) out.push("Phone");
  return out;
}

export function shareHint(p: { in_person?: boolean | null; virtual?: boolean | null }, phone: boolean): string | null {
  if (!p.virtual) return null;
  const how = phone ? "video or phone" : "video";
  return p.in_person ? `Come in person or drop in by ${how}.` : `Drop in by ${how}.`;
}

/** The link preview description: "Christmas party · Fri, Dec 25 · 1 PM. Come in person or drop in by video or phone." */
export function shareDescription(i: { title: string; when: string; hint: string | null; giftSentence?: string | null }): string {
  const gift = i.giftSentence ? ` ${i.giftSentence}` : "";
  const tail = i.hint ? ` ${i.hint}${gift}` : `${gift} Tap to see your invitation and RSVP.`;
  return `${i.title} · ${i.when}.${tail}`;
}

/**
 * v6.20: the host's name for the link preview and the shared-link page: the full name the host
 * typed (first and last, "Daniel Lamontagne"), or the short one an older database sends.
 * Null means the page says "You're invited".
 */
export function shareHostName(p: { host_full?: string | null; host_short?: string | null }): string | null {
  return (p.host_full ?? "").trim() || (p.host_short ?? "").trim() || null;
}

/** v6.20: the ways to be there, as big labels for the preview image: "In person", "By video", "By phone". */
export function shareWays(p: { in_person?: boolean | null; virtual?: boolean | null }, phone: boolean): string[] {
  const out: string[] = [];
  if (p.in_person) out.push("In person");
  if (p.virtual) out.push("By video");
  if (p.virtual && phone) out.push("By phone");
  return out;
}

/** v6.20: one plain sentence: "Join in person, by video, or by phone." Null when the party is in person only. */
export function shareJoinSentence(p: { in_person?: boolean | null; virtual?: boolean | null }, phone: boolean): string | null {
  if (!p.virtual) return null;
  const ways = [p.in_person ? "in person" : null, "by video", phone ? "by phone" : null].filter(Boolean) as string[];
  if (ways.length === 1) return "Join " + ways[0] + ".";
  if (ways.length === 2) return "Join " + ways[0] + " or " + ways[1] + ".";
  return "Join " + ways.slice(0, -1).join(", ") + ", or " + ways[ways.length - 1] + ".";
}

/**
 * v6.20: the link preview title (the bold line under the image in Messages):
 * "Daniel Lamontagne invited you · Join in person, by video, or by phone".
 */
export function shareTitle(host: string | null, p: { in_person?: boolean | null; virtual?: boolean | null }, phone: boolean): string {
  const lead = host ? host + " invited you" : "You're invited";
  const join = shareJoinSentence(p, phone);
  return join ? lead + " · " + join.replace(/\.$/, "") : lead;
}

/** v6.20: the link preview description: "Christmas party · Fri, Dec 25 · 1 PM. Join in person, by video, or by phone. Tap to see your invitation and RSVP." */
export function sharePreviewDescription(i: { title: string; when: string; join: string | null; giftSentence?: string | null }): string {
  return [i.title + " · " + i.when + ".", i.join, i.giftSentence, "Tap to see your invitation and RSVP."].filter(Boolean).join(" ");
}

/** Cookie set when a guest arrives through the shared link (value: their invite token), so their RSVP shows as "via invite link". */
export const VIA_COOKIE = "yr_via_link";
