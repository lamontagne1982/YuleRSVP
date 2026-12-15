import { formatBudget } from "@/lib/gift";
import { giftName, longDay, mailByDate, monthDay, daysBetween, todayIn } from "@/lib/gift-v2";
import { hostFirstName, publicHostName } from "@/lib/host-name";
import { inSentence } from "@/lib/email/invitation-email";
import { firstName } from "@/lib/share";
import type { DueSend } from "@/lib/messaging/gift-messages";
import { formatZonedTime, opensMinutes, partyWindow, timeZoneAbbreviation } from "@/lib/party-time";

/**
 * v6.6 gift exchange emails (email only; nothing here is ever sent by text):
 * join-by reminder, shopping reminders, anonymous question notices, host notices.
 * Same cream-and-green look as the match email. Addresses never appear in email.
 */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type SimpleEmail = { subject: string; preheader: string; eyebrow: string; heading: string; paragraphs: string[]; button: string; footer: string };

export function simpleEmailText(e: SimpleEmail, link: string): string {
  return [...e.paragraphs, "", `${e.button}: ${link}`, "", e.footer].join("\n\n").replace(/\n{3,}/g, "\n\n");
}

export function simpleEmailHtml(e: SimpleEmail, link: string, unsubscribeUrl?: string | null): string {
  const serif = "Fraunces, Georgia, 'Times New Roman', serif";
  const sans = "Inter, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const paras = e.paragraphs
    .map((p) => `<tr><td style="padding:0 24px 12px;font:15px/1.6 ${sans};color:#1a3a2a;">${esc(p)}</td></tr>`)
    .join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${esc(e.subject)}</title></head>
<body style="margin:0;padding:0;background:#0c1c14;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#0c1c14;">${esc(e.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0c1c14;">
<tr><td align="center" style="padding:32px 14px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
    <tr><td align="center" style="padding-bottom:18px;font:600 11px/1 ${sans};letter-spacing:.3em;text-transform:uppercase;color:#e3c976;">${esc(e.eyebrow)}</td></tr>
    <tr><td style="background:#f7f1e3;border-radius:22px;padding:6px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #d9c27a;border-radius:18px;">
        <tr><td style="padding:28px 24px 14px;font:600 26px/1.25 ${serif};color:#1a3a2a;">${esc(e.heading)}</td></tr>
        ${paras}
        <tr><td align="center" style="padding:14px 24px 28px;">
          <a href="${esc(link)}" style="display:inline-block;background:#1a3a2a;color:#f7f1e3;font:600 15px/1 ${sans};text-decoration:none;padding:15px 26px;border-radius:999px;">${esc(e.button)}</a>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding-top:18px;font:12px/1.5 ${sans};color:#7e9486;">${esc(e.footer)}${unsubscribeUrl ? `<br><a href="${esc(unsubscribeUrl)}" style="color:#7e9486;">Unsubscribe from YuleRSVP emails</a>` : ""}</td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

function partyOf(title: string | null | undefined, hostName: string | null | undefined): string {
  const t = title?.trim();
  const host = hostFirstName(hostName ?? null);
  return t ? inSentence(t) : host ? `${host}'s party` : "the party";
}

/** Join-by reminder and the v6.6 shopping reminders (from the daily job). */
export function dueSendEmail(s: DueSend): SimpleEmail {
  const word = giftName(s.category ?? "christmas", true);
  const party = partyOf(s.title, s.host_name);
  const budget = formatBudget(s.gift_budget, s.gift_currency);
  const host = publicHostName(s.host_name);
  if (s.kind === "join_reminder") {
    const day = s.join_by ? longDay(s.join_by) : "soon";
    const weekday = s.join_by ? longDay(s.join_by).split(",")[0] : "soon";
    return {
      subject: `${cap(party)}: join the ${word} by ${weekday}`,
      preheader: `The ${word} closes on ${day}.`,
      eyebrow: cap(word),
      heading: `Join the ${word} by ${day}`,
      paragraphs: [
        `Hi ${firstName(s.guest_name)}, the ${word} for ${party} closes on ${day}.${budget ? ` Up to ${budget}.` : ""}`,
        "Names are drawn at random the next morning, and you'll get a private email saying who you're shopping for, with their wish list.",
        "Not for you? No problem. Just don't join, and we won't remind you again.",
      ],
      button: `Join the ${word}`,
      footer: `Sent by ${host ?? "your host"} via YuleRSVP because you replied to ${party}.`,
    };
  }
  const days = Math.max(1, daysBetween(todayIn(s.timezone), s.party_date));
  const mailing = s.handoff === "mail" ? ` Mail it by ${monthDay(mailByDate(s.party_date))} so it arrives in time.` : "";
  return {
    subject: `${cap(party)} is ${days} ${days === 1 ? "day" : "days"} away. Your ${word} gift`,
    preheader: `You're shopping for ${s.match_name}.`,
    eyebrow: cap(word),
    heading: `You're shopping for ${s.match_name}`,
    paragraphs: [
      `Hi ${firstName(s.guest_name)}, ${party} is ${days} ${days === 1 ? "day" : "days"} away.${budget ? ` The limit is ${budget}.` : ""}${mailing}`,
      "Their wish list is on your page. When you've got the gift, tap “I've got my gift” and we'll stop reminding you.",
    ],
    button: "Open my page",
    footer: `Sent by ${host ?? "your host"} via YuleRSVP. Only you can see who you drew.`,
  };
}

export type QuestionNotice = {
  to_email: string;
  token: string;
  guest_name: string;
  title: string | null;
  category: string | null;
  host_name: string | null;
  body: string;
  question: string;
  to_role: "giftee" | "santa";
  match_name: string | null;
};

/** A new anonymous question or answer. The giftee is never told who their Santa is. */
export function questionEmail(n: QuestionNotice, event: "asked" | "answered"): SimpleEmail {
  const word = giftName(n.category ?? "christmas", true);
  const party = partyOf(n.title, n.host_name);
  const santaWord = word === "Secret Santa" ? "Secret Santa" : "gift giver";
  if (event === "asked" && n.to_role === "giftee") {
    return {
      subject: `Your ${santaWord} has a question`,
      preheader: n.body,
      eyebrow: cap(word),
      heading: `Your ${santaWord} has a question`,
      paragraphs: [`Hi ${firstName(n.guest_name)}, the person shopping for you in ${party} asked:`, `“${n.body}”`, "Answer on your invitation page. Your answer goes straight to them, and who they are stays a secret."],
      button: "Answer the question",
      footer: "Sent via YuleRSVP. Your " + santaWord + " stays a secret.",
    };
  }
  if (event === "asked") {
    return {
      subject: `${n.match_name ? firstName(n.match_name) : "Your match"} has a question for you`,
      preheader: n.body,
      eyebrow: cap(word),
      heading: `A question from ${n.match_name ? firstName(n.match_name) : "your match"}`,
      paragraphs: [`Hi ${firstName(n.guest_name)}, the person you're shopping for in ${party} asked their ${santaWord}:`, `“${n.body}”`, "They don't know it's you. Answer on your invitation page."],
      button: "Answer on my page",
      footer: "Sent via YuleRSVP. Only you can see who you drew.",
    };
  }
  if (n.to_role === "santa") {
    return {
      subject: `${n.match_name ? firstName(n.match_name) : "Your match"} answered your question`,
      preheader: n.body,
      eyebrow: cap(word),
      heading: `${n.match_name ? firstName(n.match_name) : "Your match"} answered`,
      paragraphs: [`You asked: “${n.question}”`, `They said: “${n.body}”`],
      button: "Open my page",
      footer: "Sent via YuleRSVP. Only you can see who you drew.",
    };
  }
  return {
    subject: `Your ${santaWord} answered`,
    preheader: n.body,
    eyebrow: cap(word),
    heading: `Your ${santaWord} answered`,
    paragraphs: [`You asked: “${n.question}”`, `They said: “${n.body}”`],
    button: "Open my page",
    footer: "Sent via YuleRSVP. Your " + santaWord + " stays a secret.",
  };
}

export type HostNotice = { card_id: string; to_email: string; host_first: string; title: string | null; category: string | null; outcome: "sent" | "held" | "short" | "households"; people: number };

export function hostNoticeEmail(n: HostNotice): SimpleEmail {
  const word = giftName(n.category ?? "christmas", true);
  const party = n.title?.trim() || "your party";
  const hi = n.host_first ? `Hi ${n.host_first},` : "Hi,";
  if (n.outcome === "short") {
    return {
      subject: `The ${word} for ${party} needs more people`,
      preheader: "Names haven't been drawn.",
      eyebrow: cap(word),
      heading: "Not enough people yet",
      paragraphs: [`${hi} fewer than 3 guests joined the ${word}, so names haven't been drawn.`, "You can add people yourself or choose a later join-by date, then draw names from the card page."],
      button: "Open the card",
      footer: "Sent by YuleRSVP.",
    };
  }
  if (n.outcome === "households") {
    return {
      subject: `The ${word} for ${party} couldn't be drawn`,
      preheader: "One household is more than half the group.",
      eyebrow: cap(word),
      heading: "Names couldn't be drawn",
      paragraphs: [`${hi} one household group is more than half of the people in the ${word}, so someone would have to draw their own household.`, "Remove a group or add more people, then draw names from the card page."],
      button: "Open the card",
      footer: "Sent by YuleRSVP.",
    };
  }
  if (n.outcome === "held") {
    return {
      subject: `Names are drawn for ${party}`,
      preheader: "Nobody has been told yet.",
      eyebrow: cap(word),
      heading: "Names are drawn. Nobody has been told yet.",
      paragraphs: [`${hi} names for the ${word} were drawn for ${n.people} people. You asked to look first, so nobody has been emailed.`, "Open the card and tap Send matches when you're ready, or Draw again."],
      button: "Open the card",
      footer: "Sent by YuleRSVP.",
    };
  }
  return {
    subject: `Names are drawn for ${party}`,
    preheader: `${n.people} guests have their matches.`,
    eyebrow: cap(word),
    heading: "Names are drawn",
    paragraphs: [`${hi} ${n.people} guests have their matches and a private email saying who they're shopping for.`, "You can't see who drew whom unless you turn that on."],
    button: "Open the card",
    footer: "Sent by YuleRSVP.",
  };
}

/**
 * v6.7: the party-morning note (email only) to guests joining online and guests
 * who haven't replied. "Today: {Party}. Join online at {time}".
 */
export function partyMorningEmail(s: DueSend): SimpleEmail {
  const party = partyOf(s.title, s.host_name);
  const win = partyWindow({ party_date: s.party_date, party_time: s.party_time, party_end_time: s.party_end_time ?? null, timezone: s.timezone });
  const opensAt = win ? win.startsAt - opensMinutes(s.virtual_opens_minutes) * 60_000 : null;
  const time = opensAt ? formatZonedTime(opensAt, s.timezone) : "party time";
  const zone = opensAt ? timeZoneAbbreviation(s.timezone, opensAt) : "";
  const host = publicHostName(s.host_name);
  return {
    subject: `Today: ${cap(party)}. Join online at ${time}`,
    preheader: `The room opens at ${time}${zone ? ` ${zone}` : ""}.`,
    eyebrow: "Today",
    heading: `${cap(party)} is today`,
    paragraphs: [
      `Hi ${firstName(s.guest_name)}, ${party} is today. The room opens at ${time}${zone ? ` ${zone}` : ""}.`,
      "Open your invitation and tap Join the room. If you can't make it after all, you can change your reply there.",
    ],
    button: "Join the room",
    footer: `Sent by ${host ?? "your host"} via YuleRSVP because you're invited to ${party}.`,
  };
}

/** v6.7: tell the host someone asked to join the gift exchange after the join-by date. */
export type JoinRequestNotice = { to_email: string; host_first: string; card_id: string; title: string | null; category: string | null; guest_name: string };

export function joinRequestEmail(n: JoinRequestNotice): SimpleEmail {
  const word = giftName(n.category ?? "christmas", true);
  const party = n.title?.trim() || "your party";
  const who = firstName(n.guest_name) || "A guest";
  return {
    subject: `${who} asked to join the ${word}`,
    preheader: "Approve or say no from the card page.",
    eyebrow: cap(word),
    heading: `${who} would like to join`,
    paragraphs: [
      `${n.host_first ? `Hi ${n.host_first},` : "Hi,"} ${n.guest_name} missed the join-by date for the ${word} at ${party} and asked if they can still join.`,
      "Open the card to approve or say no. If names are already out, approving gives them a match and changes just one other person's match (they're told by email).",
    ],
    button: "Open the card",
    footer: "Sent by YuleRSVP.",
  };
}

/** v6.12: the day before the party, to guests who said yes or maybe. Email only (free). */
export function partyTomorrowEmail(s: DueSend): SimpleEmail {
  const party = partyOf(s.title, s.host_name);
  const win = partyWindow({ party_date: s.party_date, party_time: s.party_time, party_end_time: s.party_end_time ?? null, timezone: s.timezone });
  const time = win ? formatZonedTime(win.startsAt, s.timezone) : null;
  const zone = win ? timeZoneAbbreviation(s.timezone, win.startsAt) : "";
  const host = publicHostName(s.host_name);
  const online = s.attend_mode === "virtual";
  const where = online ? "Your invitation has the Join the room button." : s.party_address?.trim() ? `The address: ${s.party_address.trim()}.` : "";
  return {
    subject: `Tomorrow: ${cap(party)}${time ? ` at ${time}` : ""}`,
    preheader: time ? `See you tomorrow at ${time}${zone ? ` ${zone}` : ""}.` : "See you tomorrow.",
    eyebrow: "Tomorrow",
    heading: `${cap(party)} is tomorrow`,
    paragraphs: [
      `Hi ${firstName(s.guest_name)}, just a heads-up: ${party} is tomorrow${time ? ` at ${time}${zone ? ` ${zone}` : ""}` : ""}.`,
      [where, "If your plans changed, you can update your reply on your invitation."].filter(Boolean).join(" "),
    ],
    button: "Open my invitation",
    footer: `Sent by ${host ?? "your host"} via YuleRSVP because you replied to ${party}.`,
  };
}

export { groupTextReminder } from "@/lib/group-text";

/** v6.12: once a year in early November, to past hosts with accounts (never guests). Off unless NOVEMBER_HOST_EMAIL=on. */
export function novemberHostEmail(name: string | null): SimpleEmail {
  const year = new Date().getUTCFullYear();
  return {
    subject: `Planning a holiday party for ${year}?`,
    preheader: "Your guest list and last year's card are ready to copy.",
    eyebrow: "YuleRSVP",
    heading: "Party season is coming",
    paragraphs: [
      `${name ? `Hi ${name.trim().split(/\s+/)[0]},` : "Hi,"} it's almost party season again. If you're hosting this year, your contacts and last year's card are waiting in YuleRSVP, so a new invitation takes a few minutes.`,
      "This is the only note we send about it this year.",
    ],
    button: "Start this year's card",
    footer: "You're getting this because you hosted a party with YuleRSVP.",
  };
}
