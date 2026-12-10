"use client";

import { MomentCelebration } from "@/components/party-day";
import { ScheduleSheet } from "./schedule-sheet";
import type { Moment } from "@/lib/moments";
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
import { ConnectionState, ParticipantKind, RoomEvent, Track, type LocalVideoTrack, type Participant, type RemoteParticipant } from "livekit-client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { setLiveRoomLocked } from "@/app/cards/[id]/actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { idleAction } from "@/lib/form-state";
import { HOST_IDENTITY_PREFIX } from "@/lib/live-config";
import { PAGE_SIZE, STRIP_SIZE, gridColumns, orderTiles, resolveView, stageIdentity, type Screen, type ViewMode } from "./layout";
import { ATTR, DockButton, LiveTopBar, REACTIONS, type Reaction } from "./shared";
import { SidePanel, type ChatLine, type PersonRow } from "./side-panel";
import { SharedPanel } from "./shared-panel";
import type { ShareActor } from "@/components/shared-items/share-composer";
import { SHARED_TOPIC, type SharedItem } from "@/lib/shared-items";
import { RoomStage, TileView, type ModerateAction } from "./tile";
import type { BreakoutPublic } from "@/lib/breakouts";
import type { TrackerKind } from "@/lib/occasions";
import { showPanelTabs, type PanelTab } from "@/lib/room-panels";
import { BreakoutBar, CookPanel, PanelTabs, RecallBanner, RoomsSheet, SantaCountdown, SantaPanel, SantaShareRow, useBreakoutList, useRoomShow, type ShowState } from "./room-extras";

type Floating = { id: number; emoji: Reaction; x: number; drift: number };

const isHostIdentity = (identity: string | undefined) => Boolean(identity?.startsWith(HOST_IDENTITY_PREFIX));
const attr = (p: Participant, key: string) => p.attributes?.[key]?.trim() || null;
/** v6.9: people who dialed in by phone show as "Phone guest" (plus the last 4 digits), never the full number. */
const personName = (p: Participant) => {
  if (p.kind === ParticipantKind.SIP) {
    const last4 = (attr(p, "yule.caller") ?? "").replace(/\D/g, "").slice(-4);
    return last4.length === 4 ? `Phone guest ···${last4}` : "Phone guest";
  }
  return p.name || "Guest";
};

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
  const name = personName(p);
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
  inviteToken,
  locked: initialLocked,
  partyCam = false,
  onLeave,
  breakout = null,
  onHop,
  santa = false,
  tracker = "santa",
  moments = [],
  timeZone = null,
  schedule = [],
  scheduleZone = null,
  mine = [],
}: {
  /** v6.16: the party's moments with times, for the Schedule side panel (Now / Up next). */
  schedule?: Moment[];
  scheduleZone?: string | null;
  /** v6.16: the keys this guest picked. */
  mine?: string[];
  /** v6.12: the party's time zone (Where's Santa stays on the far side of the Earth). */
  timeZone?: string | null;
  /** v6.11: moments the host can start ("Gift exchange"): everyone sees a small celebration. */
  moments?: { key: string; label: string }[];
  title: string;
  isHost: boolean;
  cardId?: string;
  /** Guest's invitation token, for shared items. */
  inviteToken?: string;
  locked: boolean;
  /** This device is the host's party cam (wide shot of the room, rear camera). */
  partyCam?: boolean;
  onLeave: () => void;
  /** v6.7: the breakout room this connection is in (null = main room). */
  breakout?: BreakoutPublic | null;
  /** v6.7: move to another room (null = main room), keeping camera and mic as they are. */
  onHop?: (room: BreakoutPublic | null, media: { camOn: boolean; micOn: boolean }) => void;
  /** v6.7: the occasion has a holiday tracker (v6.13: Christmas or Easter). */
  santa?: boolean;
  /** v6.13: which one: Santa (Christmas) or the Easter Bunny (Easter). */
  tracker?: TrackerKind;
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
  const [panel, setPanel] = useState<null | "chat" | "people" | "shared">(null);
  const [composing, setComposing] = useState(false);
  const [sharedItems, setSharedItems] = useState<SharedItem[]>([]);
  const [sharedError, setSharedError] = useState<string | null>(null);
  const [sharedUnseen, setSharedUnseen] = useState(0);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [pages, setPages] = useState<Record<string, number>>({});
  /** v6.13: the presenter's zoom and scroll per document. */
  const [views, setViews] = useState<Record<string, { zoom: number; x: number; y: number }>>({});
  /* ---- v6.7: rooms, Santa tracker, Cook together ---- */
  const [overlay, setOverlay] = useState<null | "rooms" | "santa" | "cook" | "schedule">(breakout?.name === "Santa watch" ? "santa" : null);
  const [cookId, setCookId] = useState<string | null>(null);
  const [showUnseen, setShowUnseen] = useState(0);
  const overlayPanelRef = useRef<{ panel: typeof panel; overlay: typeof overlay }>({ panel: null, overlay: null });
  useEffect(() => {
    overlayPanelRef.current = { panel, overlay };
  }, [panel, overlay]);
  const onShowChange = useCallback((next: ShowState, prev: ShowState) => {
    const free = overlayPanelRef.current.panel === null && overlayPanelRef.current.overlay === null;
    // Someone looking at the Share list is already following along, so Cook together takes over from it.
    const onShared = overlayPanelRef.current.panel === "shared" && overlayPanelRef.current.overlay === null;
    if (next.cook && next.cook.id !== prev.cook?.id) {
      setCookId(next.cook.id);
      if (free || onShared) {
        setPanel(null);
        setOverlay("cook");
      }
      else {
        setShowUnseen((n) => n + 1);
        toast("The host started Cook together. Open it from Share.", "info");
      }
    } else if (next.santa && !prev.santa) {
      if (free) setOverlay("santa");
      else {
        setShowUnseen((n) => n + 1);
        toast("The host is showing Santa's tracker. Open it from Share.", "info");
      }
    } else if (!next.santa && prev.santa && !next.countdownTo) {
      // The host stopped sharing: close the tracker for everyone else too.
      setOverlay((o) => (o === "santa" ? null : o));
    }
  }, []);
  const { show, update: updateShow } = useRoomShow(isHost, onShowChange);
  const { list: roomList, refresh: refreshRooms } = useBreakoutList(isHost ? { cardId } : { inviteToken }, !partyCam && Boolean(onHop));
  const [seenChat, setSeenChat] = useState(0);
  const [hands, setHands] = useState<Record<string, number>>({});
  const [myHand, setMyHand] = useState(false);
  const lastSent = useRef(0);
  const nextId = useRef(1);
  const { mergedProps: startAudioProps, canPlayAudio } = useStartAudio({ room, props: {} });

  /* ---- spotlight: the host's own attribute, so late joiners see it too ---- */
  const spotlight = participants.find((p) => isHostIdentity(p.identity) && attr(p, ATTR.spotlight))?.attributes?.[ATTR.spotlight] ?? null;

  /* ---- v6.11: arrivals ("Uncle Joe just arrived") and moment celebrations ---- */
  useEffect(() => {
    const onArrive = (p: RemoteParticipant) => {
      const phone = Number((p as unknown as { kind?: number }).kind) === 3;
      const first = (p.name || "").trim().split(/\s+/)[0] || (phone ? "A caller" : "Someone");
      if (first === "Party") return;
      toast(phone ? `${first} just joined by phone` : `${first} just arrived`, "info");
    };
    room.on(RoomEvent.ParticipantConnected, onArrive);
    return () => {
      room.off(RoomEvent.ParticipantConnected, onArrive);
    };
  }, [room]);
  const [celebrate, setCelebrate] = useState<{ label: string; at: number } | null>(null);
  const celebN = useRef(0);
  const { send: sendMoment } = useDataChannel("moment", (msg) => {
    if (!isHostIdentity(msg.from?.identity)) return;
    const label = new TextDecoder().decode(msg.payload).slice(0, 60);
    if (label) {
      setCelebrate({ label, at: ++celebN.current });
      markStarted(label);
    }
  });
  useEffect(() => {
    if (!celebrate) return;
    const t = window.setTimeout(() => setCelebrate(null), 4200);
    return () => window.clearTimeout(t);
  }, [celebrate]);
  const [startedKeys, setStartedKeys] = useState<string[]>([]);
  function markStarted(label: string) {
    const hit = schedule.find((m) => m.label === label);
    if (hit) setStartedKeys((list) => [...list.filter((k) => k !== hit.key), hit.key]);
  }
  const [momentMenu, setMomentMenu] = useState(false);
  function startMoment(label: string) {
    setMomentMenu(false);
    setCelebrate({ label, at: ++celebN.current });
    markStarted(label);
    void sendMoment(new TextEncoder().encode(label), { reliable: true }).catch(() => toast("Couldn't reach the room", "error"));
  }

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
  function openPanel(tab: "chat" | "people" | "shared") {
    if (panel === tab) {
      setPanel(null);
      return;
    }
    setOverlay(null);
    setPanel(tab);
    if (tab === "shared") setShowUnseen(0);
    if (tab === "shared") setSharedUnseen(0);
    if (tab === "chat") setSeenChat(lines.filter((l) => !l.mine).length);
  }

  /* ---- shared during the party (v6.5) ---- */
  const shareActor = useMemo<ShareActor | null>(
    () => (isHost && cardId ? { cardId } : inviteToken ? { token: inviteToken } : null),
    [isHost, cardId, inviteToken],
  );
  const shareQuery = shareActor ? ("token" in shareActor ? `token=${encodeURIComponent(shareActor.token)}` : `cardId=${shareActor.cardId}`) : "";
  const refreshShared = useCallback(async (): Promise<SharedItem[] | null> => {
    if (!shareQuery) return null;
    try {
      const res = await fetch(`/api/shared?${shareQuery}`, { cache: "no-store" });
      const body = (await res.json().catch(() => ({}))) as { items?: SharedItem[]; error?: string };
      if (!res.ok) {
        setSharedError(body.error ?? "Couldn't load shared items.");
        return null;
      }
      setSharedError(null);
      setSharedItems(body.items ?? []);
      return body.items ?? [];
    } catch {
      return null;
    }
  }, [shareQuery]);
  useEffect(() => {
    // First load once in the room; later updates arrive on the "shared" data topic.
    const t = window.setTimeout(() => void refreshShared(), 0);
    return () => window.clearTimeout(t);
  }, [refreshShared]);
  const sharedItemsRef = useRef(sharedItems);
  useEffect(() => {
    sharedItemsRef.current = sharedItems;
  }, [sharedItems]);
  const panelRef = useRef(panel);
  useEffect(() => {
    panelRef.current = panel;
  }, [panel]);
  const { send: sendShared } = useDataChannel(SHARED_TOPIC, (msg) => {
    let op = "";
    let data: { op?: string; id?: string; page?: number; zoom?: number; x?: number; y?: number } = {};
    try {
      data = JSON.parse(new TextDecoder().decode(msg.payload)) as typeof data;
      op = data.op ?? "";
    } catch {
      return;
    }
    if (op === "page") {
      // The presenter turned a page: follow along, and bring the slides up if nothing else is open.
      const id = typeof data.id === "string" ? data.id : null;
      const n = Number(data.page);
      if (!id || !Number.isInteger(n) || n < 1 || n > 5000) return;
      setPages((p) => ({ ...p, [id]: n }));
      const z = Number(data.zoom);
      const fx = Number(data.x);
      const fy = Number(data.y);
      if (Number.isFinite(z) && z >= 1 && z <= 3) {
        const clamp = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
        setViews((v) => ({ ...v, [id]: { zoom: z, x: clamp(fx), y: clamp(fy) } }));
      }
      if (panelRef.current === null || panelRef.current === "shared") {
        if (panelRef.current === null) setPanel("shared");
        setFocusId((f) => f ?? id);
      }
      if (!sharedItemsRef.current.some((i) => i.id === id)) void refreshShared();
      return;
    }
    if (op === "remove" && typeof data.id === "string") setFocusId((f) => (f === data.id ? null : f));
    void refreshShared().then(() => {
      if (op !== "add") return;
      const who = msg.from?.name || "Someone";
      if (panelRef.current === null) {
        setPanel("shared"); // nothing else open: show it right away
        setSharedUnseen(0);
      } else if (panelRef.current !== "shared") {
        setSharedUnseen((n) => n + 1);
        toast(`${who} shared something`, "info");
      }
    });
  });
  const announceShared = useCallback(
    (op: "add" | "remove" | "page", id: string, page?: number, view?: { zoom: number; x: number; y: number }) => {
      void sendShared(new TextEncoder().encode(JSON.stringify({ op, id, page, ...(view ?? {}) })), { reliable: true }).catch(() => undefined);
    },
    [sendShared],
  );
  const turnPage = useCallback(
    (id: string, page: number) => {
      setPages((p) => ({ ...p, [id]: page }));
      announceShared("page", id, page);
    },
    [announceShared],
  );
  /** v6.13: the presenter zoomed or scrolled: everyone's view follows (sent at most ~8 times a second). */
  const viewsRef = useRef(views);
  useEffect(() => {
    viewsRef.current = views;
  }, [views]);
  const changeView = useCallback(
    (id: string, v: { page: number; zoom: number; x: number; y: number }) => {
      setPages((p) => ({ ...p, [id]: v.page }));
      setViews((all) => ({ ...all, [id]: { zoom: v.zoom, x: v.x, y: v.y } }));
      announceShared("page", id, v.page, { zoom: v.zoom, x: v.x, y: v.y });
    },
    [announceShared],
  );
  // Someone joins mid-presentation: the presenter re-sends the page they're on.
  const pagesRef = useRef(pages);
  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);
  useEffect(() => {
    const onJoin = () => {
      for (const item of sharedItemsRef.current) {
        const page = pagesRef.current[item.id];
        if (item.kind === "pdf" && page && (isHost || item.mine)) announceShared("page", item.id, page, viewsRef.current[item.id]);
      }
    };
    room.on(RoomEvent.ParticipantConnected, onJoin);
    return () => {
      room.off(RoomEvent.ParticipantConnected, onJoin);
    };
  }, [room, isHost, announceShared]);
  const removeShared = useCallback(
    async (id: string) => {
      const q = shareActor && "token" in shareActor ? `?token=${encodeURIComponent(shareActor.token)}` : "";
      const res = await fetch(`/api/shared/${id}${q}`, { method: "DELETE" });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast(body.error ?? "Couldn't remove that", "error");
        return;
      }
      setSharedItems((items) => items.filter((i) => i.id !== id));
      setFocusId((f) => (f === id ? null : f));
      announceShared("remove", id);
      toast("Removed");
    },
    [shareActor, announceShared],
  );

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
      name: personName(p),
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

  function openOverlay(o: "rooms" | "santa" | "cook" | "schedule") {
    setPanel(null);
    setOverlay((cur) => (cur === o ? null : o));
    if (o === "rooms") void refreshRooms();
  }
  const hop = (target: BreakoutPublic | null) => {
    setOverlay(null);
    onHop?.(target, { camOn: isCameraEnabled, micOn: isMicrophoneEnabled });
  };
  const hostName = participants.find((p) => isHostIdentity(p.identity) && attr(p, ATTR.cam) !== "party")?.name || "the host";
  const cookItem = cookId ? sharedItems.find((i) => i.id === cookId && i.kind === "recipe") ?? null : null;
  // v6.13: room for the side panel, so it never covers anyone's face.
  // v6.15: tabs only when there is both a recipe and the occasion's tracker (lib/room-panels.ts).
  const panelTabs: PanelTab[] = [...(cookItem ? (["cook"] as const) : []), ...(santa ? (["tracker"] as const) : [])];
  const widePanel = overlay === "santa" || (overlay === "cook" && cookItem !== null) || (panel === "shared" && focusId !== null);
  const narrowPanel = !widePanel && (panel !== null || overlay === "rooms" || overlay === "schedule");
  const stageInset = widePanel
    ? "sm:mr-[calc(var(--side-w)+0.75rem)] max-sm:mb-[calc(56dvh-4.5rem)]"
    : narrowPanel
      ? "sm:mr-[25rem] max-sm:mb-[calc(56dvh-4.5rem)]"
      : "";
  const roomsAvailable = Boolean(onHop) && !partyCam && roomList.ready && (isHost || roomList.rooms.length > 0 || Boolean(breakout));
  const openRooms = roomList.rooms.filter((r) => r.open).length;
  const mobileLike = cameras.length > 1 || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0);
  const closePanel = useCallback(() => setPanel(null), []);

  return (
    <div className="room-glow relative flex h-dvh flex-col overflow-hidden" style={{ "--side-w": "min(44vw,34rem)" } as React.CSSProperties}>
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

      {breakout && <BreakoutBar room={breakout} count={participants.length} onBack={() => hop(null)} />}
      <RecallBanner active={Boolean(breakout)} onReturn={() => hop(null)} />
      {show.countdownTo && (
        <SantaCountdown
          key={show.countdownTo}
          to={show.countdownTo}
          tracker={tracker}
          onTakeoff={() => {
            if (isHost) updateShow({ santa: true });
            if (overlayPanelRef.current.panel === null) setOverlay("santa");
          }}
        />
      )}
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

      {/* v6.13: the faces move over for the side panel (never under it); on phones they sit above the sheet. */}
      <div className={"flex min-h-0 flex-1 flex-col transition-[margin] duration-300 " + stageInset} data-testid="room-stage">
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
      </div>

      {ordered.length === 1 && (
        <p className={`pointer-events-none absolute inset-x-0 z-10 px-4 text-center text-sm text-cream/75 ${breakout ? "top-40" : "top-24"}`}>
          {breakout ? `You're the first one in ${breakout.name}. Others can come in from Rooms.` : isHost ? "Waiting for guests to join…" : "You're the first one here. Others will pop in soon."}
        </p>
      )}

      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true">
        {floating.map((f) => (
          <span key={f.id} className="live-reaction absolute bottom-24 text-4xl" style={{ left: `${f.x}%`, "--drift": `${f.drift}px` } as React.CSSProperties}>
            {f.emoji}
          </span>
        ))}
      </div>

      {panel === "shared" && shareActor && (
        <SharedPanel
          actor={shareActor}
          isHost={isHost}
          items={sharedItems}
          loadError={sharedError}
          composing={composing}
          onCompose={setComposing}
          onShared={(id) => {
            setComposing(false);
            announceShared("add", id);
            void refreshShared().then((list) => {
              // New slides: open them for the presenter and put everyone on page 1.
              if (list?.some((i) => i.id === id && i.kind === "pdf")) {
                setFocusId(id);
                turnPage(id, 1);
              }
            });
            toast("Shared with everyone", "success");
          }}
          onRemove={removeShared}
          onClose={closePanel}
          focusId={focusId}
          onFocus={setFocusId}
          pages={pages}
          onPage={turnPage}
          views={views}
          onView={changeView}
          extras={
            santa ? (
              <SantaShareRow
                tracker={tracker}
                isHost={isHost}
                shared={show.santa}
                onOpen={() => openOverlay("santa")}
                onShare={() => {
                  updateShow({ santa: true });
                  openOverlay("santa");
                }}
                onCountdown={(m) => {
                  updateShow({ countdownTo: Date.now() + m * 60_000 });
                  setPanel(null);
                }}
              />
            ) : null
          }
          onCook={(id) => {
            setCookId(id);
            if (isHost) updateShow({ cook: { id, step: 0, timer: null } });
            openOverlay("cook");
          }}
        />
      )}
      {panel && panel !== "shared" && (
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

      {overlay === "schedule" && (
        <ScheduleSheet
          moments={schedule}
          zone={scheduleZone ?? timeZone}
          started={startedKeys}
          mine={mine}
          isHost={isHost}
          onStart={(m) => startMoment(m.label)}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay === "rooms" && (
        <RoomsSheet
          list={roomList}
          here={breakout}
          hereCount={participants.length}
          isHost={isHost}
          cardId={cardId}
          onJoin={(r) => (r?.id === breakout?.id || (!r && !breakout) ? setOverlay(null) : hop(r))}
          onClose={() => setOverlay(null)}
          onRefresh={() => void refreshRooms()}
          onAdmin={(body) => admin(body)}
        />
      )}
      {overlay === "santa" && (
        <SantaPanel
          tracker={tracker}
          tabs={showPanelTabs(panelTabs) ? <PanelTabs active="tracker" tracker={tracker} onPick={(t) => t === "cook" && setOverlay("cook")} /> : null}
          takeoffAt={show.countdownTo}
          timeZone={timeZone}
          isHost={isHost}
          onClose={() => setOverlay(null)}
          onStop={() => {
            updateShow({ santa: false, countdownTo: null });
            setOverlay(null);
          }}
        />
      )}
      {celebrate && <MomentCelebration key={celebrate.at} label={celebrate.label} />}
      {isHost && moments.length > 0 && !partyCam && (
        <div className="absolute top-16 right-3 z-40">
          <button type="button" className="btn btn-sm btn-gold shadow-lift" onClick={() => setMomentMenu((v) => !v)} aria-expanded={momentMenu} data-testid="start-moment">
            🎉 Start a moment
          </button>
          {momentMenu && (
            <ul className="mt-2 w-56 overflow-hidden rounded-2xl bg-cream text-pine shadow-lift ring-1 ring-gold/40">
              {moments.map((m) => (
                <li key={m.key}>
                  <button type="button" className="block w-full px-4 py-2.5 text-left text-sm font-semibold hover:bg-parchment" onClick={() => startMoment(m.label)}>
                    {m.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {overlay === "cook" && cookItem && (
        <CookPanel
          tabs={showPanelTabs(panelTabs) ? <PanelTabs active="cook" tracker={tracker} dark={false} onPick={(t) => t === "tracker" && setOverlay("santa")} /> : null}
          key={cookItem.id}
          item={cookItem}
          isHost={isHost}
          hostName={hostName}
          group={show.cook && show.cook.id === cookItem.id ? show.cook : null}
          onGroupStep={(step) => updateShow({ cook: { id: cookItem.id, step, timer: show.cook?.timer && show.cook.timer.step === step ? show.cook.timer : null } })}
          onGroupTimer={(timer) => show.cook && updateShow({ cook: { ...show.cook, timer } })}
          onStopGroup={() => {
            updateShow({ cook: null });
            setOverlay(null);
          }}
          onClose={() => setOverlay(null)}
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
          {shareActor && (
            <DockButton
              icon="book"
              label="Share"
              onClick={() => {
                // With nothing shared yet, go straight to the composer, unless the Santa tracker row should show first.
                if (panel !== "shared" && sharedItems.length === 0 && !santa) setComposing(true);
                openPanel("shared");
              }}
              active={panel !== "shared"}
              pressed={panel === "shared"}
              badge={sharedUnseen + showUnseen}
            />
          )}
{schedule.some((m) => m.at) && (
            <DockButton icon="clock" label="Schedule" onClick={() => openOverlay("schedule")} active={overlay !== "schedule"} pressed={overlay === "schedule"} />
          )}
          {roomsAvailable && (
            <DockButton icon="grid" label={breakout ? "Rooms (you're in a breakout room)" : "Rooms"} onClick={() => openOverlay("rooms")} active={overlay !== "rooms"} pressed={overlay === "rooms"} badge={breakout ? 0 : openRooms} />
          )}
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

