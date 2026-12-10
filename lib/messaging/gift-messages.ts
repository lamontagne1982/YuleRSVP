import { formatBudget } from "@/lib/gift";
import { formatPartyWhen } from "@/lib/format";
import { firstName } from "@/lib/share";
import { hostFirstName, publicHostName } from "@/lib/host-name";
import { inSentence } from "@/lib/email/invitation-email";
import type { WishlistItem } from "@/lib/types";
import { giftName, mailByDate, monthDay } from "@/lib/gift-v2";

export type DueSend = {
  send_id: string;
  kind: "match" | "reminder" | "party_day" | "join_reminder" | "shop_nudge" | "party_morning" | "party_tomorrow";
  channel: "email" | "sms";
  to_email: string | null;
  to_phone: string | null;
  guest_name: string;
  token: string;
  host_name: string | null;
  greeting: string;
  party_date: string;
  party_time: string | null;
  timezone: string;
  gift_budget: number | string | null;
  gift_currency: string;
  gift_note: string | null;
  match_name: string;
  match_wishlist: WishlistItem[];
  /** The match is joining from afar and shared a shipping address (shown on the invite only). */
  match_has_shipping?: boolean;
  title?: string;
  attend_mode?: "in_person" | "virtual" | null;
  virtual_opens_minutes?: number;
  /** v6.6 (migration 009). */
  category?: string | null;
  join_by?: string | null;
  handoff?: "party" | "mail" | "mixed" | null;
  /** v6.7 (migration 010): the host fixed a match after names went out. */
  match_changed?: boolean;
  party_end_time?: string | null;
  /** v6.12 (migration 015): the "party is tomorrow" email. */
  party_address?: string | null;
};

/** "Grandma Rose's", "The Okafors'" */
const possessive = (name: string) => (/s$/i.test(name) ? `${name}'` : `${name}'s`);

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");


function safeHref(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** "the Christmas party", "Maya's 7th birthday", or "Daniel's party" when the card has no title. */
function partyName(s: DueSend): string {
  const host = hostFirstName(s.host_name);
  const title = s.title?.trim();
  return title ? inSentence(title) : host ? `${host}'s party` : "the party";
}

/** Host name to show guests, never an email address. */
export function giftHost(s: DueSend): string | null {
  return publicHostName(s.host_name);
}

/** "Secret Santa" on Christmas cards, "gift exchange" otherwise (v6.6). */
const word = (s: DueSend) => giftName(s.category ?? "christmas", true);

/** v6.6 cards (with a join-by date) say how the gift is handed over. */
function handoffLine(s: DueSend): string | null {
  if (!s.join_by) return null;
  if (s.handoff === "mail") return `Mail your gift by ${monthDay(mailByDate(s.party_date))}.`;
  if (s.handoff === "mixed") return `Gifts are handed over at the party, or mailed by ${monthDay(mailByDate(s.party_date))} if your match is joining online.`;
  return "Gifts are handed over at the party.";
}

/** v6.7: shown when the host fixed a match (someone joined late or dropped out). */
const CHANGED_LINE = "Your match has changed. Someone joined late or dropped out, so the host updated your match. Please shop for the person below instead.";

export function giftSubject(s: DueSend): string {
  const party = partyName(s);
  if (s.kind === "match" && s.match_changed) return `Your ${word(s)} match for ${party} has changed`;
  return s.kind === "match"
    ? `Your ${word(s)} match for ${party}`
    : `${party.charAt(0).toUpperCase()}${party.slice(1)} is coming up: your ${word(s)} gift for ${firstName(s.match_name)}`;
}

export function giftEmailText(s: DueSend, link: string): string {
  const budget = formatBudget(s.gift_budget, s.gift_currency);
  const when = formatPartyWhen(s.party_date, s.party_time);
  const lines = [
    `Hi ${firstName(s.guest_name)},`,
    "",
    s.kind === "match" && s.match_changed ? CHANGED_LINE : "",
    s.kind === "match"
      ? word(s) === "Secret Santa" ? `You're Secret Santa for ${s.match_name}.` : `You're shopping for ${s.match_name} in the gift exchange.`
      : `The party is almost here. You're shopping for ${s.match_name}.`,
    budget ? `Budget: up to ${budget}` : "",
    handoffLine(s) ?? "",
    s.kind !== "match" && s.join_by ? "When you've got it, tap “I've got my gift” on your page and we'll stop reminding you." : "",
    s.gift_note ? `Note from ${giftHost(s) ?? "the host"}: ${s.gift_note}` : "",
    `${partyName(s).charAt(0).toUpperCase()}${partyName(s).slice(1)}: ${when}`,
    "",
    s.match_wishlist.length ? `${possessive(firstName(s.match_name))} wishlist:` : `${firstName(s.match_name)} hasn't added a wishlist yet.`,
    ...s.match_wishlist.map((w) => `  • ${w.label}${w.url ? ` (${w.url})` : ""}`),
    "",
    ...(s.match_has_shipping ? [`${firstName(s.match_name)} is joining from afar and shared a mailing address. You'll find it on your invitation.`, ""] : []),
    `See your match and the full invitation: ${link}`,
    "",
    "Shh, it's a secret. Only you can see who you drew.",
  ];
  return lines.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}

/** Email-safe HTML: tables, inline styles, web-safe fallbacks for Fraunces/Inter. */
export function giftEmailHtml(s: DueSend, link: string, unsubscribeUrl?: string): string {
  const budget = formatBudget(s.gift_budget, s.gift_currency);
  const when = formatPartyWhen(s.party_date, s.party_time);
  const serif = "Fraunces, Georgia, 'Times New Roman', serif";
  const sans = "Inter, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const host = giftHost(s) ? esc(giftHost(s) as string) : "the host";
  const party = esc(partyName(s));
  const heading = s.kind === "match" ? (s.match_changed ? "Your new match" : "You're shopping for") : "The party is almost here. You're shopping for";
  const preheader =
    s.kind === "match" ? `You drew ${s.match_name}. Their wishlist is inside.` : `A reminder about your gift for ${s.match_name}.`;

  const wishRows = s.match_wishlist.length
    ? s.match_wishlist
        .map((w) => {
          const href = safeHref(w.url);
          let host = "";
          if (href) {
            try {
              host = new URL(href).hostname.replace(/^www\./, "");
            } catch {}
          }
          return `<tr><td style="padding:10px 14px;border-top:1px solid #e7dfc9;font:15px/1.4 ${sans};color:#1a3a2a;">
<span style="color:#c9a227;">&#9733;</span>&nbsp; ${esc(w.label)}
${href ? `<a href="${esc(href)}" style="float:right;font:600 12px/1.6 ${sans};color:#7a1f1f;text-decoration:none;">${esc(host)} &rarr;</a>` : ""}
</td></tr>`;
        })
        .join("")
    : `<tr><td style="padding:14px;border-top:1px solid #e7dfc9;font:14px/1.5 ${sans};color:#4a5748;">${esc(firstName(s.match_name))} hasn't added a wishlist yet. Check the invitation closer to the party.</td></tr>`;

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${esc(giftSubject(s))}</title></head>
<body style="margin:0;padding:0;background:#0c1c14;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#0c1c14;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0c1c14;">
<tr><td align="center" style="padding:32px 14px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
    <tr><td align="center" style="padding-bottom:18px;font:600 11px/1 ${sans};letter-spacing:.3em;text-transform:uppercase;color:#e3c976;">${esc(word(s))}</td></tr>
    <tr><td style="background:#f7f1e3;border-radius:22px;padding:6px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #d9c27a;border-radius:18px;">
        <tr><td align="center" style="background:#7a1f1f;border-radius:17px 17px 0 0;padding:34px 24px 30px;">
          <div style="font:600 11px/1 ${sans};letter-spacing:.28em;text-transform:uppercase;color:#e3c976;">${esc(heading)}</div>
          <div style="margin-top:12px;font:600 40px/1.1 ${serif};color:#f7f1e3;">${esc(s.match_name)}</div>
          ${budget || s.gift_note ? `<div style="margin-top:10px;font:14px/1.5 ${sans};color:#f3dede;">${budget ? `Up to ${esc(budget)}` : ""}${budget && s.gift_note ? " &middot; " : ""}${s.gift_note ? esc(s.gift_note) : ""}</div>` : ""}
          ${handoffLine(s) ? `<div style="margin-top:6px;font:14px/1.5 ${sans};color:#f3dede;">${esc(handoffLine(s) as string)}</div>` : ""}
        </td></tr>
        <tr><td style="padding:26px 24px 8px;font:15px/1.6 ${sans};color:#1a3a2a;">
          Hi ${esc(firstName(s.guest_name))},<br>
          ${s.kind === "match" && s.match_changed ? `<strong>${esc(CHANGED_LINE)}</strong><br><br>` : ""}${
            s.kind === "match"
              ? word(s) === "Secret Santa"
                ? `Names have been drawn for ${party}, and you're Secret Santa for <strong>${esc(s.match_name)}</strong>. Keep it under your hat!`
                : `Names have been drawn for ${party}, and you're shopping for <strong>${esc(s.match_name)}</strong>. Keep it under your hat!`
              : `${party.charAt(0).toUpperCase()}${party.slice(1)} is coming up. Here&rsquo;s a quick look at <strong>${esc(possessive(firstName(s.match_name)))}</strong> wishlist, in case you still need a gift.`
          }
        </td></tr>
        <tr><td style="padding:14px 24px 4px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbf8f1;border:1px solid #e7dfc9;border-radius:14px;">
            <tr><td style="padding:12px 14px 10px;font:600 11px/1 ${sans};letter-spacing:.2em;text-transform:uppercase;color:#4a5748;">${esc(possessive(firstName(s.match_name)))} wishlist</td></tr>
            ${wishRows}
          </table>
        </td></tr>
        ${s.match_has_shipping ? `<tr><td style="padding:14px 24px 0;font:14px/1.5 ${sans};color:#1a3a2a;">&#9993;&nbsp; ${esc(firstName(s.match_name))} is joining from afar and shared a mailing address. It&rsquo;s on your invitation, visible only to you.</td></tr>` : ""}
        <tr><td align="center" style="padding:26px 24px 8px;">
          <a href="${esc(link)}" style="display:inline-block;background:#1a3a2a;color:#f7f1e3;font:600 15px/1 ${sans};text-decoration:none;padding:15px 26px;border-radius:999px;">Open your invitation</a>
        </td></tr>
        <tr><td align="center" style="padding:6px 24px 28px;font:13px/1.5 ${sans};color:#4a5748;">
          ${esc(when)}<br><span style="color:#8a8f7f;">Only you can see who you drew.</span>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding-top:18px;font:12px/1.5 ${sans};color:#7e9486;">Sent by ${host} via YuleRSVP. You&rsquo;re receiving this because you joined the ${esc(word(s))}.${unsubscribeUrl ? `<br><a href="${esc(unsubscribeUrl)}" style="color:#7e9486;">Unsubscribe from YuleRSVP emails</a>` : ""}</td></tr>
  </table>
</td></tr></table>
</body></html>`;
}
