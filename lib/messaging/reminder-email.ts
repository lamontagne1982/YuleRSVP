import { emailArtPath } from "@/lib/email/invitation-email";
import type { SimpleEmail } from "@/lib/messaging/gift-v2-messages";
import { formatZonedTime, partyWindow, timeZoneAbbreviation } from "@/lib/party-time";
import type { DueSend } from "@/lib/messaging/gift-messages";

/**
 * v6.24: the day-before and party-day reminder emails in the invitation's look: the card art, a time
 * block, the address with a map link (Gathering) or the join button (Online Party), what this guest is
 * bringing, and an Add to calendar link. Email only. The words of every text message are unchanged.
 */
export type ReminderExtras = {
  design: string | null;
  online: boolean;
  bring: string[];
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function stamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** A Google Calendar "add event" link (free, no account needed on our side). */
export function calendarHref(s: DueSend, title: string, link: string, online: boolean): string | null {
  const win = partyWindow({ party_date: s.party_date, party_time: s.party_time, party_end_time: s.party_end_time ?? null, timezone: s.timezone });
  if (!win) return null;
  const end = win.endsAt > win.startsAt ? win.endsAt : win.startsAt + 2 * 3600_000;
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: stamp(win.startsAt) + "/" + stamp(end),
    details: "Your invitation: " + link,
    ...(online || !s.party_address?.trim() ? {} : { location: s.party_address.trim() }),
  });
  return "https://calendar.google.com/calendar/render?" + q.toString();
}

export function reminderWhen(s: DueSend): { date: string; time: string | null } {
  const win = partyWindow({ party_date: s.party_date, party_time: s.party_time, party_end_time: s.party_end_time ?? null, timezone: s.timezone });
  const date = new Date(s.party_date + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
  if (!win) return { date, time: null };
  const zone = timeZoneAbbreviation(s.timezone, win.startsAt);
  const endTime = s.party_end_time ? formatZonedTime(win.endsAt, s.timezone) : null;
  return { date, time: formatZonedTime(win.startsAt, s.timezone) + (endTime ? " to " + endTime : "") + (zone ? " " + zone : "") };
}

export function reminderEmailText(e: SimpleEmail, s: DueSend, x: ReminderExtras, link: string, siteTitle: string): string {
  const w = reminderWhen(s);
  const cal = calendarHref(s, siteTitle, link, x.online);
  return [
    ...e.paragraphs,
    "",
    "When: " + w.date + (w.time ? ", " + w.time : ""),
    ...(x.online ? [] : s.party_address?.trim() ? ["Where: " + s.party_address.trim().replace(/\n/g, ", ")] : []),
    ...(x.bring.length ? ["You're bringing: " + x.bring.join(", ")] : []),
    "",
    e.button + ": " + link,
    ...(cal ? ["Add to calendar: " + cal] : []),
    "",
    e.footer,
  ]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

export function reminderEmailHtml(e: SimpleEmail, s: DueSend, x: ReminderExtras, link: string, siteUrl: string, siteTitle: string, unsubscribeUrl?: string | null): string {
  const serif = "Fraunces, Georgia, 'Times New Roman', serif";
  const sans = "Inter, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const w = reminderWhen(s);
  const cal = calendarHref(s, siteTitle, link, x.online);
  const addr = !x.online && s.party_address?.trim() ? s.party_address.trim() : null;
  const map = addr ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(addr.replace(/\s+/g, " ")) : null;
  const tile = (label: string, body: string) =>
    `<tr><td style="padding:0 24px 12px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:#fbf7ec;border-left:4px solid #2d5c45;border-radius:12px;padding:12px 16px;">
      <div style="font:700 11px/1 ${sans};letter-spacing:.16em;text-transform:uppercase;color:#2d5c45;padding-bottom:6px;">${label}</div>${body}</td></tr></table></td></tr>`;
  const val = (h: string) => `<div style="font:600 16px/1.45 ${sans};color:#1a3a2a;">${h}</div>`;
  const small = (h: string) => `<div style="font:14px/1.5 ${sans};color:#55625a;padding-top:3px;">${h}</div>`;
  const art = x.design ? `<tr><td><img src="${esc(siteUrl + emailArtPath(x.design))}" width="560" alt="" style="display:block;width:100%;height:auto;border:0;border-radius:18px 18px 0 0;"></td></tr>` : "";
  const paras = e.paragraphs.map((p) => `<tr><td style="padding:0 24px 12px;font:15px/1.6 ${sans};color:#1a3a2a;">${esc(p)}</td></tr>`).join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${esc(e.subject)}</title></head>
<body style="margin:0;padding:0;background:#f4efe6;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(e.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4efe6;">
<tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;" data-reminder="v624">
    ${art}
    <tr><td style="padding:24px 24px 6px;font:700 11px/1 ${sans};letter-spacing:.2em;text-transform:uppercase;color:#7a1f1f;">${esc(e.eyebrow)}</td></tr>
    <tr><td style="padding:0 24px 14px;font:600 26px/1.25 ${serif};color:#1a3a2a;">${esc(e.heading)}</td></tr>
    ${paras}
    ${tile("When", val(esc(w.date)) + (w.time ? val(esc(w.time)) : ""))}
    ${x.online ? tile("Where", val("Online, from your invitation") + small("Tap the button below when the room opens.")) : addr && map ? tile("Where", val(esc(addr).replace(/\n/g, "<br>")) + small(`<a href="${esc(map)}" style="color:#7a1f1f;">Open in Maps</a>`)) : ""}
    ${x.bring.length ? tile("You&rsquo;re bringing", val(esc(x.bring.join(", ")))) : ""}
    <tr><td align="center" style="padding:10px 24px 8px;">
      <a href="${esc(link)}" style="display:inline-block;background:#1a3a2a;color:#f7f1e3;font:600 16px/1 ${sans};text-decoration:none;padding:16px 28px;border-radius:999px;">${esc(e.button)}</a>
    </td></tr>
    ${cal ? `<tr><td align="center" style="padding:4px 24px 24px;font:14px/1.5 ${sans};"><a href="${esc(cal)}" style="color:#2d5c45;font-weight:600;">Add to calendar</a></td></tr>` : `<tr><td style="padding:0 0 16px;"></td></tr>`}
  </table>
  <div style="font:12px/1.5 ${sans};color:#7a847d;padding-top:14px;max-width:560px;">${esc(e.footer)}${unsubscribeUrl ? `<br><a href="${esc(unsubscribeUrl)}" style="color:#7a847d;">Unsubscribe from YuleRSVP emails</a>` : ""}</div>
</td></tr></table>
</body></html>`;
}
