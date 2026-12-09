import { NextResponse, type NextRequest } from "next/server";
import { dialinConfig } from "@/lib/dialin";
import { liveRoomName } from "@/lib/live-config";
import { validTwilioSignature } from "@/lib/messaging/providers";
import { formatZonedTime, opensMinutes, partyWindow } from "@/lib/party-time";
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
const say = (s: string) => '<Say voice="Polly.Joanna">' + xml(s) + "</Say>";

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
    say("We didn't hear a code. Please check your invitation and call again. Goodbye.") +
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
    return twiml(say("Sorry, phone dial-in isn't available. Please use the link in your invitation. Goodbye.") + "<Hangup/>");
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
    return twiml(gather(1, "Welcome to Yule R S V P. Please enter the seven digit party code from your invitation, then press pound."));
  }

  const again = (why: string) =>
    tryNo < 2
      ? twiml(gather(2, why + " Please enter the seven digit code again."))
      : twiml(say(why + " Please check the code on your invitation and call again. Goodbye.") + "<Hangup/>");

  if (!/^[0-9]{7}$/.test(digits)) return again("Sorry, that code didn't match a party.");

  const { data, error } = await createJobClient().rpc("dialin_lookup", { p_secret: process.env.CRON_SECRET, p_code: digits });
  if (error) {
    console.error("dialin_lookup", error.message);
    return twiml(say("Sorry, something went wrong on our end. Please try again in a minute. Goodbye.") + "<Hangup/>");
  }
  const party = (data ?? null) as Party | null;
  if (!party || !party.live_room_enabled) return again("Sorry, that code didn't match a party.");

  const win = partyWindow(party);
  const now = Date.now();
  if (!win) return again("Sorry, that code didn't match a party.");
  const opensAt = win.startsAt - Math.max(opensMinutes(party.virtual_opens_minutes), 15) * 60_000;
  if (now < opensAt) {
    return twiml(
      say("Thanks for calling. The party room opens at " + formatZonedTime(opensAt, party.timezone) + ", " + party.timezone.split("/").pop()?.replace(/_/g, " ") + " time. Please call back then. Goodbye.") +
        "<Hangup/>",
    );
  }
  if (now >= win.endsAt + 15 * 60_000) return twiml(say("Thanks for calling. This party has ended. Goodbye.") + "<Hangup/>");
  if (party.live_room_locked) return twiml(say("The host has paused new arrivals for a moment. Please call back in a few minutes. Goodbye.") + "<Hangup/>");

  const last4 = (params.From ?? "").replace(/\D/g, "").slice(-4);
  const uri =
    "sip:" + liveRoomName(party.card_id) + "@" + cfg.sipHost + ";transport=tcp" + (last4.length === 4 ? "?X-Yule-Caller=" + last4 : "");
  const title = (party.title ?? "the party").slice(0, 80);
  return twiml(
    say("Connecting you to " + title + ". Everyone will hear you, so say hello!") +
      '<Dial answerOnBridge="true" timeLimit="14400"><Sip username="' + xml(cfg.sipUser) + '" password="' + xml(cfg.sipPass) + '">' + xml(uri) + "</Sip></Dial>" +
      say("The call has ended. Thanks for joining. Goodbye."),
  );
}
