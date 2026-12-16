import { emailArtPath } from "./invitation-email";

/** v6.24: the email a new co-host gets. One button, which opens /cohost/<token> with their email filled in. */
export type CohostEmailInput = {
  hostName: string;
  title: string;
  partyDate: string | null;
  design: string | null;
  siteUrl: string;
  acceptUrl: string;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function cohostWhen(date: string | null): string | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const d = new Date(date + "T12:00:00Z");
  return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
}

export function cohostSubject(i: Pick<CohostEmailInput, "hostName" | "title">): string {
  return (i.hostName + " asked you to help host " + i.title).replace(/[\r\n]+/g, " ").slice(0, 150);
}

export function cohostEmailText(i: CohostEmailInput): string {
  const when = cohostWhen(i.partyDate);
  return [
    "Hello,",
    "",
    i.hostName + " asked you to help host " + i.title + (when ? ", on " + when : "") + ".",
    "",
    "As a co-host you can see who's coming, send invitations and reminders, and add or remove guests.",
    "",
    "Help host this party:",
    i.acceptUrl,
    "",
    "The link opens a page with your email address already filled in. If you're new to YuleRSVP, you only add your name and a password.",
    "The link works for 14 days. Reply to this email to reach " + i.hostName + ".",
  ].join("\n");
}

export function cohostEmailHtml(i: CohostEmailInput): string {
  const serif = "Georgia, 'Times New Roman', serif";
  const sans = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const when = cohostWhen(i.partyDate);
  const art = i.design ? i.siteUrl + emailArtPath(i.design) : null;
  const url = esc(i.acceptUrl);
  const artRow = art ? `<tr><td><img src="${esc(art)}" width="560" alt="" style="display:block;width:100%;height:auto;border:0;"></td></tr>` : "";
  const whenRow = when ? `<div style="font:16px/1.5 ${sans};color:#55625a;padding-top:8px;">${esc(when)}</div>` : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(cohostSubject(i))}</title></head>
<body style="margin:0;padding:0;background:#f4efe6;">
<div style="display:none;max-height:0;overflow:hidden;">${esc(i.hostName)} would like your help hosting ${esc(i.title)}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4efe6"><tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;">
    ${artRow}
    <tr><td style="padding:28px 28px 8px;">
      <div style="font:700 11px/1 ${sans};letter-spacing:.16em;text-transform:uppercase;color:#2d5c45;padding-bottom:10px;">You&rsquo;re asked to co-host</div>
      <div style="font:600 26px/1.25 ${serif};color:#1d2b22;">${esc(i.hostName)} asked you to help host ${esc(i.title)}</div>
      ${whenRow}
    </td></tr>
    <tr><td style="padding:12px 28px 4px;font:16px/1.55 ${sans};color:#1d2b22;">
      As a co-host you can see who&rsquo;s coming, send invitations and reminders, and add or remove guests.
    </td></tr>
    <tr><td align="center" style="padding:20px 28px 8px;">
      <a href="${url}" style="display:inline-block;background:#2d5c45;color:#ffffff;font:700 17px/1 ${sans};text-decoration:none;padding:16px 28px;border-radius:999px;">Help host this party</a>
    </td></tr>
    <tr><td style="padding:12px 28px 28px;font:14px/1.55 ${sans};color:#55625a;">
      The button opens a page with your email address already filled in. If you&rsquo;re new to YuleRSVP, you only add your name and a password.
      The link works for 14 days. Reply to this email to reach ${esc(i.hostName)}.
    </td></tr>
  </table>
  <div style="font:12px/1.5 ${sans};color:#7a847d;padding-top:14px;">Sent by YuleRSVP for ${esc(i.hostName)}. If you weren&rsquo;t expecting this, you can ignore it.</div>
</td></tr></table>
</body></html>`;
}
