import "server-only";
import type { ServerClient } from "@/lib/auth";
import { isSchemaOutdated } from "@/lib/db-error";
import { sendSms, smsConfigured } from "@/lib/messaging/providers";
import { invitationSms, reminderSms, santaSms, smsTime } from "@/lib/messaging/sms-copy";
import { friendlyTextError } from "@/lib/messaging/sms-errors";
import { publicHostName } from "@/lib/host-name";

/**
 * Host-triggered texts (v6.3, the registered A2P 10DLC campaign). Only to
 * numbers that opted in with the checkbox on a YuleRSVP invitation page and
 * haven't replied STOP:
 *   invitation  "You're invited to a party. Details: … Reply STOP to opt out. Sent via YuleRSVP by <host>."
 *   reminder    "Reminder: The party is today at 7pm. Details: … " (party day, card has a time)
 *   santa       "Your Secret Santa match is ready! View details: …" (guest has a match)
 * Every send is claimed first with sms_host_claim, which checks ownership,
 * site-wide opt-in, STOP, the party date and rate limits in the database.
 */
export type HostSmsKind = "invitation" | "reminder" | "santa";
// v6.12: only the 4 registered texts (opt-in welcome + these 3). No gift/shop text.
export const HOST_SMS_KINDS: readonly HostSmsKind[] = ["invitation", "reminder", "santa"];

type Host = { supabase: ServerClient };
export type HostSmsOutcome = { ok: true; message: string } | { ok: false; error: string };

type Claim = { send_id: string; to_phone: string; token: string; party_time: string | null; host_name?: string | null };

const SUCCESS: Record<HostSmsKind, string> = {
  invitation: "Invitation text sent",
  reminder: "Party-day reminder sent",
  santa: "Secret Santa text sent",
};

const last4 = (phone: string) => `•••${phone.slice(-4)}`;

export async function hostSendSms(host: Host, invitationId: string, kind: HostSmsKind): Promise<HostSmsOutcome> {
  if (!HOST_SMS_KINDS.includes(kind)) return { ok: false, error: "Unknown text." };
  if (!smsConfigured()) {
    return { ok: false, error: "Texting isn't turned on for this site yet." };
  }

  const { data, error } = await host.supabase.rpc("sms_host_claim", { p_invitation_id: invitationId, p_kind: kind });
  if (error) {
    if (isSchemaOutdated(error)) return { ok: false, error: "Texting needs the site's latest database update (see UPDATE-6.3.md)." };
    return { ok: false, error: error.code === "P0001" && error.message ? error.message : "Couldn't send that text. Please try again." };
  }
  const claim = data as Claim;

  // v6.12: every text is signed "Sent via YuleRSVP by <host name>." (as registered).
  const hostName = publicHostName(claim.host_name);
  let body = "";
  if (kind === "invitation") body = invitationSms(claim.token, hostName);
  else if (kind === "santa") body = santaSms(claim.token, hostName);
  else {
    const time = smsTime(claim.party_time);
    if (time) body = reminderSms(time, claim.token, hostName);
  }

  const sent = body ? await sendSms({ to: claim.to_phone, body }) : ({ ok: false, error: "The card has no start time" } as const);
  const { error: finishError } = await host.supabase.rpc("sms_finish_send", {
    p_send_id: claim.send_id,
    p_ok: sent.ok,
    p_provider_id: sent.ok ? sent.id : null,
    p_error: sent.ok ? null : sent.error,
  });
  if (finishError) console.error("sms_finish_send", finishError);

  if (!sent.ok) {
    console.error("hostSendSms", kind, sent.error);
    return { ok: false, error: `The text to ${last4(claim.to_phone)} didn't go through. ${friendlyTextError(sent.error)}` };
  }
  return { ok: true, message: `${SUCCESS[kind]} to ${last4(claim.to_phone)}.` };
}
