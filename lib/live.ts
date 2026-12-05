import "server-only";
import { AccessToken, RoomServiceClient, TrackSource } from "livekit-server-sdk";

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
}): Promise<string> {
  const env = liveEnv();
  if (!env) throw new Error("LiveKit is not configured");
  const token = new AccessToken(env.apiKey, env.apiSecret, {
    identity: opts.identity,
    name: opts.name,
    ttl: Math.max(300, Math.min(opts.ttlSeconds, 12 * 3600)),
    metadata: JSON.stringify({ role: opts.role }),
    attributes: { role: opts.role },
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
    canUpdateOwnMetadata: false,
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
