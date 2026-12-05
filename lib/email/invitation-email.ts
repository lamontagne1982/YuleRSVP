import { formatPartyDate, formatPartyTime, formatPartyWhen } from "@/lib/format";
import { formatZonedTime, partyWindow, timeZoneAbbreviation, timeZoneCity } from "@/lib/party-time";
import { categoryOf, designOf, occasionHeadline } from "@/lib/occasions";
import { firstName } from "@/lib/share";
import type { Card } from "@/lib/types";

/**
 * Invitation email (HTML + plain text). Table layout with inline styles so it
 * renders in Gmail, Apple Mail and Outlook. The only image is the card art,
 * served from the site's own public URL (public/email/*.jpg).
 */

export type InvitationEmailInput = {
  card: Pick<
    Card,
    "title" | "design" | "greeting" | "party_address" | "party_date" | "party_time" | "party_end_time" | "timezone" | "special_instructions"
  > &
    Partial<Pick<Card, "in_person" | "live_room_enabled" | "virtual_opens_minutes" | "category" | "honoree_name" | "honoree_age">>;
  /** What this guest's invite type allows (null = everything the card offers). */
  access?: { in_person: boolean; virtual: boolean; sees_address: boolean; note: string | null } | null;
  /** One-click unsubscribe page for this guest. */
  unsubscribeUrl?: string | null;
  recipientName: string;
  hostName: string | null;
  /** Absolute https URL of the guest's private invite. */
  inviteUrl: string;
  /** Absolute site origin, for the header art. */
  siteUrl: string;
  /** Whether replies reach the host (reply-to set). */
  repliesGoToHost: boolean;
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const lines = (s: string) => esc(s.trim()).replace(/\r?\n/g, "<br>");

/**
 * { date: "Sunday, December 20, 2026", time: "6:00 PM – 10:00 PM EST", when: both joined, zone: "New York time" }.
 * Uses formatPartyWhen plus the card's own time zone.
 */
export function partyWhenLabel(card: InvitationEmailInput["card"]) {
  const date = formatPartyDate(card.party_date);
  const zone = `${timeZoneCity(card.timezone)} time`;
  const window = partyWindow(card);
  if (!window || !card.party_time) return { date, time: null, when: formatPartyWhen(card.party_date, card.party_time), zone };
  const end = card.party_end_time ? ` – ${formatZonedTime(window.endsAt, card.timezone, window.startsAt)}` : "";
  const time = `${formatPartyTime(card.party_time)}${end} ${timeZoneAbbreviation(card.timezone, window.startsAt)}`;
  return { date, time, when: `${formatPartyWhen(card.party_date, card.party_time)}${end} ${timeZoneAbbreviation(card.timezone, window.startsAt)}`, zone };
}

export function invitationSubject(input: Pick<InvitationEmailInput, "hostName" | "card">): string {
  const headline = occasionHeadline(input.card.category ?? "christmas", input.card.honoree_name, input.card.honoree_age);
  const title = headline ?? (input.card.title.trim() || "a party");
  return input.hostName ? `${firstName(input.hostName)} invited you to ${title}` : `You're invited: ${title}`;
}

/**
 * In person / virtual lines for the email: the card's formats limited by the
 * guest's invite type. The address is left out entirely unless the type may see it.
 */
function formatLines(input: Pick<InvitationEmailInput, "card" | "access">) {
  const { card, access } = input;
  const partyInPerson = card.in_person ?? true;
  const inPerson = partyInPerson && (access?.in_person ?? true);
  const virtual = card.live_room_enabled === true && (access?.virtual ?? true);
  const seesAddress = partyInPerson && (access?.sees_address ?? true) && card.party_address.trim().length > 0;
  return {
    inPerson,
    seesAddress,
    virtual,
    virtualOnlyGuest: virtual && !inPerson,
    virtualText: inPerson
      ? "Can't make it in person? Join the virtual gathering by video. Choose “Joining virtually” when you RSVP."
      : partyInPerson
        ? "You're invited to join by video. A private room just for this gathering. RSVP to save your seat."
        : "Online. A private video room just for this gathering. RSVP to save your seat.",
    note: access?.note?.trim() || null,
  };
}

/** Email art file for a design: public/email/<design-with-dashes>.jpg. */
export function emailArtPath(design: string): string {
  return `/email/${designOf(design).id.replace(/_/g, "-")}.jpg`;
}

function mapsHref(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.replace(/\s+/g, " ").trim())}`;
}

export function invitationEmailText(input: InvitationEmailInput): string {
  const { card } = input;
  const { when, zone } = partyWhenLabel(card);
  const host = input.hostName?.trim() || "Your host";
  const fmt = formatLines(input);
  return [
    `Dear ${firstName(input.recipientName)},`,
    "",
    `${host} invited you to ${card.title}.`,
    "",
    card.greeting.trim(),
    "",
    `WHEN   ${when} (${zone})`,
    ...(fmt.seesAddress ? [`WHERE  ${card.party_address.trim().replace(/\r?\n/g, ", ")}`] : []),
    ...(fmt.virtual ? [`${fmt.seesAddress ? "ONLINE" : "WHERE "} ${fmt.virtualText}`] : []),
    ...(fmt.note ? [`FOR YOU ${fmt.note}`] : []),
    ...(card.special_instructions?.trim() ? [`NOTE   ${card.special_instructions.trim()}`] : []),
    "",
    "Open your invitation and RSVP:",
    input.inviteUrl,
    "",
    "This link is just for you. Please don't forward it.",
    input.repliesGoToHost ? `Reply to this email to reach ${host}.` : "",
    "",
    "Sent with YuleRSVP",
    ...(input.unsubscribeUrl ? [`Don't want emails from YuleRSVP? ${input.unsubscribeUrl}`] : []),
  ]
    .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
    .join("\n")
    .trim();
}

export function invitationEmailHtml(input: InvitationEmailInput): string {
  const { card } = input;
  const { date, time, zone } = partyWhenLabel(card);
  const serif = "Fraunces, Georgia, 'Times New Roman', serif";
  const sans = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const host = input.hostName?.trim() ? esc(input.hostName.trim()) : "Your host";
  const art = `${input.siteUrl}${emailArtPath(card.design)}`;
  const artAlt = `${designOf(card.design).label} card`;
  const cat = categoryOf(card.category);
  const headline = occasionHeadline(cat.id, card.honoree_name, card.honoree_age);
  const preheader = `${input.hostName?.trim() || "You're"} ${input.hostName?.trim() ? "invited you" : "invited"} to ${card.title}, ${formatPartyWhen(card.party_date, card.party_time)}. Tap to RSVP.`;
  const url = esc(input.inviteUrl);
  const fmt = formatLines(input);

  const label = (text: string) =>
    `<div style="font:600 10px/1 ${sans};letter-spacing:.22em;text-transform:uppercase;color:#8a6d1f;padding-bottom:6px;">${text}</div>`;
  const icon = (glyph: string) =>
    `<td width="40" valign="top" style="padding-top:2px;"><div style="width:32px;height:32px;border-radius:10px;background:#efe6cf;text-align:center;font:16px/32px ${sans};color:#7a1f1f;">${glyph}</div></td>`;
  const row = (glyph: string, title: string, body: string, first = false) => `
          <tr><td style="padding:${first ? "4px" : "16px"} 0 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
              ${icon(glyph)}
              <td valign="top" style="padding-left:12px;">${label(title)}${body}</td>
            </tr></table>
          </td></tr>`;

  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<meta name="x-apple-disable-message-reformatting">
<title>${esc(invitationSubject(input))}</title>
<style>
  @media (max-width: 520px) {
    .px { padding-left: 22px !important; padding-right: 22px !important; }
    .greet { font-size: 26px !important; }
    .btn a { display: block !important; }
  }
  a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }
</style>
</head>
<body style="margin:0;padding:0;background:#0c1c14;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#0c1c14;">${esc(preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0c1c14;background-image:radial-gradient(120% 60% at 50% 0%,#1d4030 0%,#0c1c14 70%);">
<tr><td align="center" style="padding:36px 12px 28px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
    <tr><td align="center" style="padding-bottom:18px;font:600 11px/1 ${sans};letter-spacing:.34em;text-transform:uppercase;color:#e3c976;">&#10022;&nbsp; ${headline ? esc(headline) : "You&rsquo;re invited"} &nbsp;&#10022;</td></tr>
    <tr><td style="background:#f7f1e3;border-radius:24px;padding:6px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #d9c27a;border-radius:19px;background:#fbf7ec;">
        <tr><td style="padding:6px 6px 0;">
          <img src="${esc(art)}" width="536" alt="${esc(artAlt)}" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:15px;background:#12261c;color:#e3c976;font:14px ${sans};">
        </td></tr>
        <tr><td class="px" align="center" style="padding:28px 40px 4px;">
          <div style="font:15px/1.5 ${sans};color:#4a5748;">Dear ${esc(firstName(input.recipientName))},</div>
          <div class="greet" style="margin-top:10px;font:600 30px/1.2 ${serif};color:#12261c;">${lines(card.greeting)}</div>
          <div style="margin-top:12px;font:14px/1.5 ${sans};color:#4a5748;">${host} would love for you to come to <strong style="color:#12261c;">${esc(card.title)}</strong>.</div>
        </td></tr>
        <tr><td align="center" style="padding:20px 40px 8px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td width="70" style="border-top:1px solid #d9c27a;font-size:0;line-height:0;">&nbsp;</td>
            <td style="padding:0 10px;font:12px/1 ${sans};color:#c9a227;">&#10022;</td>
            <td width="70" style="border-top:1px solid #d9c27a;font-size:0;line-height:0;">&nbsp;</td>
          </tr></table>
        </td></tr>
        <tr><td class="px" style="padding:12px 40px 4px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${row("&#9719;", "When", `<div style="font:600 16px/1.4 ${sans};color:#12261c;">${esc(date)}</div>${time ? `<div style="font:600 16px/1.4 ${sans};color:#12261c;">${esc(time)}</div>` : ""}<div style="font:13px/1.5 ${sans};color:#6b7568;">${esc(zone)}</div>`, true)}
${fmt.seesAddress ? row("&#8962;", "Where", `<div style="font:600 16px/1.4 ${sans};color:#12261c;">${lines(card.party_address)}</div><a href="${esc(mapsHref(card.party_address))}" style="font:600 13px/1.8 ${sans};color:#7a1f1f;text-decoration:none;">Open in Maps &rarr;</a>`) : ""}
${fmt.virtual ? row("&#9673;", fmt.inPerson ? "Near or far" : "Where", `<div style="font:600 16px/1.4 ${sans};color:#12261c;">${fmt.inPerson ? "Join in person or virtually" : fmt.virtualOnlyGuest && (card.in_person ?? true) ? "Your invitation is for the virtual gathering" : "A virtual gathering"}</div><div style="font:14px/1.5 ${sans};color:#4a5748;">${esc(fmt.virtualText)}</div>`) : ""}
${fmt.note ? row("&#9733;", "Just for you", `<div style="font:15px/1.5 ${sans};color:#12261c;">${lines(fmt.note)}</div>`) : ""}
${card.special_instructions?.trim() ? row("&#10052;&#xFE0E;", "Good to know", `<div style="font:15px/1.5 ${sans};color:#12261c;">${lines(card.special_instructions)}</div>`) : ""}
          </table>
        </td></tr>
        <tr><td class="px btn" align="center" style="padding:30px 40px 6px;">
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;"><tr>
            <td align="center" bgcolor="#7a1f1f" style="border-radius:999px;background:#7a1f1f;box-shadow:0 8px 20px rgba(122,31,31,.28);">
              <a href="${url}" target="_blank" style="display:inline-block;padding:18px 40px;font:600 17px/1 ${sans};color:#fbf7ec;text-decoration:none;border-radius:999px;letter-spacing:.01em;">Open your invitation &rarr;</a>
            </td>
          </tr></table>
        </td></tr>
        <tr><td class="px" align="center" style="padding:10px 40px 30px;font:13px/1.5 ${sans};color:#6b7568;">
          RSVP takes a few seconds, and you can change your answer anytime.
        </td></tr>
        <tr><td class="px" style="padding:0 40px 28px;">
          <div style="border-top:1px solid #eadfc4;padding-top:16px;font:12px/1.6 ${sans};color:#8a8f7f;text-align:center;">
            Button not working? Open this link:<br>
            <a href="${url}" style="color:#7a1f1f;word-break:break-all;">${url}</a>
          </div>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:20px 18px 0;font:12px/1.6 ${sans};color:#8fa597;">
      This invitation link is just for you. Please don&rsquo;t forward it.${input.repliesGoToHost ? `<br>Reply to this email to reach ${host}.` : ""}
      ${input.unsubscribeUrl ? `<br><a href="${esc(input.unsubscribeUrl)}" style="color:#8fa597;text-decoration:underline;">Unsubscribe</a> &middot; <a href="${esc(input.siteUrl)}/privacy" style="color:#8fa597;text-decoration:underline;">Privacy</a>` : ""}
    </td></tr>
    <tr><td align="center" style="padding:14px 0 0;font:600 12px/1 ${serif};color:#e3c976;letter-spacing:.04em;">Yule<span style="font:600 9px/1 ${sans};letter-spacing:.2em;">RSVP</span></td></tr>
  </table>
</td></tr></table>
</body></html>`;
}
