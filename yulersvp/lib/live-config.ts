/** Shared by server pages and routes: is the live room configured? (No secrets returned.) */
export function isLiveConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET,
  );
}

/** LiveKit room name for a card. */
export function liveRoomName(cardId: string): string {
  return `yule-${cardId}`;
}

export const HOST_IDENTITY_PREFIX = "host-";
