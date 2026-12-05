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
