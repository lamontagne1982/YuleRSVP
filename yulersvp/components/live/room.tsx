"use client";

import {
  RoomAudioRenderer,
  VideoTrack,
  isTrackReference,
  useConnectionState,
  useDataChannel,
  useIsMuted,
  useIsSpeaking,
  useLocalParticipant,
  useMediaDevices,
  useParticipantInfo,
  useParticipants,
  useRoomContext,
  useStartAudio,
  useTracks,
  type TrackReferenceOrPlaceholder,
} from "@livekit/components-react";
import { ConnectionState, Track, type LocalVideoTrack } from "livekit-client";
import { useCallback, useEffect, useRef, useState } from "react";
import { setLiveRoomLocked } from "@/app/cards/[id]/actions";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { HOST_IDENTITY_PREFIX } from "@/lib/live-config";
import { idleAction } from "@/lib/form-state";
import { DockButton, FrameDecor, LiveTopBar, REACTIONS, type Reaction } from "./shared";

type Floating = { id: number; emoji: Reaction; x: number; drift: number };

function isHostIdentity(identity: string | undefined) {
  return Boolean(identity?.startsWith(HOST_IDENTITY_PREFIX));
}

/* ------------------------------------------------------------------------- */

function Tile({
  trackRef,
  facing,
  canModerate,
  onModerate,
}: {
  trackRef: TrackReferenceOrPlaceholder;
  facing: "user" | "environment";
  canModerate: boolean;
  onModerate: (identity: string, action: "mute" | "remove", name: string) => void;
}) {
  const participant = trackRef.participant;
  const { name, identity } = useParticipantInfo({ participant });
  const speaking = useIsSpeaking(participant);
  const micMuted = useIsMuted({ participant, source: Track.Source.Microphone });
  const camMuted = useIsMuted(trackRef);
  const hasVideo = isTrackReference(trackRef) && !camMuted;
  const host = isHostIdentity(identity);
  const label = name || "Guest";
  const local = participant.isLocal;
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close the moderation menu on Escape or a click elsewhere.
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  return (
    <div
      className={`relative min-h-0 overflow-hidden rounded-[1.4rem] bg-pine-900 transition-shadow duration-300 ${
        speaking
          ? "shadow-[0_0_0_2px_var(--color-gold),0_0_42px_-6px_rgb(201_162_39/0.65)]"
          : "shadow-[0_20px_50px_-28px_rgb(0_0_0/0.9)] ring-1 ring-white/10"
      }`}
    >
      {hasVideo ? (
        <VideoTrack
          trackRef={trackRef}
          className={`h-full w-full object-cover ${local && facing === "user" ? "-scale-x-100" : ""}`}
        />
      ) : (
        <div className="flex h-full min-h-32 w-full items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(45,92,69,0.6),transparent_70%)]">
          <Avatar name={label} className={`h-[clamp(3.5rem,14vmin,6.5rem)] w-[clamp(3.5rem,14vmin,6.5rem)] text-[clamp(1.25rem,5vmin,2.25rem)] ring-4 transition ${speaking ? "ring-gold" : "ring-gold/25"}`} />
        </div>
      )}
      <FrameDecor glow={speaking} />

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/55 to-transparent p-3 pt-10">
        <span className="flex min-w-0 items-center gap-1.5 rounded-full bg-black/35 py-1 pr-3 pl-1.5 text-[13px] font-semibold text-cream backdrop-blur-md">
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${micMuted ? "bg-berry" : speaking ? "bg-gold text-pine-950" : "bg-white/15"}`}
          >
            <Icon name={micMuted ? "micOff" : "mic"} className="h-3 w-3" strokeWidth={2.2} />
          </span>
          <span className="truncate">
            {label}
            {local && !host ? " (you)" : ""}
          </span>
          {host && (
            <>
              <span className="ml-0.5 hidden rounded-full bg-gold/90 px-1.5 py-px text-[10px] font-bold tracking-wider text-pine-950 uppercase sm:inline">
                Host
              </span>
              <Icon name="star" className="h-3 w-3 shrink-0 text-gold-300 sm:hidden" />
              <span className="sr-only sm:hidden">(host)</span>
            </>
          )}
        </span>
      </div>

      {canModerate && !local && !host && identity && (
        <div ref={menuRef} className="absolute top-2.5 left-2.5 z-10">
          <button
            type="button"
            onClick={() => setMenu((m) => !m)}
            aria-label={`Options for ${label}`}
            aria-expanded={menu}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-cream backdrop-blur-md hover:bg-black/60"
          >
            <Icon name="more" className="h-4 w-4" />
          </button>
          {menu && (
            <div className="mt-1.5 w-44 overflow-hidden rounded-2xl bg-cream text-sm text-pine shadow-lift ring-1 ring-gold/40">
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left hover:bg-parchment"
                onClick={() => {
                  setMenu(false);
                  onModerate(identity, "mute", label);
                }}
              >
                <Icon name="micOff" className="h-4 w-4 text-muted" /> Mute mic
              </button>
              <button
                type="button"
                className="flex w-full items-center gap-2 border-t border-line/40 px-3.5 py-2.5 text-left text-berry hover:bg-berry/5"
                onClick={() => {
                  setMenu(false);
                  onModerate(identity, "remove", label);
                }}
              >
                <Icon name="x" className="h-4 w-4" /> Remove from room
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------- */

function gridColumns(n: number) {
  return {
    sm: n <= 2 ? 1 : 2,
    lg: n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4,
  };
}

export function PartyRoom({
  title,
  isHost,
  cardId,
  locked: initialLocked,
  onLeave,
}: {
  title: string;
  isHost: boolean;
  cardId?: string;
  locked: boolean;
  onLeave: () => void;
}) {
  const room = useRoomContext();
  const connection = useConnectionState();
  const participants = useParticipants();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  const cameras = useMediaDevices({ kind: "videoinput" });
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [reactionsOpen, setReactionsOpen] = useState(false);
  const [floating, setFloating] = useState<Floating[]>([]);
  const [locked, setLocked] = useState(initialLocked);
  const lastSent = useRef(0);
  const nextId = useRef(1);
  const { mergedProps: startAudioProps, canPlayAudio } = useStartAudio({ room, props: {} });

  const tracks = useTracks([{ source: Track.Source.Camera, withPlaceholder: true }], { onlySubscribed: false });
  const ordered = [...tracks].sort((a, b) => {
    const ah = isHostIdentity(a.participant.identity) ? 0 : 1;
    const bh = isHostIdentity(b.participant.identity) ? 0 : 1;
    return ah - bh;
  });
  const cols = gridColumns(ordered.length);
  const rows = Math.ceil(ordered.length / cols.lg);

  const spawn = useCallback((emoji: Reaction) => {
    const id = nextId.current++;
    setFloating((list) => [...list.slice(-24), { id, emoji, x: 10 + Math.random() * 80, drift: (Math.random() - 0.5) * 80 }]);
    window.setTimeout(() => setFloating((list) => list.filter((f) => f.id !== id)), 3200);
  }, []);

  const { send } = useDataChannel("reactions", (msg) => {
    const emoji = new TextDecoder().decode(msg.payload) as Reaction;
    if ((REACTIONS as readonly string[]).includes(emoji)) spawn(emoji);
  });

  function react(emoji: Reaction, at: number) {
    if (at - lastSent.current < 350) return;
    lastSent.current = at;
    spawn(emoji);
    void send(new TextEncoder().encode(emoji), { reliable: false }).catch(() => {});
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

  async function moderate(identity: string, action: "mute" | "remove", name: string) {
    if (action === "remove" && !window.confirm(`Remove ${name} from the room?`)) return;
    const res = await fetch("/api/live/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId, identity, action }),
    }).catch(() => null);
    const body = res ? ((await res.json().catch(() => ({}))) as { error?: string }) : {};
    if (!res?.ok) toast(body.error ?? "That didn't work. Try again.", "error");
    else toast(action === "mute" ? `${name} is muted` : `${name} was removed`);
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

  // Close the reactions tray on Escape.
  useEffect(() => {
    if (!reactionsOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setReactionsOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reactionsOpen]);

  const mobileLike = cameras.length > 1 || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0);

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      <RoomAudioRenderer />
      <LiveTopBar
        title={title}
        right={
          <div className="flex items-center gap-2">
            {locked && (
              <span className="hidden items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-cream sm:inline-flex">
                <Icon name="lock" className="h-3 w-3" /> Locked
              </span>
            )}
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
          <Icon name="radio" className="h-4 w-4 text-berry" /> Tap to hear everyone
        </button>
      )}

      <main
        className="live-grid min-h-0 flex-1 px-3 pb-2 sm:px-5"
        style={{ "--cs": cols.sm, "--rs": Math.ceil(ordered.length / cols.sm), "--cl": cols.lg, "--rl": rows } as React.CSSProperties}
      >
        {ordered.map((trackRef) => (
          <Tile
            key={`${trackRef.participant.identity}-${trackRef.source}`}
            trackRef={trackRef}
            facing={facing}
            canModerate={isHost}
            onModerate={moderate}
          />
        ))}
      </main>

      {ordered.length === 1 && (
        <p className="pointer-events-none absolute inset-x-0 top-24 z-10 text-center text-sm text-cream/70">
          {isHost ? "Waiting for guests to join…" : "You're the first one here. Others will pop in soon."}
        </p>
      )}

      {/* Floating reactions */}
      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true">
        {floating.map((f) => (
          <span
            key={f.id}
            className="live-reaction absolute bottom-24 text-4xl"
            style={{ left: `${f.x}%`, "--drift": `${f.drift}px` } as React.CSSProperties}
          >
            {f.emoji}
          </span>
        ))}
      </div>

      {/* Dock */}
      <div className="relative z-40 flex justify-center px-3 pt-2 pb-[max(env(safe-area-inset-bottom),0.9rem)]">
        {reactionsOpen && (
          <div className="absolute bottom-full mb-1 flex gap-1 rounded-full bg-pine-950/85 p-1.5 ring-1 ring-white/10 backdrop-blur-xl motion-safe:animate-toast-in">
            {REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={(event) => react(emoji, event.timeStamp)}
                className="flex h-11 w-11 items-center justify-center rounded-full text-2xl transition hover:scale-110 hover:bg-white/10 active:scale-95"
                aria-label={`Send ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2 rounded-full bg-pine-950/80 p-2 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.9)] ring-1 ring-white/10 backdrop-blur-xl">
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
              void localParticipant
                .setCameraEnabled(!isCameraEnabled, { facingMode: facing })
                .catch(() => toast("Camera unavailable", "error"))
            }
          />
          {mobileLike && isCameraEnabled && <DockButton icon="flip" label="Flip camera" onClick={() => void flip()} />}
          <DockButton
            icon="smile"
            label="Reactions"
            onClick={() => setReactionsOpen((o) => !o)}
            active={!reactionsOpen}
            pressed={reactionsOpen}
          />
          {isHost && (
            <DockButton
              icon={locked ? "lock" : "unlock"}
              label={locked ? "Unlock room" : "Lock room"}
              onClick={() => void toggleLock()}
              active={!locked}
              pressed={locked}
            />
          )}
          <span className="mx-0.5 h-8 w-px bg-white/10" aria-hidden="true" />
          <button
            type="button"
            onClick={onLeave}
            aria-label="Leave the party"
            className="flex h-12 items-center gap-2 rounded-full bg-berry px-5 text-sm font-semibold text-cream transition hover:bg-berry-600 focus-visible:ring-4 focus-visible:ring-gold/50 focus-visible:outline-none sm:h-[3.25rem]"
          >
            <Icon name="leave" className="h-4.5 w-4.5" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </div>
    </div>
  );
}
