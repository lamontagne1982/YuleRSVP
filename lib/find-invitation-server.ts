import "server-only";
import { dialinFor } from "@/lib/dialin";
import { STATUS_LABEL, type FoundInvitation } from "@/lib/find-invitation";
import { formatPartyDate, formatPartyTime } from "@/lib/format";
import { publicHostName } from "@/lib/host-name";
import { timeZoneCity } from "@/lib/party-time";

/** One row from find_my_invitations / my_invitations_v620 (private.invitation_summary in 017). */
export type InvitationSummaryRow = {
  token: string;
  guest_name: string | null;
  title: string;
  host_name: string | null;
  party_date: string;
  party_time: string | null;
  timezone: string | null;
  status: string | null;
  in_person: boolean | null;
  online: boolean | null;
  dialin_code: string | null;
  today: boolean | null;
  past: boolean | null;
};

const TOKEN_RE = /^[A-Za-z0-9_-]{16,200}$/;

/** Only the fields a guest may see about their own invitation, ready to show. Drops anything malformed. */
export function toFoundInvitation(r: InvitationSummaryRow): FoundInvitation | null {
  if (!r || typeof r.token !== "string" || !TOKEN_RE.test(r.token) || typeof r.title !== "string") return null;
  const status = (["accepted", "tentative", "declined", "pending"] as const).find((s) => s === r.status) ?? "pending";
  const online = r.online === true;
  const url = "/invite/" + encodeURIComponent(r.token);
  return {
    guestName: (r.guest_name ?? "").trim().slice(0, 80),
    title: r.title.slice(0, 120),
    host: publicHostName(r.host_name),
    date: /^\d{4}-\d{2}-\d{2}/.test(r.party_date ?? "") ? formatPartyDate(r.party_date.slice(0, 10)) : "",
    time: r.party_time ? formatPartyTime(r.party_time) : null,
    zone: r.timezone ? timeZoneCity(r.timezone) + " time" : null,
    inviteUrl: url,
    joinUrl: online && r.today === true && status !== "declined" ? url + "/live" : null,
    status,
    statusLabel: STATUS_LABEL[status],
    inPerson: r.in_person === true,
    online,
    phone: online ? dialinFor(r.dialin_code) : null,
    today: r.today === true,
    past: r.past === true,
  };
}
