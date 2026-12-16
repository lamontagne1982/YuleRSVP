import { NextResponse, type NextRequest } from "next/server";
import { isSchemaOutdated } from "@/lib/db-error";
import { opensMinutes, partyWindow } from "@/lib/party-time";
import { createClient } from "@/lib/supabase/server";
import { loadHostName } from "@/lib/host-profile";
import { isDropInGuest } from "@/lib/moments-server";
import type { LiveAccess } from "@/lib/types";
import { isUuid } from "@/lib/validation";
import { cleanFrom, createLiveToken, isLiveConfigured, liveRoomName, liveServerUrl, HOST_IDENTITY_PREFIX } from "@/lib/live";
import { breakoutRoomName, type BreakoutPublic } from "@/lib/breakouts";
import { teamRoomName, type TeamsState } from "@/lib/teams";

/**
 * POST { inviteToken } → a guest token (identity = invitation id, name = guest name)
 * POST { cardId, partyCam? } → the signed-in host's token (room admin). Party cam
 *   is a second device showing the room; otherwise the host joins under their name.
 * Optional { from } on either: "Grandma · Boston", shown under the name.
 * v6.7: optional { breakoutId } on either → a token for that breakout room instead
 *   (same checks as the main room, plus the room must be open and allow this guest).
 * v6.24: optional { team } (a number) on either → a token for that team's own video space while the
 *   host has the teams apart. Guests only ever get their own team; the host or a co-host can visit any team.
 * No admin database key: guests are checked by the get_live_access RPC, hosts by RLS.
 */
export async function POST(request: NextRequest) {
  const json = (body: Record<string, unknown>, status = 200) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

  if (!isLiveConfigured()) {
    return json({ error: "Video isn't set up yet.", code: "not_configured" }, 503);
  }

  let body: { inviteToken?: unknown; cardId?: unknown; from?: unknown; partyCam?: unknown; breakoutId?: unknown; team?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }

  const breakoutId = typeof body.breakoutId === "string" && body.breakoutId ? body.breakoutId : null;
  if (breakoutId && !isUuid(breakoutId)) return json({ error: "That room could not be found.", code: "no_breakout" }, 404);
  const team = typeof body.team === "number" && Number.isInteger(body.team) && body.team >= 0 && body.team < 6 && !breakoutId ? body.team : null;
  if (body.team !== undefined && body.team !== null && team === null) return json({ error: "That team could not be found.", code: "no_team" }, 404);

  const supabase = await createClient();
  const now = Date.now();
  const serverUrl = liveServerUrl();

  // Host
  if (typeof body.cardId === "string") {
    if (!isUuid(body.cardId)) return json({ error: "Card not found" }, 404);
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;
    if (!userId) return json({ error: "Please sign in again." }, 401);

    const { data: card, error: cardError } = await supabase
      .from("cards")
      .select("id, party_date, party_time, party_end_time, timezone, live_room_enabled")
      .eq("id", body.cardId)
      .maybeSingle();
    if (cardError && isSchemaOutdated(cardError)) {
      return json({ error: "Video needs the site's latest database update (see the update notes).", code: "schema" }, 409);
    }
    if (!card) return json({ error: "Card not found" }, 404);
    if (!card.live_room_enabled) return json({ error: "Turn on the video room for this party first.", code: "disabled" }, 403);

    const win = partyWindow(card);
    const ttl = win && win.endsAt > now ? (win.endsAt - now) / 1000 + 3600 : 4 * 3600;
    // The party cam stays in the main room.
    const partyCam = body.partyCam === true && !breakoutId && team === null;
    let breakout: BreakoutPublic | null = null;
    if (breakoutId) {
      const { data: b } = await supabase.from("live_breakouts").select("id, name, emoji, grown_up_recommended").eq("id", breakoutId).eq("card_id", card.id).maybeSingle();
      if (!b) return json({ error: "That room could not be found.", code: "no_breakout" }, 404);
      breakout = { id: b.id, name: b.name, emoji: b.emoji, grownUp: b.grown_up_recommended };
    }
    let teamRoom: string | null = null;
    if (team !== null) {
      const { data: ts } = await supabase.rpc("team_state", { p_card: card.id, p_token: null });
      const t = (ts as { teams: TeamsState | null } | null)?.teams ?? null;
      if (!t || t.status !== "apart" || team >= t.names.length) return json({ error: "The teams are all together right now.", code: "no_team" }, 409);
      teamRoom = teamRoomName(card.id, t.id, team);
      breakout = { id: "team-" + team, name: t.names[team], emoji: null, grownUp: false, team };
    }
    // v6.5: the room shows "Daniel L." (never a username); "Host" if there's no name yet.
    const host = await loadHostName(supabase, { userId, email: typeof claimsData?.claims?.email === "string" ? claimsData.claims.email : null });
    const hostName = host.neutral ? "Host" : host.short;
    const token = await createLiveToken({
      room: teamRoom ?? (breakout ? breakoutRoomName(card.id, breakout.id) : liveRoomName(card.id)),
      // Two host devices (party cam + phone) need different identities.
      identity: `${HOST_IDENTITY_PREFIX}${userId}${partyCam ? ":cam" : ""}`,
      name: partyCam ? "Party cam" : hostName,
      role: "host",
      ttlSeconds: ttl,
      from: partyCam ? hostName : cleanFrom(body.from) ?? "Host",
      partyCam,
    });
    return json({ token, serverUrl, role: "host", breakout });
  }

  // Guest
  if (typeof body.inviteToken === "string" && body.inviteToken.length >= 16 && body.inviteToken.length <= 200) {
    const { data, error } = await supabase.rpc("get_live_access", { p_token: body.inviteToken });
    const access = (data ?? null) as LiveAccess | null;
    if (error || !access) return json({ error: "Invite not found" }, 404);
    // Migration 004: live_room_enabled already reflects this guest's invite type.
    if (access.can_join_virtually === false) {
      return json({ error: "The video room isn't part of your invitation.", code: "not_invited" }, 403);
    }
    if (!access.live_room_enabled) return json({ error: "This party doesn't have a video room.", code: "disabled" }, 403);
    const dropIn = access.rsvp_status !== "accepted" && (await isDropInGuest(supabase, body.inviteToken));
    if (access.rsvp_status === "declined" && !dropIn) {
      return json({ error: "You replied that you can't make it. Update your reply to join.", code: "declined" }, 403);
    }
    if ((access.rsvp_status === "pending" || access.rsvp_status === "tentative") && !dropIn) {
      return json({ error: "Reply Joining online on your invitation first.", code: "no_reply" }, 403);
    }
    if (access.live_room_locked) return json({ error: "The host has locked the room for now.", code: "locked" }, 423);

    const startsAt = Date.parse(access.starts_at);
    const endsAt = Date.parse(access.ends_at);
    const opensAt = startsAt - opensMinutes(access.virtual_opens_minutes) * 60_000;
    if (now < opensAt) {
      return json({ error: "The room isn't open yet.", code: "not_open", opensAt: new Date(opensAt).toISOString() }, 403);
    }
    if (now >= endsAt) return json({ error: "The party has ended. Thanks for coming!", code: "ended" }, 403);

    let breakout: BreakoutPublic | null = null;
    if (breakoutId) {
      const { data: list, error: listError } = await supabase.rpc("live_breakouts_for_token", { p_token: body.inviteToken });
      const rows = (listError || !Array.isArray(list) ? [] : list) as { id: string; name: string; emoji: string | null; grown_up: boolean }[];
      const b = rows.find((r) => r.id === breakoutId);
      if (!b) return json({ error: "That room is closed or not open to you.", code: "no_breakout" }, 403);
      breakout = { id: b.id, name: b.name, emoji: b.emoji, grownUp: b.grown_up };
    }
    let teamRoom: string | null = null;
    if (team !== null) {
      const { data: ts } = await supabase.rpc("team_state", { p_card: access.card_id, p_token: body.inviteToken });
      const t = (ts as { teams: TeamsState | null } | null)?.teams ?? null;
      // Guests never pick a team: only the one the host put them on, and only while the teams are apart.
      if (!t || t.status !== "apart" || t.mine !== team) return json({ error: "Your host hasn't sent you to that team.", code: "no_team" }, 403);
      teamRoom = teamRoomName(access.card_id, t.id, team);
      breakout = { id: "team-" + team, name: t.names[team], emoji: null, grownUp: false, team };
    }

    const token = await createLiveToken({
      room: teamRoom ?? (breakout ? breakoutRoomName(access.card_id, breakout.id) : liveRoomName(access.card_id)),
      identity: access.invitation_id,
      name: access.recipient_name,
      role: "guest",
      from: cleanFrom(body.from),
      ttlSeconds: (endsAt - now) / 1000 + 600,
    });
    return json({ token, serverUrl, role: "guest", breakout });
  }

  return json({ error: "Bad request" }, 400);
}
