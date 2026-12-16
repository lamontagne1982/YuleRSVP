import "server-only";
import { emailConfigured, emailSiteUrl, sendEmail, type SendResult } from "@/lib/email/resend";
import { giftEmailHtml, giftEmailText, giftHost, giftSubject, type DueSend } from "@/lib/messaging/gift-messages";
import { dueSendEmail, hostNoticeEmail, joinRequestEmail, partyMorningEmail, partyTomorrowEmail, questionEmail, simpleEmailHtml, simpleEmailText, type HostNotice, type JoinRequestNotice, type QuestionNotice } from "@/lib/messaging/gift-v2-messages";
import { createJobClient } from "@/lib/supabase/job";
import { reminderEmailHtml, reminderEmailText, type ReminderExtras } from "@/lib/messaging/reminder-email";

/** v6.24: the card art, the kind of party and what this guest is bringing, for the reminder's look. */
async function reminderExtrasFor(item: DueSend): Promise<ReminderExtras> {
  const db = createJobClient();
  const [inv, look, bring] = await Promise.all([
    db.rpc("get_public_invite", { p_token: item.token }),
    db.rpc("card_look_for_guest", { p_token: item.token }),
    db.rpc("bring_list_for_guest", { p_token: item.token }),
  ]);
  const design = (inv.data as { design?: string } | null)?.design ?? null;
  const online = (look.data as { party_kind?: string } | null)?.party_kind === "online" || item.attend_mode === "virtual";
  const items = ((bring.data as { enabled?: boolean; items?: { label: string; mine: boolean }[] } | null)?.items ?? []).filter((b) => b.mine).map((b) => b.label);
  return { design, online, bring: items };
}
import { dialinConfig, dialinFor, dialinSentence } from "@/lib/dialin";
import { momentsEmailLine, momentsFor, type InviteExtras } from "@/lib/moments";
import { spokenTimeZone } from "@/lib/dialin-prompts";
import { partyWindow } from "@/lib/party-time";

/**
 * Sends the gift exchange emails that are due. Used by the daily cron job and,
 * right after names go out, by the host's action or a guest's page load, so
 * matches arrive in minutes instead of the next morning.
 *
 * EMAIL ONLY. This never sends texts: it asks the database for the "email"
 * channel alone, and the registered texting campaign allows only
 * host-triggered texts (lib/messaging/host-sms.ts).
 */
export type GiftSendsResult = { ok: boolean; skipped?: string; drawn?: number; claimed: number; sent: number; failed: number; notices: number; error?: string };

/** v6.16: "Join around 3:55 PM for the gift exchange." (or the day's plan) for one guest's email; null when no moment has a time. */
async function momentsLineFor(item: DueSend): Promise<string | null> {
  const { data } = await createJobClient().rpc("get_invite_extras", { p_token: item.token });
  const x = data as Partial<InviteExtras> | null;
  if (!x || !Array.isArray(x.moments)) return null;
  const win = partyWindow({ party_date: item.party_date, party_time: item.party_time, party_end_time: item.party_end_time ?? null, timezone: item.timezone });
  return momentsEmailLine(momentsFor(x.moments), Array.isArray(x.my_moments) ? x.my_moments : [], spokenTimeZone(item.timezone, win?.startsAt ?? Date.now()));
}

export async function runGiftSends(opts: { autoDraw?: boolean } = {}): Promise<GiftSendsResult> {
  const secret = process.env.CRON_SECRET;
  const empty = { claimed: 0, sent: 0, failed: 0, notices: 0 };
  if (!secret || secret.length < 24) return { ok: false, error: "CRON_SECRET is not set", ...empty };
  const supabase = createJobClient();

  // Automatic draws first (daily job only). Harmless before migration 009: the RPC is missing.
  let drawn: number | undefined;
  if (opts.autoDraw) {
    const { data, error } = await supabase.rpc("gift_auto_draw_due", { p_secret: secret });
    if (!error) drawn = (data as { drawn?: number } | null)?.drawn ?? 0;
  }

  if (!emailConfigured()) return { ok: true, skipped: "No email provider configured", drawn, ...empty };
  const site = emailSiteUrl();
  if (!site.ok) return { ok: false, error: site.error, drawn, ...empty };
  const origin = site.url;

  // Host notices about automatic draws (009). Missing RPC before 009: skip quietly.
  let notices = 0;
  const hn = await supabase.rpc("gift_claim_host_notices", { p_secret: secret });
  if (!hn.error) {
    for (const n of (hn.data ?? []) as HostNotice[]) {
      const e = hostNoticeEmail(n);
      const link = `${origin}/cards/${encodeURIComponent(n.card_id)}#gift`;
      const r = await sendEmail(
        { to: n.to_email, subject: e.subject, fromName: "YuleRSVP", html: simpleEmailHtml(e, link), text: simpleEmailText(e, link), tags: [{ name: "category", value: "gift_host_notice" }] },
        `gift-host-${n.card_id}-${n.outcome}`,
      );
      if (r.ok) notices++;
    }
  }

  const { data, error } = await supabase.rpc("gift_claim_due_sends", { p_secret: secret, p_channels: ["email"] });
  if (error) {
    console.error("gift_claim_due_sends", error);
    return { ok: false, error: "Could not load due sends", drawn, ...empty, notices };
  }
  const due = (data ?? []) as DueSend[];
  // v6.12 (015): "The party is tomorrow" emails. Missing RPC before 015: skip quietly.
  const tm = await supabase.rpc("party_claim_tomorrow", { p_secret: secret });
  if (!tm.error) due.push(...((tm.data ?? []) as DueSend[]));
  let sent = 0;
  let failed = 0;
  for (const item of due) {
    const link = `${origin}/invite/${encodeURIComponent(item.token)}`;
    const unsubscribe = `${origin}/optout/${encodeURIComponent(item.token)}`;
    let result: SendResult;
    if (item.channel !== "email" || item.kind === "party_day" || !item.to_email) {
      result = { ok: false, error: "Texts are not sent by the scheduled job" };
    } else if (item.kind === "party_tomorrow") {
      const e = partyTomorrowEmail(item);
      const x = await reminderExtrasFor(item);
      // v6.16: guests joining online get the plan ("Join around 3:55 PM for the gift exchange.").
      if (item.attend_mode === "virtual") {
        const line = await momentsLineFor(item);
        if (line) e.paragraphs = [...e.paragraphs, line];
      }
      result = await sendEmail(
        {
          to: item.to_email,
          subject: e.subject,
          fromName: giftHost(item) ? `${giftHost(item)} via YuleRSVP` : null,
          html: reminderEmailHtml(e, item, x, link, origin, item.title?.trim() || "Party", unsubscribe),
          text: `${reminderEmailText(e, item, x, link, item.title?.trim() || "Party")}\n\nUnsubscribe: ${unsubscribe}`,
          tags: [{ name: "category", value: "party_tomorrow" }],
          unsubscribeUrl: unsubscribe,
        },
        `gift-${item.send_id}`,
      );
    } else if (item.kind === "party_morning") {
      // v6.7 (010): email only, never a text.
      const e = partyMorningEmail(item);
      const x = await reminderExtrasFor(item);
      {
        const line = await momentsLineFor(item);
        if (line) e.paragraphs = [...e.paragraphs, line];
      }
      // v6.9: the phone dial-in line for guests who can join online (when dial-in is set up).
      if (dialinConfig()) {
        const { data: x } = await createJobClient().rpc("get_invite_extras", { p_token: item.token });
        const d = dialinFor((x as { dialin_code?: string | null } | null)?.dialin_code ?? null);
        if (d) e.paragraphs = [...e.paragraphs, dialinSentence(d)];
      }
      result = await sendEmail(
        {
          to: item.to_email,
          subject: e.subject,
          fromName: giftHost(item) ? `${giftHost(item)} via YuleRSVP` : null,
          html: reminderEmailHtml(e, item, x, link, origin, item.title?.trim() || "Party", unsubscribe),
          text: `${reminderEmailText(e, item, x, link, item.title?.trim() || "Party")}\n\nUnsubscribe: ${unsubscribe}`,
          tags: [{ name: "category", value: "party_morning" }],
          unsubscribeUrl: unsubscribe,
        },
        `gift-${item.send_id}`,
      );
    } else if (item.kind === "join_reminder" || (item.join_by && (item.kind === "shop_nudge" || item.kind === "reminder"))) {
      const e = dueSendEmail(item);
      result = await sendEmail(
        {
          to: item.to_email,
          subject: e.subject,
          fromName: giftHost(item) ? `${giftHost(item)} via YuleRSVP` : null,
          html: simpleEmailHtml(e, link, unsubscribe),
          text: `${simpleEmailText(e, link)}\n\nUnsubscribe: ${unsubscribe}`,
          tags: [{ name: "category", value: item.kind === "join_reminder" ? "gift_join_reminder" : "gift_shop_reminder" }],
          unsubscribeUrl: unsubscribe,
        },
        `gift-${item.send_id}`,
      );
    } else {
      result = await sendEmail(
        {
          to: item.to_email,
          subject: giftSubject(item),
          fromName: giftHost(item) ? `${giftHost(item)} via YuleRSVP` : null,
          html: giftEmailHtml(item, link, unsubscribe),
          text: `${giftEmailText(item, link)}\n\nUnsubscribe: ${unsubscribe}`,
          tags: [{ name: "category", value: item.kind === "match" ? "secret_santa_match" : "secret_santa_reminder" }],
          unsubscribeUrl: unsubscribe,
        },
        `gift-${item.send_id}`,
      );
    }
    const { error: finishError } = await supabase.rpc("gift_finish_send", {
      p_secret: secret,
      p_send_id: item.send_id,
      p_ok: result.ok,
      p_provider_id: result.ok ? result.id : null,
      p_error: result.ok ? null : result.error,
    });
    if (finishError) console.error("gift_finish_send", finishError);
    if (result.ok) sent++;
    else failed++;
  }
  return { ok: true, drawn, claimed: due.length, sent, failed, notices };
}

/** Email the other person about a new anonymous question or answer. Never by text. */
export async function sendQuestionNotice(questionId: string, event: "asked" | "answered"): Promise<void> {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24 || !emailConfigured()) return;
  const site = emailSiteUrl();
  if (!site.ok) return;
  const supabase = createJobClient();
  const { data, error } = await supabase.rpc("gift_question_notice", { p_secret: secret, p_question_id: questionId, p_event: event });
  if (error || !data) return;
  const n = data as QuestionNotice;
  const link = `${site.url}/invite/${encodeURIComponent(n.token)}#gift`;
  const unsubscribe = `${site.url}/optout/${encodeURIComponent(n.token)}`;
  const e = questionEmail(n, event);
  await sendEmail(
    {
      to: n.to_email,
      subject: e.subject,
      fromName: "YuleRSVP",
      html: simpleEmailHtml(e, link, unsubscribe),
      text: `${simpleEmailText(e, link)}\n\nUnsubscribe: ${unsubscribe}`,
      tags: [{ name: "category", value: "gift_question" }],
      unsubscribeUrl: unsubscribe,
    },
    `gift-q-${questionId}-${event}`,
  );
}

/** v6.7: email the host about a new "Ask to join" request for the gift exchange. Never by text. */
export async function sendJoinRequestNotice(requestId: string): Promise<void> {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24 || !emailConfigured()) return;
  const site = emailSiteUrl();
  if (!site.ok) return;
  const supabase = createJobClient();
  const { data, error } = await supabase.rpc("gift_join_request_notice", { p_secret: secret, p_request_id: requestId });
  if (error || !data) return;
  const n = data as JoinRequestNotice;
  const link = `${site.url}/cards/${encodeURIComponent(n.card_id)}#gift`;
  const e = joinRequestEmail(n);
  await sendEmail(
    { to: n.to_email, subject: e.subject, fromName: "YuleRSVP", html: simpleEmailHtml(e, link), text: simpleEmailText(e, link), tags: [{ name: "category", value: "gift_join_request" }] },
    `gift-ask-${requestId}`,
  );
}
