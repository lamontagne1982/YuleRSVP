import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validation";
import { isLiveConfigured, liveRoomName, sendRoomMessage } from "@/lib/live";
import { TEAMS_TOPIC, teamRoomName, type TeamsState } from "@/lib/teams";
import { isSchemaOutdated } from "@/lib/db-error";
import type { LiveAccess } from "@/lib/types";

/**
 * v6.24 host-made teams for Online Parties.
 * Guest: POST { inviteToken, action: "state" } → { teams } (their own team only).
 * Host or co-host: POST { cardId, action: "state" | "save" | "apart" | "together", names?, assignments?, activity? }.
 *   "apart" sends each team to its own video space; "together" brings everyone back to the main room.
 * Guests never choose or switch teams. The database functions check who may do what.
 */
export async function POST(request: NextRequest) {
  const json = (body: Record<string, unknown>, status = 200) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

  let body: { cardId?: unknown; inviteToken?: unknown; action?: unknown; names?: unknown; assignments?: unknown; activity?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const action = String(body.action ?? "state");
  if (!["state", "save", "apart", "together"].includes(action)) return json({ error: "Bad request" }, 400);
  const supabase = await createClient();

  if (typeof body.inviteToken === "string") {
    if (action !== "state" || body.inviteToken.length < 16 || body.inviteToken.length > 200) return json({ error: "Bad request" }, 400);
    const { data: access } = await supabase.rpc("get_live_access", { p_token: body.inviteToken });
    const a = (access ?? null) as LiveAccess | null;
    if (!a) return json({ error: "Invite not found" }, 404);
    const { data, error } = await supabase.rpc("team_state", { p_card: a.card_id, p_token: body.inviteToken });
    if (error) return json({ teams: null, error: isSchemaOutdated(error) ? "schema" : undefined });
    return json({ teams: ((data as { teams: TeamsState | null } | null)?.teams ?? null) });
  }

  if (typeof body.cardId !== "string" || !isUuid(body.cardId)) return json({ error: "Bad request" }, 400);
  const cardId = body.cardId;
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return json({ error: "Please sign in again." }, 401);

  if (action === "state") {
    const { data, error } = await supabase.rpc("team_state", { p_card: cardId, p_token: null });
    if (error) return json({ error: isSchemaOutdated(error) ? "Teams need the site's latest database update (see the update notes)." : "Not allowed" }, isSchemaOutdated(error) ? 409 : 403);
    return json({ teams: ((data as { teams: TeamsState | null } | null)?.teams ?? null) });
  }

  if (action === "save") {
    const names = Array.isArray(body.names) ? body.names.filter((n): n is string => typeof n === "string").slice(0, 6) : [];
    const assignments = body.assignments && typeof body.assignments === "object" && !Array.isArray(body.assignments) ? body.assignments : {};
    const activity = typeof body.activity === "string" ? body.activity.slice(0, 60) : null;
    const { data, error } = await supabase.rpc("team_save", { p_card: cardId, p_names: names, p_assignments: assignments, p_activity: activity });
    if (error) return json({ error: isSchemaOutdated(error) ? "Teams need the site's latest database update (see the update notes)." : "Couldn't save the teams. Please try again." }, 409);
    const t = data as TeamsState;
    // If the teams are already apart, tell everyone so people who moved go to their new team.
    if (t.status === "apart" && isLiveConfigured()) await notify(cardId, t, "changed");
    return json({ teams: t });
  }

  const { data, error } = await supabase.rpc("team_set_status", { p_card: cardId, p_status: action });
  if (error) return json({ error: /no_teams/.test(error.message) ? "Make the teams first." : "Couldn't do that. Please try again." }, 409);
  const t = data as TeamsState;
  if (isLiveConfigured()) await notify(cardId, t, action);
  return json({ teams: t });
}

async function notify(cardId: string, t: TeamsState, kind: string) {
  const rooms = [liveRoomName(cardId), ...t.names.map((_, i) => teamRoomName(cardId, t.id, i))];
  await Promise.all(rooms.map((r) => sendRoomMessage(r, TEAMS_TOPIC, { kind, status: t.status }).catch(() => undefined)));
}
