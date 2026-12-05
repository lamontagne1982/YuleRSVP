"use client";

import {
  RoomAudioRenderer,
  VideoTrack,
  isTrackReference,
  useChat,
  useConnectionState,
  useDataChannel,
  useIsMuted,
  useIsSpeaking,
  useLocalParticipant,
  useMediaDevices,
  useParticipants,
  useRoomContext,
  useSpeakingParticipants,
  useStartAudio,
  useTracks,
  type TrackReferenceOrPlaceholder,
} from "@livekit/components-react";
import { ConnectionState, RoomEvent, Track, type LocalVideoTrack, type Participant, type RemoteParticipant } from "livekit-client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { setLiveRoomLocked } from "@/app/cards/[id]/actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { idleAction } from "@/lib/form-state";
import { HOST_IDENTITY_PREFIX } from "@/lib/live-config";
import { PAGE_SIZE, STRIP_SIZE, gridColumns, orderTiles, resolveView, stageIdentity, type Screen, type ViewMode } from "./layout";
import { ATTR, DockButton, LiveTopBar, REACTIONS, type Reaction } from "./shared";
import { SidePanel, type ChatLine, type PersonRow } from "./side-panel";
import { RoomStage, TileView, type ModerateAction } from "./tile";

type Floating = { id: number; emoji: Reaction; x: number; drift: number };

const isHostIdentity = (identity: string | undefined) => Boolean(identity?.startsWith(HOST_IDENTITY_PREFIX));
const attr = (p: Participant, key: string) => p.attributes?.[key]?.trim() || null;

function subscribeScreen(cb: () => void) {
  const a = window.matchMedia("(min-width: 640px)");
  const b = window.matchMedia("(min-width: 1024px)");
  a.addEventListener("change", cb);
  b.addEventListener("change", cb);
  return () => {
    a.removeEventListener("change", cb);
    b.removeEventListener("change", cb);
  };
}
function readScreen(): Screen {
  if (window.matchMedia("(min-width: 1024px)").matches) return "desktop";
  if (window.matchMedia("(min-width: 640px)").matches) return "tablet";
  return "phone";
}
export function useScreen(): Screen {
  return useSyncExternalStore(subscribeScreen, readScreen, () => "desktop");
}

/** Live wrapper: hooks for one participant, rendered by TileView. */
function LiveTile({
  trackRef,
  facing,
  compact,
  hand,
  spotlit,
  canModerate,
  onModerate,
}: {
  trackRef: TrackReferenceOrPlaceholder;
  facing: "user" | "environment";
  compact: boolean;
  hand: boolean;
  spotlit: boolean;
  canModerate: boolean;
  onModerate: (identity: string, action: ModerateAction, name: string) => void;
}) {
  const p = trackRef.participant;
  const speaking = useIsSpeaking(p);
  const micMuted = useIsMuted({ participant: p, source: Track.Source.Microphone });
  const camMuted = useIsMuted(trackRef);
  const hasVideo = isTrackReference(trackRef) && !camMuted;
  const partyCam = attr(p, ATTR.cam) === "party";
  const name = p.name || "Guest";
  return (
    <TileView
      name={name}
      from={attr(p, ATTR.from)}
      isHost={isHostIdentity(p.identity)}
      partyCam={partyCam}
      local={p.isLocal}
      speaking={speaking}
      micMuted={micMuted}
      hand={hand}
      spotlit={spotlit}
      compact={compact}
      canModerate={canModerate}
      onModerate={(action) => onModerate(p.identity, action, name)}
      video={
        hasVideo ? (
          <VideoTrack
            trackRef={trackRef}
            className={`h-full w-full ${partyCam && !compact ? "object-contain bg-black" : "object-cover"} ${p.isLocal && facing === "user" ? "-scale-x-100" : ""}`}
          />
        ) : null
      }
    />
  );
}

export function PartyRoom({
  title,
  isHost,
  cardId,
  locked: initialLocked,
  partyCam = false,
  onLeave,
}: {
  title: string;
  isHost: boolean;
  cardId?: string;
  locked: boolean;
  /** This device is the host's party cam (wide shot of the room, rear camera). */
  partyCam?: boolean;
  onLeave: () => void;
}) {
  const room = useRoomContext();
  const connection = useConnectionState();
  const participants = useParticipants();
  useSpeakingParticipants(); // re-render when the active speaker changes
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  const cameras = useMediaDevices({ kind: "videoinput" });
  const screen = useScreen();
  const [facing, setFacing] = useState<"user" | "environment">(partyCam ? "environment" : "user");
  const [reactionsOpen, setReactionsOpen] = useState(false);
  const [floating, setFloating] = useState<Floating[]>([]);
  const [locked, setLocked] = useState(initialLocked);
  const [view, setView] = useState<ViewMode>("auto");
  const [page, setPage] = useState(0);
  const [panel, setPanel] = useState<null | "chat" | "people">(null);
  const [seenChat, setSeenChat] = useState(0);
  const [hands, setHands] = useState<Record<string, number>>({});
  const [myHand, setMyHand] = useState(false);
  const lastSent = useRef(0);
  const nextId = useRef(1);
  const { mergedProps: startAudioProps, canPlayAudio } = useStartAudio({ room, props: {} });

  /* ---- spotlight: the host's own attribute, so late joiners see it too ---- */
  const spotlight = participants.find((p) => isHostIdentity(p.identity) && attr(p, ATTR.spotlight))?.attributes?.[ATTR.spotlight] ?? null;

  /* ---- raised hands over a reliable data topic ---- */
  const { send: sendHand } = useDataChannel("hand", (msg) => {
    const id = msg.from?.identity;
    if (!id) return;
    const up = new TextDecoder().decode(msg.payload) === "1";
    setHands((h) => {
      if (up === Boolean(h[id])) return h;
      const next = { ...h };
      if (up) next[id] = Date.now();
      else delete next[id];
      return next;
    });
    if (up && isHost && msg.from) toast(`${msg.from.name || "A guest"} raised a hand`, "info");
  });
  const { send: sendLower } = useDataChannel("lower-hand", (msg) => {
    if (!isHostIdentity(msg.from?.identity)) return; // only the host can lower hands
    setMyHand(false);
    toast("The host lowered your hand");
    void sendHand(new TextEncoder().encode("0"), { reliable: true }).catch(() => {});
  });

  // Tell newcomers my hand is up; forget people who leave.
  useEffect(() => {
    const onJoin = (p: RemoteParticipant) => {
      if (myHand) void sendHand(new TextEncoder().encode("1"), { reliable: true, destinationIdentities: [p.identity] }).catch(() => {});
    };
    const onLeft = (p: RemoteParticipant) =>
      setHands((h) => {
        if (!h[p.identity]) return h;
        const next = { ...h };
        delete next[p.identity];
        return next;
      });
    room.on(RoomEvent.ParticipantConnected, onJoin);
    room.on(RoomEvent.ParticipantDisconnected, onLeft);
    return () => {
      room.off(RoomEvent.ParticipantConnected, onJoin);
      room.off(RoomEvent.ParticipantDisconnected, onLeft);
    };
  }, [room, myHand, sendHand]);

  function toggleHand() {
    const up = !myHand;
    setMyHand(up);
    void sendHand(new TextEncoder().encode(up ? "1" : "0"), { reliable: true }).catch(() => toast("Couldn't reach the room", "error"));
  }
  const handOf = (identity: string, isLocal: boolean) => (isLocal ? (myHand ? 1 : null) : (hands[identity] ?? null));

  /* ---- reactions ---- */
  const spawn = useCallback((emoji: Reaction) => {
    const id = nextId.current++;
    setFloating((list) => [...list.slice(-24), { id, emoji, x: 10 + Math.random() * 80, drift: (Math.random() - 0.5) * 80 }]);
    window.setTimeout(() => setFloating((list) => list.filter((f) => f.id !== id)), 3200);
  }, []);
  const { send: sendReaction } = useDataChannel("reactions", (msg) => {
    const emoji = new TextDecoder().decode(msg.payload) as Reaction;
    if ((REACTIONS as readonly string[]).includes(emoji)) spawn(emoji);
  });
  function react(emoji: Reaction, at: number) {
    if (at - lastSent.current < 350) return;
    lastSent.current = at;
    spawn(emoji);
    void sendReaction(new TextEncoder().encode(emoji), { reliable: false }).catch(() => {});
  }

  /* ---- chat (not stored; only people in the room see it) ---- */
  const { chatMessages, send: sendChat, isSending } = useChat();
  const lines: ChatLine[] = chatMessages.map((m) => ({
    id: m.id,
    from: m.from?.name || "Guest",
    mine: m.from?.identity === localParticipant.identity,
    text: m.message,
    at: m.timestamp,
  }));
  const unread = panel === "chat" ? 0 : Math.max(0, lines.filter((l) => !l.mine).length - seenChat);
  function openPanel(tab: "chat" | "people") {
    if (panel === tab) {
      setPanel(null);
      return;
    }
    setPanel(tab);
    if (tab === "chat") setSeenChat(lines.filter((l) => !l.mine).length);
  }

  /* ---- tiles ---- */
  const tracks = useTracks([{ source: Track.Source.Camera, withPlaceholder: true }], { onlySubscribed: false });
  const items = useMemo(
    () =>
      tracks.map((t) => {
        const p = t.participant;
        return {
          key: `${p.identity}-${t.source}`,
          trackRef: t,
          identity: p.identity,
          isLocal: p.isLocal,
          isHost: isHostIdentity(p.identity),
          partyCam: attr(p, ATTR.cam) === "party",
          handAt: null as number | null,
          lastSpokeAt: p.lastSpokeAt ? p.lastSpokeAt.getTime() : null,
          joinedAt: p.joinedAt ? p.joinedAt.getTime() : 0,
        };
      }),
    [tracks],
  );
  const withHands = items.map((i) => ({ ...i, handAt: handOf(i.identity, i.isLocal) }));
  const ordered = orderTiles(withHands, spotlight);
  const hasPartyCam = ordered.some((i) => i.partyCam);
  const mode = resolveView(view, { spotlight: Boolean(spotlight), partyCam: hasPartyCam, count: ordered.length });
  const stageId = stageIdentity(ordered, spotlight);
  const stageKey = ordered.find((i) => i.identity === stageId)?.key ?? null;

  const people: PersonRow[] = participants
    .map((p) => ({
      identity: p.identity,
      name: p.name || "Guest",
      from: attr(p, ATTR.from),
      isHost: isHostIdentity(p.identity),
      isLocal: p.isLocal,
      partyCam: attr(p, ATTR.cam) === "party",
      micMuted: !p.isMicrophoneEnabled,
      hand: Boolean(handOf(p.identity, p.isLocal)),
      spotlit: spotlight === p.identity,
    }))
    .sort((a, b) => Number(b.hand) - Number(a.hand) || Number(b.isHost) - Number(a.isHost) || a.name.localeCompare(b.name));
  const handCount = people.filter((p) => p.hand).length;

  /* ---- host tools ---- */
  async function admin(body: Record<string, unknown>) {
    const res = await fetch("/api/live/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId, ...body }),
    }).catch(() => null);
    const json = res ? ((await res.json().catch(() => ({}))) as { error?: string; muted?: number }) : {};
    if (!res?.ok) {
      toast(json.error ?? "That didn't work. Try again.", "error");
      return null;
    }
    return json;
  }

  async function moderate(identity: string, action: ModerateAction, name: string) {
    if (action === "spotlight" || action === "unspotlight") {
      try {
        await localParticipant.setAttributes({ [ATTR.spotlight]: action === "spotlight" ? identity : "" });
        toast(action === "spotlight" ? `${name} is in the spotlight` : "Spotlight off");
        if (action === "spotlight" && view === "gallery") setView("auto");
      } catch {
        toast("Couldn't change the spotlight", "error");
      }
      return;
    }
    if (action === "lower") {
      void sendLower(new TextEncoder().encode("1"), { reliable: true, destinationIdentities: [identity] }).catch(() => {});
      setHands((h) => {
        const next = { ...h };
        delete next[identity];
        return next;
      });
      return;
    }
    if (action === "remove" && !window.confirm(`Remove ${name} from the room?`)) return;
    const ok = await admin({ identity, action });
    if (ok) toast(action === "mute" ? `${name} is muted` : `${name} was removed`);
  }

  async function muteAll() {
    if (!window.confirm("Mute everyone except you? They can unmute themselves.")) return;
    const ok = await admin({ action: "mute_all" });
    if (ok) toast(ok.muted ? `Muted ${ok.muted} ${ok.muted === 1 ? "person" : "people"}` : "Everyone is already muted");
  }

  async function toggleLock() {
    if (!cardId) return;
    const fd = new FormData();
    fd.set("card_id", cardId);
    fd.set("value", String(!locked));
    const result = await setLiveRoomLocked(idleAction, fd);
    if (result.error) toast(result.error, "error");
    else {
      setLocked(!locked);
      toast(result.message ?? "Saved", locked ? "success" : "info");
    }
  }

  async function flip() {
    const pub = localParticipant.getTrackPublication(Track.Source.Camera);
    const track = pub?.track as LocalVideoTrack | undefined;
    if (!track) return;
    const next = facing === "user" ? "environment" : "user";
    try {
      await track.restartTrack({ facingMode: next });
      setFacing(next);
    } catch {
      toast("Couldn't switch cameras", "error");
    }
  }

  useEffect(() => {
    if (!reactionsOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setReactionsOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reactionsOpen]);

  const mobileLike = cameras.length > 1 || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0);
  const closePanel = useCallback(() => setPanel(null), []);

  return (
    <div className="room-glow relative flex h-dvh flex-col overflow-hidden">
      <RoomAudioRenderer />
      <div className="room-lights pointer-events-none absolute inset-x-0 top-0 h-4" aria-hidden="true" />
      <LiveTopBar
        title={title}
        subtitle={partyCam ? "Party cam" : undefined}
        right={
          <div className="flex items-center gap-2">
            {locked && (
              <span className="hidden items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-cream sm:inline-flex">
                <Icon name="lock" className="h-3 w-3" /> Locked
              </span>
            )}
            {handCount > 0 && (
              <button
                type="button"
                onClick={() => openPanel("people")}
                className="inline-flex items-center gap-1 rounded-full bg-gold px-2.5 py-1 text-xs font-bold text-pine-950"
              >
                <Icon name="hand" className="h-3.5 w-3.5" /> {handCount}
              </button>
            )}
            <button
              type="button"
              onClick={() => setView(mode === "gallery" ? "speaker" : "gallery")}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-cream hover:bg-white/20"
              aria-label={mode === "gallery" ? "Switch to speaker view" : "Switch to gallery view"}
            >
              <Icon name={mode === "gallery" ? "speaker" : "grid"} className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{mode === "gallery" ? "Speaker" : "Gallery"}</span>
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-berry px-2.5 py-1 text-xs font-semibold text-cream">
              <span className="h-1.5 w-1.5 rounded-full bg-cream motion-safe:animate-pulse" />
              Live · {participants.length}
            </span>
          </div>
        }
      />

      {connection === ConnectionState.Reconnecting && (
        <p className="relative z-20 mx-auto -mt-1 mb-2 rounded-full bg-gold px-3 py-1 text-xs font-semibold text-pine-950">Reconnecting…</p>
      )}
      {!canPlayAudio && (
        <button
          type="button"
          {...startAudioProps}
          style={undefined}
          className="relative z-20 mx-auto mb-2 inline-flex items-center gap-2 rounded-full bg-cream px-4 py-2 text-sm font-semibold text-pine shadow-lift"
        >
          <Icon name="volume" className="h-4 w-4 text-berry" /> Tap to hear everyone
        </button>
      )}

      <RoomStage
        mode={mode}
        items={ordered}
        stageKey={stageKey}
        page={page}
        pageSize={PAGE_SIZE[screen]}
        stripSize={STRIP_SIZE[screen]}
        columns={(n) => gridColumns(n, screen)}
        onPage={setPage}
        render={(item, compact) => (
          <LiveTile
            trackRef={item.trackRef}
            facing={facing}
            compact={compact}
            hand={Boolean(item.handAt)}
            spotlit={spotlight === item.identity}
            canModerate={isHost}
            onModerate={moderate}
          />
        )}
      />

      {ordered.length === 1 && (
        <p className="pointer-events-none absolute inset-x-0 top-24 z-10 text-center text-sm text-cream/75">
          {isHost ? "Waiting for guests to join…" : "You're the first one here. Others will pop in soon."}
        </p>
      )}

      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true">
        {floating.map((f) => (
          <span key={f.id} className="live-reaction absolute bottom-24 text-4xl" style={{ left: `${f.x}%`, "--drift": `${f.drift}px` } as React.CSSProperties}>
            {f.emoji}
          </span>
        ))}
      </div>

      {panel && (
        <SidePanel
          tab={panel}
          onTab={(t) => openPanel(t)}
          onClose={closePanel}
          messages={lines}
          onSend={(text) => void sendChat(text).catch(() => toast("Message didn't send", "error"))}
          sending={isSending}
          people={people}
          isHost={isHost}
          onModerate={(id, action, name) => void moderate(id, action, name)}
        />
      )}

      {/* Dock */}
      <div className="relative z-40 flex justify-center px-2 pt-2 pb-[max(env(safe-area-inset-bottom),0.9rem)]">
        {reactionsOpen && (
          <div className="absolute bottom-full mb-1 flex max-w-[calc(100vw-1rem)] gap-1 overflow-x-auto rounded-full bg-pine-950/85 p-1.5 ring-1 ring-white/10 backdrop-blur-xl motion-safe:animate-toast-in">
            {REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={(event) => react(emoji, event.timeStamp)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-2xl transition hover:scale-110 hover:bg-white/10 active:scale-95"
                aria-label={`Send ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
        <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-pine-950/80 p-1.5 min-[420px]:gap-1.5 min-[420px]:p-2 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.9)] ring-1 ring-white/10 backdrop-blur-xl sm:gap-2">
          <DockButton
            icon={isMicrophoneEnabled ? "mic" : "micOff"}
            label={isMicrophoneEnabled ? "Mute" : "Unmute"}
            active={isMicrophoneEnabled}
            pressed={!isMicrophoneEnabled}
            onClick={() => void localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled).catch(() => toast("Microphone unavailable", "error"))}
          />
          <DockButton
            icon={isCameraEnabled ? "video" : "videoOff"}
            label={isCameraEnabled ? "Turn off camera" : "Turn on camera"}
            active={isCameraEnabled}
            pressed={!isCameraEnabled}
            onClick={() =>
              void localParticipant.setCameraEnabled(!isCameraEnabled, { facingMode: facing }).catch(() => toast("Camera unavailable", "error"))
            }
          />
          {mobileLike && isCameraEnabled && <DockButton icon="flip" label="Flip camera" onClick={() => void flip()} />}
          {!partyCam && (
            <DockButton icon="hand" label={myHand ? "Lower hand" : "Raise hand"} onClick={toggleHand} active={!myHand} pressed={myHand} />
          )}
          <DockButton icon="smile" label="Reactions" onClick={() => setReactionsOpen((o) => !o)} active={!reactionsOpen} pressed={reactionsOpen} />
          <DockButton icon="chat" label="Chat" onClick={() => openPanel("chat")} active={panel !== "chat"} pressed={panel === "chat"} badge={unread} />
          <DockButton icon="users" label="People" onClick={() => openPanel("people")} active={panel !== "people"} pressed={panel === "people"} />
          {isHost && <DockButton icon="micOff" label="Mute everyone" onClick={() => void muteAll()} />}
          {isHost && (
            <DockButton icon={locked ? "lock" : "unlock"} label={locked ? "Unlock room" : "Lock room"} onClick={() => void toggleLock()} active={!locked} pressed={locked} />
          )}
          <span className="mx-0.5 h-8 w-px shrink-0 bg-white/10" aria-hidden="true" />
          <button
            type="button"
            onClick={onLeave}
            aria-label="Leave the party"
            className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-berry px-3 text-sm min-[420px]:h-12 min-[420px]:px-4 font-semibold text-cream transition hover:bg-berry-600 focus-visible:ring-4 focus-visible:ring-gold/50 focus-visible:outline-none sm:h-[3.25rem] sm:px-5"
          >
            <Icon name="leave" className="h-4.5 w-4.5" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </div>
    </div>
  );
}
