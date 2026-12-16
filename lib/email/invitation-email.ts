import { formatPartyDate, formatPartyTime, formatPartyWhen } from "@/lib/format";
import { hostFirstName, NEUTRAL_HOST } from "@/lib/host-name";
import { formatZonedTime, partyWindow, timeZoneAbbreviation, timeZoneCity } from "@/lib/party-time";
import { categoryOf, designOf, occasionHeadline, type CategoryId } from "@/lib/occasions";
import { firstName } from "@/lib/share";
import { inSentence } from "@/lib/grammar";
import { opensAtLabel } from "@/lib/moments";

export { inSentence };
import type { Card } from "@/lib/types";
import { longDay, shortDay } from "@/lib/gift-v2";
import { richHtml, richPlain } from "@/lib/rich-text";

/**
 * Invitation email (HTML + plain text).
 *
 * HTML is one centered table with inline styles, a bulletproof button (VML for
 * Outlook), a preheader, and a small prefers-color-scheme block for Apple Mail
 * and Outlook.com dark mode. Gmail and others get light colors that survive
 * their own automatic dark mode. The only image is the card art, served from the
 * site's public URL (public/email/*.jpg). No raw URL is printed in the HTML:
 * the link lives behind the button and a short "Button not working?" fallback.
 */

export type InvitationEmailInput = {
  card: Pick<
    Card,
    "title" | "design" | "greeting" | "party_address" | "party_date" | "party_time" | "party_end_time" | "timezone" | "special_instructions"
  > &
    Partial<Pick<Card, "in_person" | "live_room_enabled" | "virtual_opens_minutes" | "category" | "honoree_name" | "honoree_age" | "message_format">>;
  /** What this guest's invite type allows (null = everything the card offers). */
  access?: { in_person: boolean; virtual: boolean; sees_address: boolean; note: string | null } | null;
  /** One-click unsubscribe page for this guest. */
  unsubscribeUrl?: string | null;
  recipientName: string;
  /** The host's display name, or null when they have none (a neutral phrase is used; never an email). */
  hostName: string | null;
  /** Absolute https URL of the guest's private invite. */
  inviteUrl: string;
  /** Absolute site origin, for the header art. */
  siteUrl: string;
  /** Whether replies reach the host (reply-to set). */
  repliesGoToHost: boolean;
  /** v6.9: "Prefer the phone? Call … and enter …" when dial-in is set up (emails only, never texts). */
  phoneLine?: string | null;
  /** v6.16: "The plan: The toast, about 3:30 PM · Gift exchange, about 4:00 PM." for guests who can join by video. */
  momentsLine?: string | null;
  /** v6.6: an open gift exchange this guest can join (never in texts). */
  gift?: { word: string; joinBy: string; budget: string | null } | null;
};

/** "Join the Secret Santa by Friday, December 11 (spending limit $30)." */
export function giftJoinLine(gift: NonNullable<InvitationEmailInput["gift"]>): string {
  return `Join the ${gift.word === "Secret Santa" ? "Secret Santa" : "gift exchange"} by ${longDay(gift.joinBy)}${gift.budget ? ` (spending limit ${gift.budget})` : ""}.`;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const lines = (s: string) => esc(s.trim()).replace(/\r?\n/g, "<br>");

/* ------------------------------------------------------------------------- */
/* Grammar: how the event is named inside a sentence                          */
/* ------------------------------------------------------------------------- */

/** The event's name for a guest: the birthday headline when a birthday has an honoree, otherwise the card title. */
export function eventTitle(card: Pick<InvitationEmailInput["card"], "title" | "category" | "honoree_name" | "honoree_age">): string {
  const cat = card.category ?? "christmas";
  const hasHonoree = Boolean(card.honoree_name?.trim()) || card.honoree_age != null;
  const headline = hasHonoree ? occasionHeadline(cat, card.honoree_name, card.honoree_age) : null;
  return headline ?? (card.title.trim() || "a party");
}

/** "Hi Sam," ; "Hi there," for group names like "The Okafors". */
export function greetingName(recipientName: string): string {
  const n = firstName(recipientName);
  return /^the\s/i.test(n) ? "there" : n;
}

function hostLabel(hostName: string | null): { who: string; known: boolean } {
  const first = hostFirstName(hostName);
  return first ? { who: first, known: true } : { who: NEUTRAL_HOST, known: false };
}

/** "Daniel invited you to the Christmas party" (never an email address; neutral phrase when unnamed). */
export function invitationSentence(input: Pick<InvitationEmailInput, "hostName" | "card">): string {
  const { who } = hostLabel(input.hostName);
  return `${who} invited you to ${inSentence(eventTitle(input.card))}`;
}

export function invitationSubject(input: Pick<InvitationEmailInput, "hostName" | "card">): string {
  const { known } = hostLabel(input.hostName);
  return known ? invitationSentence(input) : `You're invited to ${inSentence(eventTitle(input.card))}`;
}

/**
 * { date: "Sunday, December 20, 2026", time: "6:00 PM – 10:00 PM EST", when: both joined, zone: "New York time" }.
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

/**
 * What this guest is invited to: the card's formats limited by their invite type.
 * The address is left out entirely unless the type may see it.
 */
function formatLines(input: Pick<InvitationEmailInput, "card" | "access">) {
  const { card, access } = input;
  const partyInPerson = card.in_person ?? true;
  const inPerson = partyInPerson && (access?.in_person ?? true);
  const virtual = card.live_room_enabled === true && (access?.virtual ?? true);
  const seesAddress = partyInPerson && (access?.sees_address ?? true) && card.party_address.trim().length > 0;
  const opens = card.virtual_opens_minutes ?? 30;
  const opensAt = opensAtLabel(opens, card.party_time);
  const opensText = opensAt ? `The video room opens at ${opensAt}.` : opens > 0 ? `The room opens ${opens} minutes early.` : "The room opens when the party starts.";

  let attend: string;
  if (inPerson && virtual) attend = "You're invited in person. If you can't make the trip, you can join by video instead.";
  else if (inPerson) attend = "You're invited to join in person.";
  else if (virtual && partyInPerson) attend = "You're invited to join by video. The host is gathering in person, so your invitation is for the video room.";
  else if (virtual) attend = "You're invited to join by video. No travel needed.";
  else attend = "";

  return {
    inPerson,
    virtual,
    seesAddress,
    virtualOnlyGuest: virtual && !inPerson,
    attend,
    where: seesAddress ? card.party_address.trim().replace(/\r?\n/g, "\n") : null,
    online: virtual ? `A private video room just for this party. ${opensText} Open your invitation to RSVP and find the join button.` : null,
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

/* ------------------------------------------------------------------------- */
/* Palettes (email-safe solid colors per category)                            */
/* ------------------------------------------------------------------------- */

type Palette = { outer: string; band: string; eyebrow: string; button: string; accent: string; tile: string };
const PALETTES: Partial<Record<CategoryId, Palette>> = {
  christmas: { outer: "#0f2a1d", band: "#173527", eyebrow: "#e3c976", button: "#9b2c2c", accent: "#9b2c2c", tile: "#f3ecd8" },
  birthday: { outer: "#f3c4d6", band: "#e9a3bf", eyebrow: "#7a1f45", button: "#b82a62", accent: "#b82a62", tile: "#fbe9f0" },
  new_year: { outer: "#151834", band: "#232650", eyebrow: "#e3c976", button: "#1f2350", accent: "#8a6a1c", tile: "#f1ecdc" },
  hanukkah: { outer: "#17325c", band: "#1f4a86", eyebrow: "#dbe8fb", button: "#1f4e96", accent: "#1f4e96", tile: "#e8eff9" },
  thanksgiving: { outer: "#e6b98b", band: "#c9875a", eyebrow: "#4a2410", button: "#9a4a1a", accent: "#9a4a1a", tile: "#f8ead9" },
  reunion: { outer: "#16251b", band: "#2d4a35", eyebrow: "#e3c976", button: "#9a4a22", accent: "#9a4a22", tile: "#f6ecd6" },
  easter: { outer: "#e9f1dc", band: "#cfe0b7", eyebrow: "#4b6a3a", button: "#6f8f4e", accent: "#8a6bb8", tile: "#fbf7ee" },
  general: { outer: "#ece2c9", band: "#d9ccaa", eyebrow: "#2f5a49", button: "#2f5a49", accent: "#2f5a49", tile: "#f3ecd8" },
  ramadan: { outer: "#05281f", band: "#0b3d2e", eyebrow: "#f3d27a", button: "#0f5a43", accent: "#b8892a", tile: "#f7f3e6" },
  eid_fitr: { outer: "#06301f", band: "#0d4a38", eyebrow: "#f6dc8a", button: "#0f5a43", accent: "#b8892a", tile: "#fbf7ea" },
  eid_adha: { outer: "#052628", band: "#0b3d40", eyebrow: "#f6dc8a", button: "#0f5a43", accent: "#b8892a", tile: "#fbf7ea" },
};

/** v6.22: kinds added in v6.22 take their email colors from their card theme (solid colors only). */
function paletteFor(cat: ReturnType<typeof categoryOf>): Palette {
  const known = PALETTES[cat.id];
  if (known) return known;
  const t = cat.theme;
  return { outer: t.panel, band: t.seal, eyebrow: t.panelLabel, button: t.seal, accent: t.accent, tile: t.envelope };
}

/* ------------------------------------------------------------------------- */
/* Plain text                                                                 */
/* ------------------------------------------------------------------------- */

export function invitationEmailText(input: InvitationEmailInput): string {
  const { card } = input;
  const { when, zone } = partyWhenLabel(card);
  const { who, known } = hostLabel(input.hostName);
  const fmt = formatLines(input);
  const greeting = card.greeting.trim();
  return [
    `Hi ${greetingName(input.recipientName)},`,
    "",
    `${invitationSentence(input)}.`,
    ...(fmt.attend ? ["", fmt.attend] : []),
    ...(greeting ? ["", known ? `A note from ${who}:` : "A note for you:", `"${greeting}"`] : []),
    "",
    `When:  ${when} (${zone})`,
    ...(fmt.where ? [`Where: ${fmt.where.replace(/\n/g, ", ")}`] : []),
    ...(fmt.online ? [`${fmt.where ? "Video:" : "Where:"} ${fmt.virtualOnlyGuest ? "By video. " : ""}${fmt.online}`] : []),
    ...(fmt.online && input.phoneLine ? [`Phone: ${input.phoneLine}`] : []),
    ...(fmt.online && input.momentsLine ? [input.momentsLine] : []),
    ...(fmt.note ? [`For you: ${fmt.note}`] : []),
    ...(card.special_instructions?.trim() ? [`Good to know: ${richPlain(card.special_instructions.trim(), card.message_format === "basic" ? "basic" : "plain")}`] : []),
    ...(input.gift ? ["", `${input.gift.word}: ${giftJoinLine(input.gift)}`] : []),
    "",
    input.gift ? "Open your invitation to RSVP and join:" : "Open your invitation and RSVP:",
    input.inviteUrl,
    "",
    "This link is just for you, so please don't forward it.",
    input.repliesGoToHost ? `Questions? Reply to this email${known ? ` and it goes to ${who}` : " to reach the host"}.` : "",
    "",
    known ? `Sent by ${who} via YuleRSVP.` : "Sent via YuleRSVP.",
    ...(input.unsubscribeUrl ? [`Don't want emails from YuleRSVP? Unsubscribe: ${input.unsubscribeUrl}`] : []),
  ]
    .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
    .join("\n")
    .trim();
}

/* ------------------------------------------------------------------------- */
/* HTML                                                                       */
/* ------------------------------------------------------------------------- */

export function invitationEmailHtml(input: InvitationEmailInput): string {
  const { card } = input;
  const { date, time, zone } = partyWhenLabel(card);
  const serif = "Georgia, 'Times New Roman', serif";
  const sans = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const cat = categoryOf(card.category);
  const pal = paletteFor(cat);
  const { who, known } = hostLabel(input.hostName);
  const sentence = invitationSentence(input);
  const title = eventTitle(card);
  const art = `${input.siteUrl}${emailArtPath(card.design)}`;
  const artAlt = `${designOf(card.design).label} invitation art`;
  const url = esc(input.inviteUrl);
  const fmt = formatLines(input);
  const greeting = card.greeting.trim();
  // v6.24: the note for guests keeps its formatting (bold, italic, lists, links), escaped by lib/rich-text.
  const goodToKnow = [fmt.note ? lines(fmt.note) : null, card.special_instructions?.trim() ? richHtml(card.special_instructions.trim(), card.message_format === "basic" ? "basic" : "plain", pal.accent) : null].filter((v): v is string => Boolean(v));
  const preheader = input.gift
    ? `${sentence}, ${formatPartyWhen(card.party_date, card.party_time)}. Join the ${input.gift.word === "Secret Santa" ? "Secret Santa" : "gift exchange"} by ${shortDay(input.gift.joinBy)}.`
    : `${sentence}, ${formatPartyWhen(card.party_date, card.party_time)}. Tap to RSVP.`;
  const eyebrow = cat.id === "birthday" ? "You&rsquo;re invited to a birthday" : cat.eyebrow === "You're invited" ? "You&rsquo;re invited" : esc(cat.eyebrow);

  const detail = (label: string, body: string) => `
        <tr><td style="padding:0 0 12px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td class="tile" bgcolor="${pal.tile}" style="background:${pal.tile};border-radius:12px;border-left:4px solid ${pal.accent};padding:14px 16px;">
              <div class="t3" style="font:700 11px/1 ${sans};letter-spacing:.16em;text-transform:uppercase;color:${pal.accent};padding-bottom:7px;">${label}</div>
              ${body}
            </td>
          </tr></table>
        </td></tr>`;
  const val = (html: string) => `<div class="t1" style="font:600 16px/1.45 ${sans};color:#1d2b22;">${html}</div>`;
  const small = (html: string) => `<div class="t2" style="font:14px/1.5 ${sans};color:#55625a;padding-top:3px;">${html}</div>`;

  const whenBody = val(esc(date)) + (time ? val(esc(time)) : "") + small(esc(zone));
  const whereBody = fmt.where
    ? val(lines(fmt.where)) + small(`<a class="lnk" href="${esc(mapsHref(fmt.where))}" style="color:${pal.accent};">Open in Maps</a>`)
    : "";
  const onlineBody = fmt.online
    ? (fmt.virtualOnlyGuest ? val("By video") : val("Also by video")) + small(esc(fmt.online)) + (input.phoneLine ? small(esc(input.phoneLine)) : "") + (input.momentsLine ? small(esc(input.momentsLine)) : "")
    : "";

  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<meta name="x-apple-disable-message-reformatting">
<title>${esc(invitationSubject(input))}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  body { margin:0; padding:0; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
  table { border-collapse:collapse; mso-table-lspace:0; mso-table-rspace:0; }
  img { -ms-interpolation-mode:bicubic; }
  a[x-apple-data-detectors] { color:inherit !important; text-decoration:none !important; }
  @media (max-width: 620px) {
    .wrap { padding-left:10px !important; padding-right:10px !important; }
    .px { padding-left:22px !important; padding-right:22px !important; }
    .title { font-size:28px !important; }
    .cta a { display:block !important; }
  }
  @media (prefers-color-scheme: dark) {
    .card { background:#1b2720 !important; }
    .tile { background:#26362c !important; }
    .t1 { color:#f3ecd8 !important; }
    .t2 { color:#c4cfc2 !important; }
    .t3 { color:#e3c976 !important; }
    .rule { border-color:#3b4a40 !important; }
    .lnk { color:#e3c976 !important; }
    .foot, .foot a { color:#b5c1b3 !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${pal.outer};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${pal.outer}" style="background:${pal.outer};">
<tr><td align="center" class="wrap" style="padding:28px 16px 32px;">
  <!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
    <tr><td align="center" style="padding:0 0 16px;font:700 11px/1 ${sans};letter-spacing:.3em;text-transform:uppercase;color:${pal.eyebrow};">${eyebrow}</td></tr>
    <tr><td class="card" bgcolor="#fbf7ec" style="background:#fbf7ec;border-radius:22px;overflow:hidden;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td bgcolor="${pal.band}" style="background:${pal.band};border-radius:22px 22px 0 0;">
          <img src="${esc(art)}" width="600" alt="${esc(artAlt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:22px 22px 0 0;color:${pal.eyebrow};font:14px ${sans};">
        </td></tr>
        <tr><td class="px" align="center" style="padding:30px 40px 6px;">
          <div class="t2" style="font:15px/1.5 ${sans};color:#55625a;">Hi ${esc(greetingName(input.recipientName))},</div>
          <div class="t2" style="padding-top:4px;font:16px/1.5 ${sans};color:#55625a;">${esc(who)} invited you to</div>
          <div class="title t1" style="padding-top:8px;font:700 32px/1.2 ${serif};color:#1d2b22;">${esc(title)}</div>
        </td></tr>
        ${
          fmt.attend
            ? `<tr><td class="px" align="center" style="padding:14px 40px 4px;"><div class="t1" style="font:600 15px/1.5 ${sans};color:#1d2b22;">${esc(fmt.attend)}</div></td></tr>`
            : ""
        }
        ${
          greeting
            ? `<tr><td class="px" style="padding:22px 40px 6px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td class="rule" style="border-top:1px solid #dccf9f;border-bottom:1px solid #dccf9f;padding:18px 6px;" align="center">
              <div class="t3" style="font:700 11px/1 ${sans};letter-spacing:.16em;text-transform:uppercase;color:${pal.accent};padding-bottom:10px;">${known ? `A note from ${esc(who)}` : "A note for you"}</div>
              <div class="t1" style="font:italic 19px/1.5 ${serif};color:#1d2b22;">&ldquo;${lines(greeting)}&rdquo;</div>
            </td>
          </tr></table>
        </td></tr>`
            : ""
        }
        <tr><td class="px" style="padding:22px 40px 4px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${detail("When", whenBody)}
${fmt.where ? detail("Where", whereBody) : ""}
${fmt.online ? detail(fmt.where ? "Online" : "Where", onlineBody) : ""}
${input.gift ? detail(esc(input.gift.word), val(esc(giftJoinLine(input.gift))) + small("Tap below, reply, and tap &ldquo;I&rsquo;m in&rdquo;.")) : ""}
${goodToKnow.length ? detail("Good to know", goodToKnow.map((g) => `<div class="t1" style="font:15px/1.5 ${sans};color:#1d2b22;padding-top:2px;">${g}</div>`).join("")) : ""}
          </table>
        </td></tr>
        <tr><td class="px cta" align="center" style="padding:16px 40px 6px;">
          <!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${url}" style="height:56px;v-text-anchor:middle;width:300px;" arcsize="50%" stroke="f" fillcolor="${pal.button}"><w:anchorlock/><center style="color:#ffffff;font-family:Arial,sans-serif;font-size:18px;font-weight:bold;">Open your invitation</center></v:roundrect><![endif]-->
          <!--[if !mso]><!-- --><a href="${url}" target="_blank" style="display:inline-block;min-width:240px;background:${pal.button};color:#ffffff;font:700 18px/1 ${sans};text-decoration:none;text-align:center;padding:19px 34px;border-radius:999px;mso-hide:all;">Open your invitation</a><!--<![endif]-->
          <div class="t2" style="padding-top:12px;font:14px/1.5 ${sans};color:#55625a;">${input.gift ? `RSVP and join the ${input.gift.word === "Secret Santa" ? "Secret Santa" : "gift exchange"} in one place.` : "RSVP in one tap. It only takes a moment."}</div>
        </td></tr>
        <tr><td class="px" align="center" style="padding:14px 40px 28px;">
          <div class="t2" style="font:12px/1.6 ${sans};color:#6f7b72;">Button not working? <a class="lnk" href="${url}" style="color:${pal.accent};text-decoration:underline;">Open it here</a>.</div>
        </td></tr>
      </table>
    </td></tr>
    <tr><td class="foot" align="center" style="padding:20px 24px 0;font:12px/1.7 ${sans};color:${cat.id === "birthday" || cat.id === "general" || cat.id === "thanksgiving" ? "#4a3a2c" : "#a9bbae"};">
      ${known ? `Sent by ${esc(who)} via YuleRSVP.` : "Sent via YuleRSVP."} This invitation was made just for you, so please don&rsquo;t forward it.<br>
      ${input.repliesGoToHost ? `Questions? Just reply to this email${known ? ` and it goes to ${esc(who)}` : ""}.<br>` : ""}
      ${input.unsubscribeUrl ? `<a href="${esc(input.unsubscribeUrl)}" style="color:inherit;text-decoration:underline;">Unsubscribe</a> from YuleRSVP emails` : ""}
    </td></tr>
  </table>
  <!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body></html>`;
}
