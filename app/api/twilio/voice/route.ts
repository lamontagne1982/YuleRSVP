import { NextResponse, type NextRequest } from "next/server";
import { dialinConfig } from "@/lib/dialin";
import { liveRoomName, roomHasPeople } from "@/lib/live";
import { DIALIN_PROMPTS as P, DIALIN_VOICE, GATHER_TIMEOUT_SECONDS, decideAdmission, nextIvrAction, notYetMessage, promptSsml, wrongCodeAction } from "@/lib/dialin-prompts";
import { validTwilioSignature } from "@/lib/messaging/providers";
import { opensMinutes, partyWindow } from "@/lib/party-time";
import { PRESET_MOMENTS, leadSpoken, momentPhrase } from "@/lib/moments";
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

/**
 * Ask for the code. Digits come back to ?try=<this attempt>&s=<silences so far>. If nothing is typed within the
 * timeout, Twilio carries on to the Redirect, which comes back as a "quiet" request (see nextIvrAction).
 */
function gather(tryNo: number, silences: number, prompt: string) {
  const base = "/api/twilio/voice?try=" + tryNo;
  return (
    '<Gather input="dtmf" numDigits="7" finishOnKey="#" timeout="' + GATHER_TIMEOUT_SECONDS + '" action="' + base + "&amp;s=" + silences + '" method="POST">' +
    say(prompt) +
    "</Gather>" +
    '<Redirect method="POST">' + base + "&amp;s=" + (silences + 1) + "&amp;q=1</Redirect>"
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
  /** v6.16 (016): the room opens this many minutes before this moment (null = the start). */
  opens_lead?: number | null;
  opens_anchor_label?: string | null;
};

/** "half an hour before the gift exchange" when the host anchored the opening to a moment (and the phone line isn't held at its 15-minute floor). */
function anchorWords(party: Party): { lead: string; phrase: string } | null {
  const lead = party.opens_lead;
  const label = party.opens_anchor_label;
  if (!label || typeof lead !== "number" || lead === 0) return null;
  const preset = PRESET_MOMENTS.find((p) => p.label === label);
  return { lead: lead === 0 ? "at" : leadSpoken(lead), phrase: preset ? momentPhrase(preset) : label };
}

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

  const query = new URL(request.url).searchParams;
  const digits = (params.Digits ?? "").replace(/\D/g, "");
  const step = nextIvrAction({
    tryNo: Number(query.get("try") ?? "0"),
    quiet: query.get("q") === "1",
    silences: Number(query.get("s") ?? "0") || 0,
    digits,
  });
  if (step.action === "welcome") return twiml(gather(1, 0, P.welcome));
  if (step.action === "reprompt") return twiml(gather(step.tryNo, step.silences, P.takeYourTime));
  if (step.action === "bye_quiet") return twiml(say(P.quietBye) + "<Hangup/>");
  const tryNo = Math.max(1, Math.floor(Number(query.get("try") ?? "1")) || 1);
  const silences = Math.max(0, Number(query.get("s") ?? "0") || 0);
  const again = (why: string) => {
    const next = wrongCodeAction(tryNo);
    return next.action === "retry"
      ? twiml(gather(next.tryNo, silences, why + " " + P.tryAgain))
      : twiml(say(why + " " + P.wrongCodeBye) + "<Hangup/>");
  };
  if (step.action !== "lookup") return again(P.wrongCode);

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
  // v6.16: when the host anchored the opening to a moment the phone line opens with the room; otherwise the 15-minute floor stays.
  const opensAt = win.startsAt - (party.opens_anchor_label ? opensMinutes(party.virtual_opens_minutes) : Math.max(opensMinutes(party.virtual_opens_minutes), 15)) * 60_000;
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
    return twiml(say(notYetMessage(win.startsAt, opensAt, party.timezone, now, anchorWords(party))) + "<Hangup/>");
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
