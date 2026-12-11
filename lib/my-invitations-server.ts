import "server-only";
import type { ServerClient } from "@/lib/auth";
import { isSchemaOutdated } from "@/lib/db-error";
import type { FoundInvitation } from "@/lib/find-invitation";
import { toFoundInvitation, type InvitationSummaryRow } from "@/lib/find-invitation-server";

export type MyInvitations = { verified: boolean; items: FoundInvitation[]; ok: boolean };

/**
 * v6.20 "Parties you're invited to": invitations on OTHER people's parties sent to this
 * account's confirmed email (or confirmed phone). Each item is only the guest's own view:
 * their link (/invite/<token>), the host's full name, when, their reply and the phone line.
 * Uses my_invitations_v620 (017); on an older database, the v6.11 my_invitations.
 */
export async function loadMyInvitations(supabase: ServerClient): Promise<MyInvitations> {
  const res = await supabase.rpc("my_invitations_v620");
  let data = res.data as { verified?: boolean; items?: InvitationSummaryRow[] } | null;
  if (res.error) {
    if (!isSchemaOutdated(res.error)) return { verified: false, items: [], ok: false };
    const old = await supabase.rpc("my_invitations");
    if (old.error) return { verified: false, items: [], ok: false };
    data = old.data as typeof data;
  }
  const items = (data?.items ?? []).map(toFoundInvitation).filter((x): x is FoundInvitation => x !== null);
  return { verified: data?.verified === true, items, ok: true };
}
