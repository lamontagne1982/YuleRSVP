import "server-only";
import type { ServerClient } from "@/lib/auth";
import { isSchemaOutdated } from "@/lib/db-error";
import { resolveHostName } from "@/lib/host-name";
import { canText, sendSms, smsConfigured, toE164 } from "@/lib/messaging/providers";
import { confirmRequestSms, invitationSms, reminderSms, santaSms, smsTime } from "@/lib/messaging/sms-copy";

/**
 * Host-triggered texts (v6.2, the registered A2P 10DLC campaign):
 *   confirm_request  "<Host> invited you to a party on YuleRSVP. Reply YES …"
 *   invitation       the invitation link again, only if the automatic one after YES failed
 *   reminder         "Reminder: The party is today at 7pm. …" (YES guests, party day)
 *   santa            "Your Secret Santa match is ready! …" (YES guests with a match)
 * Every send is claimed first with sms_host_claim, which checks ownership, YES,
 * STOP, the party date and rate limits in the database.
 */
export type HostSmsKind = "confirm_request" | "invitation" | "reminder" | "santa";
export const HOST_SMS_KINDS: readonly HostSmsKind[] = ["confirm_request", "invitation", "reminder", "santa"];

type Host = { supabase: ServerClient; userId: string; email: string | null; signupName?: string | null };
export type HostSmsOutcome = { ok: true; message: string } | { ok: false; error: string };

type Claim = { send_id: string; to_phone: string; token: string; party_time: string | null };

const SUCCESS: Record<HostSmsKind, string> = {
  confirm_request: "Confirmation text sent. Their invitation goes out automatically when they reply YES.",
  invitation: "Invitation link sent.",
  reminder: "Party-day reminder sent.",
  santa: "Secret Santa text sent.",
};

const last4 = (phone: string) => `•••${phone.slice(-4)}`;

export async function hostSendSms(host: Host, invitationId: string, kind: HostSmsKind, phoneInput?: string | null): Promise<HostSmsOutcome> {
  if (!HOST_SMS_KINDS.includes(kind)) return { ok: false, error: "Unknown text." };
  if (!smsConfigured()) {
    return { ok: false, error: "Texting isn't set up yet. Add the Twilio settings in Vercel, then redeploy." };
  }

  let hostName: string | null = null;
  let phone: string | null = null;
  if (kind === "confirm_request") {
    const { data: profile } = await host.supabase
      .from("profiles")
      .select("display_name, username")
      .eq("id", host.userId)
      .maybeSingle<{ display_name: string | null; username: string | null }>();
    const resolved = resolveHostName({ displayName: profile?.display_name, username: profile?.username, signupName: host.signupName, email: host.email });
    // The registered text starts with the host's name; never substitute other wording.
    if (resolved.neutral) return { ok: false, error: "Add your name in Account first. The text starts with it." };
    hostName = resolved.name;

    if (phoneInput && phoneInput.trim()) {
      phone = toE164(phoneInput);
      if (!phone || !canText(phone)) return { ok: false, error: "Enter a US or Canadian mobile number, like (555) 123-4567." };
    }
  }

  const { data, error } = await host.supabase.rpc("sms_host_claim", {
    p_invitation_id: invitationId,
    p_kind: kind,
    p_phone: phone,
  });
  if (error) {
    if (isSchemaOutdated(error)) return { ok: false, error: "Run migrations/005_v6.2.sql in Supabase first." };
    return { ok: false, error: error.code === "P0001" && error.message ? error.message : "Couldn't send that text. Please try again." };
  }
  const claim = data as Claim;

  let body: string;
  if (kind === "confirm_request") body = confirmRequestSms(hostName!);
  else if (kind === "invitation") body = invitationSms(claim.token);
  else if (kind === "santa") body = santaSms(claim.token);
  else {
    const time = smsTime(claim.party_time);
    if (!time) body = "";
    else body = reminderSms(time, claim.token);
  }

  const sent = body
    ? await sendSms({ to: claim.to_phone, body })
    : ({ ok: false, error: "The card has no start time" } as const);
  const { error: finishError } = await host.supabase.rpc("sms_finish_send", {
    p_send_id: claim.send_id,
    p_ok: sent.ok,
    p_provider_id: sent.ok ? sent.id : null,
    p_error: sent.ok ? null : sent.error,
  });
  if (finishError) console.error("sms_finish_send", finishError);

  if (!sent.ok) {
    console.error("hostSendSms", kind, sent.error);
    return { ok: false, error: `The text to ${last4(claim.to_phone)} didn't go through. Check the number and try again.` };
  }
  return { ok: true, message: SUCCESS[kind] };
}
