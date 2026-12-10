import "server-only";
import { AccessToken, DataPacket_Kind, RoomServiceClient, TrackSource } from "livekit-server-sdk";

export { isLiveConfigured, liveRoomName, HOST_IDENTITY_PREFIX } from "@/lib/live-config";

type LiveEnv = { url: string; apiKey: string; apiSecret: string };

function liveEnv(): LiveEnv | null {
  const url = process.env.NEXT_PUBLIC_LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  if (!url || !apiKey || !apiSecret) return null;
  return { url, apiKey, apiSecret };
}

export function liveServerUrl(): string | null {
  return liveEnv()?.url ?? null;
}

/** A short-lived room token. Hosts get roomAdmin; guests can only publish their camera and mic. */
export async function createLiveToken(opts: {
  room: string;
  identity: string;
  name: string;
  role: "host" | "guest";
  ttlSeconds: number;
  /** "Grandma · Boston": shown under the name. Set here so guests can't change it. */
  from?: string | null;
  /** This device is the host's party cam. */
  partyCam?: boolean;
}): Promise<string> {
  const env = liveEnv();
  if (!env) throw new Error("LiveKit is not configured");
  const token = new AccessToken(env.apiKey, env.apiSecret, {
    identity: opts.identity,
    name: opts.name,
    ttl: Math.max(300, Math.min(opts.ttlSeconds, 12 * 3600)),
    metadata: JSON.stringify({ role: opts.role }),
    attributes: {
      role: opts.role,
      ...(opts.from ? { from: opts.from } : {}),
      ...(opts.partyCam ? { cam: "party" } : {}),
    },
  });
  token.addGrant({
    room: opts.room,
    roomJoin: true,
    roomAdmin: opts.role === "host",
    roomCreate: opts.role === "host",
    canPublish: true,
    canPublishSources: [TrackSource.CAMERA, TrackSource.MICROPHONE],
    canSubscribe: true,
    canPublishData: true,
    // Hosts set their own "spotlight" attribute; guests can't rename themselves.
    canUpdateOwnMetadata: opts.role === "host",
  });
  return token.toJwt();
}

function roomService(): RoomServiceClient {
  const env = liveEnv();
  if (!env) throw new Error("LiveKit is not configured");
  const httpUrl = env.url.replace(/^ws(s?):\/\//, "http$1://");
  return new RoomServiceClient(httpUrl, env.apiKey, env.apiSecret);
}

export async function muteParticipantMic(room: string, identity: string): Promise<boolean> {
  const svc = roomService();
  const participant = await svc.getParticipant(room, identity);
  const mics = participant.tracks.filter((t) => t.source === TrackSource.MICROPHONE && !t.muted);
  await Promise.all(mics.map((t) => svc.mutePublishedTrack(room, identity, t.sid, true)));
  return mics.length > 0;
}

/** Mute every unmuted microphone in the room except the hosts'. Returns how many were muted. */
export async function muteEveryone(room: string, hostPrefix: string): Promise<number> {
  const svc = roomService();
  const list = await svc.listParticipants(room);
  let muted = 0;
  await Promise.all(
    list
      .filter((p) => !p.identity.startsWith(hostPrefix))
      .flatMap((p) =>
        p.tracks
          .filter((t) => t.source === TrackSource.MICROPHONE && !t.muted)
          .map(async (t) => {
            await svc.mutePublishedTrack(room, p.identity, t.sid, true);
            muted++;
          }),
      ),
  );
  return muted;
}

export async function removeParticipant(room: string, identity: string): Promise<void> {
  await roomService().removeParticipant(room, identity);
}

/** Which video settings are missing (names only, never values). */
export function missingLiveEnv(): string[] {
  return (["NEXT_PUBLIC_LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"] as const).filter((name) => !process.env[name]);
}

/**
 * Ask the video server for its room list: proves the URL is reachable and the
 * API key and secret are accepted. Times out after 8 seconds.
 */
export async function pingLiveServer(): Promise<{ ok: true } | { ok: false; reason: "unreachable" | "rejected" | "timeout" }> {
  const svc = roomService();
  const timeout = new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), 8000));
  try {
    const result = await Promise.race([svc.listRooms().then(() => "ok" as const), timeout]);
    return result === "ok" ? { ok: true } : { ok: false, reason: "timeout" };
  } catch (error) {
    const text = String((error as { message?: string; status?: number })?.message ?? error);
    const status = (error as { status?: number })?.status;
    if (status === 401 || status === 403 || /unauthori[sz]ed|invalid.*(token|key)|signature/i.test(text)) {
      return { ok: false, reason: "rejected" };
    }
    return { ok: false, reason: "unreachable" };
  }
}

/** Clean a "joining from" label: plain text, 40 characters. */
export function cleanFrom(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
  return v || null;
}

/* v6.7 breakout rooms */

/** How many people are in each of these rooms (rooms nobody is in are 0). */
export async function roomCounts(rooms: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = Object.fromEntries(rooms.map((r) => [r, 0]));
  if (rooms.length === 0) return out;
  const list = await roomService().listRooms(rooms);
  for (const r of list) out[r.name] = r.numParticipants;
  return out;
}

/** Send a small message to everyone in a room from the server (no-op if the room is empty). */
export async function sendRoomMessage(room: string, topic: string, payload: Record<string, unknown>): Promise<void> {
  const data = new TextEncoder().encode(JSON.stringify(payload));
  try {
    await roomService().sendData(room, data, DataPacket_Kind.RELIABLE, { topic });
  } catch (error) {
    // An empty breakout room doesn't exist on the server yet; nothing to tell.
    const status = (error as { status?: number })?.status;
    if (status !== 404) throw error;
  }
}

/* v6.11 party day: who's in the room now */

export type RoomPerson = { name: string; phone: boolean; host: boolean; joinedAt: number };

/** First names of everyone in the main room (phone callers marked), oldest first. Empty if nobody is in. */
export async function roomPeople(room: string, hostPrefix: string): Promise<RoomPerson[]> {
  try {
    const list = await roomService().listParticipants(room);
    return list
      .map((p) => {
        const phone = Number(p.kind) === 3; // ParticipantInfo_Kind.SIP
        const raw = (p.name || "").trim();
        const first = raw.split(/\s+/)[0]?.slice(0, 24) || "";
        return {
          name: phone ? (first && !/^\+?\d/.test(first) && !/phone/i.test(first) ? first : "A caller") : first || "A guest",
          phone,
          host: p.identity.startsWith(hostPrefix),
          joinedAt: Number(p.joinedAt ?? 0) * 1000,
        };
      })
      .filter((p) => p.name !== "Party")
      .sort((a, b) => a.joinedAt - b.joinedAt);
  } catch (error) {
    const status = (error as { status?: number })?.status;
    if (status === 404) return [];
    throw error;
  }
}

/**
 * v6.14 phone dial-in: is someone in this LiveKit room right now (for example the host who
 * opened it early)? true / false, or null if LiveKit didn't answer within timeoutMs or errored,
 * so the caller falls back to the normal opening-time rule. Never throws.
 */
export async function roomHasPeople(room: string, timeoutMs = 2000): Promise<boolean | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), timeoutMs);
    });
    const rooms = await Promise.race([roomService().listRooms([room]), timeout]);
    if (rooms === null) return null;
    return rooms.some((r) => r.name === room && Number(r.numParticipants) > 0);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
