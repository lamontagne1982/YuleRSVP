import { NextResponse, type NextRequest } from "next/server";
import { dialinConfig } from "@/lib/dialin";
import { liveRoomName, roomHasPeople } from "@/lib/live";
import { DIALIN_PROMPTS as P, DIALIN_VOICE, decideAdmission, notYetMessage, promptSsml } from "@/lib/dialin-prompts";
import { validTwilioSignature } from "@/lib/messaging/providers";
import { opensMinutes, partyWindow } from "@/lib/party-time";
import { createJobClient } from "@/lib/supabase/job";

/**
 * v6.9 phone dial-in (Twilio number > Voice > "A call comes in" > Webhook, HTTP POST).
 * Off unless lib/dialin.ts says it's fully set up. Flow:
 *   1. A short greeting, then <Gather> for the party's 7-digit code.
 *   2. Wrong code: one more try, then goodbye.
 *   3. Right code during the party (from when the video room opens until it ends):
 *      <Dial><Sip> into LiveKit. The SIP user part is the room name (yule-<card id>),
 *      which a LiveKit "callee" dispatch rule (randomize off, no prefix) uses as the
 *      room. The caller is shown as "Phone guest" plus the last 4 digits (never the
 *      whole number), sent as the X-Yule-Caller header.
 * The X-Twilio-Signature is checked on every request, like the texting webhook.
 */
const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** v6.14: Polly's neural Joanna, slightly slower, with "Yule R.S.V.P." spelled out (lib/dialin-prompts.ts). */
const say = (s: string) => '<Say voice="' + DIALIN_VOICE + '">' + promptSsml(s) + "</Say>";

function twiml(body: string) {
  return new NextResponse('<?xml version="1.0" encoding="UTF-8"?><Response>' + body + "</Response>", {
    status: 200,
    headers: { "Content-Type": "text/xml; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/** The URL Twilio signed: TWILIO_VOICE_WEBHOOK_URL (plus this request's query) if set, else this request's public URL. */
function signedUrl(request: NextRequest): string {
  const url = new URL(request.url);
  const configured = process.env.TWILIO_VOICE_WEBHOOK_URL?.trim();
  if (configured) return configured.replace(/\?.*$/, "") + url.search;
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  return proto + "://" + host + url.pathname + url.search;
}

function gather(tryNo: number, prompt: string) {
  return (
    '<Gather input="dtmf" numDigits="7" finishOnKey="#" timeout="12" action="/api/twilio/voice?try=' + tryNo + '" method="POST">' +
    say(prompt) +
    "</Gather>" +
    say(P.noCode) +
    "<Hangup/>"
  );
}

type Party = {
  card_id: string;
  title: string | null;
  party_date: string;
  party_time: string | null;
  party_end_time: string | null;
  timezone: string;
  live_room_enabled: boolean;
  live_room_locked: boolean;
  virtual_opens_minutes: number | null;
};

export async function POST(request: NextRequest) {
  const cfg = dialinConfig();
  if (!cfg) {
    return twiml(say(P.unavailable) + "<Hangup/>");
  }

  const form = await request.formData();
  const params: Record<string, string> = {};
  for (const [key, value] of form.entries()) if (typeof value === "string") params[key] = value;
  if (!validTwilioSignature(process.env.TWILIO_AUTH_TOKEN as string, signedUrl(request), params, request.headers.get("x-twilio-signature"))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
  }

  const tryNo = Number(new URL(request.url).searchParams.get("try") ?? "0");
  const digits = (params.Digits ?? "").replace(/\D/g, "");
  if (!tryNo || tryNo < 1) {
    return twiml(gather(1, P.welcome));
  }

  const again = (why: string) =>
    tryNo < 2
      ? twiml(gather(2, why + " " + P.tryAgain))
      : twiml(say(why + " " + P.wrongCodeBye) + "<Hangup/>");

  if (!/^[0-9]{7}$/.test(digits)) return again(P.wrongCode);

  const { data, error } = await createJobClient().rpc("dialin_lookup", { p_secret: process.env.CRON_SECRET, p_code: digits });
  if (error) {
    console.error("dialin_lookup", error.message);
    return twiml(say(P.error) + "<Hangup/>");
  }
  const party = (data ?? null) as Party | null;
  if (!party || !party.live_room_enabled) return again(P.wrongCode);

  const win = partyWindow(party);
  const now = Date.now();
  if (!win) return again(P.wrongCode);
  const opensAt = win.startsAt - Math.max(opensMinutes(party.virtual_opens_minutes), 15) * 60_000;
  // v6.14: before the phone line opens, ask LiveKit (2 s at most) whether someone is already in
  // the room, e.g. the host opened it early for a test. If so, phone callers get in too.
  const admission = await decideAdmission({
    now,
    opensAt,
    endsAt: win.endsAt,
    locked: party.live_room_locked,
    roomLive: () => roomHasPeople(liveRoomName(party.card_id), 2000),
  });
  if (admission === "not_yet") {
    return twiml(say(notYetMessage(win.startsAt, opensAt, party.timezone, now)) + "<Hangup/>");
  }
  if (admission === "ended") return twiml(say(P.ended) + "<Hangup/>");
  if (admission === "locked") return twiml(say(P.locked) + "<Hangup/>");

  const last4 = (params.From ?? "").replace(/\D/g, "").slice(-4);
  const uri =
    "sip:" + liveRoomName(party.card_id) + "@" + cfg.sipHost + ";transport=tcp" + (last4.length === 4 ? "?X-Yule-Caller=" + last4 : "");
  const title = (party.title ?? "the party").slice(0, 80);
  return twiml(
    say(P.connect(title)) +
      '<Dial answerOnBridge="true" timeLimit="14400"><Sip username="' + xml(cfg.sipUser) + '" password="' + xml(cfg.sipPass) + '">' + xml(uri) + "</Sip></Dial>" +
      say(P.callEnded),
  );
}
