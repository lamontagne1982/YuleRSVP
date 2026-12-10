"use client";

import { useDataChannel, useRoomContext } from "@livekit/components-react";
import { RoomEvent, type RemoteParticipant } from "livekit-client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addBreakout } from "@/app/cards/[id]/breakout-actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { useNow } from "@/components/use-now";
import { RECALL_TOPIC, type BreakoutPublic } from "@/lib/breakouts";
import { HOST_IDENTITY_PREFIX } from "@/lib/live-config";
import { clockFarSide, type SantaClock } from "@/lib/santa/clock";
import type { TrackerKind } from "@/lib/occasions";
import { RoomGlobe } from "@/components/santa/room-globe";
import { amountParts } from "@/lib/recipe-import";
import { useSantaSnapshot } from "@/lib/santa/use-santa";
import { listLines, type SharedItem } from "@/lib/shared-items";

/* v6.7 video room extras: breakout rooms, the Santa tracker panel and Cook together. */

const isHostId = (identity: string | undefined) => Boolean(identity?.startsWith(HOST_IDENTITY_PREFIX));

/* -------------------------------------------------------------------------- */
/* Shared "show" state: what the host is showing everyone in this room          */
/* -------------------------------------------------------------------------- */

/** Data topic for the host's show state (re-sent to newcomers, like slide pages). */
export const SHOW_TOPIC = "show";

export type CookShow = { id: string; step: number; timer: { step: number; endsAt: number } | null };
export type ShowState = { santa: boolean; countdownTo: number | null; cook: CookShow | null };
const EMPTY_SHOW: ShowState = { santa: false, countdownTo: null, cook: null };

function parseShow(raw: Uint8Array): ShowState | null {
  try {
    const d = JSON.parse(new TextDecoder().decode(raw)) as Partial<ShowState>;
    const cook = d.cook && typeof d.cook.id === "string" && Number.isInteger(d.cook.step)
      ? {
          id: d.cook.id.slice(0, 64),
          step: Math.max(0, Math.min(200, d.cook.step)),
          timer: d.cook.timer && Number.isFinite(d.cook.timer.endsAt) && Number.isInteger(d.cook.timer.step) ? { step: d.cook.timer.step, endsAt: d.cook.timer.endsAt } : null,
        }
      : null;
    return { santa: d.santa === true, countdownTo: typeof d.countdownTo === "number" && Number.isFinite(d.countdownTo) ? d.countdownTo : null, cook };
  } catch {
    return null;
  }
}

/**
 * The host's show state for this room. Only messages from a host count; the host
 * re-sends it to anyone who joins later, so late joiners open on the same step.
 */
export function useRoomShow(isHost: boolean, onChange?: (next: ShowState, prev: ShowState) => void) {
  const room = useRoomContext();
  const [show, setShow] = useState<ShowState>(EMPTY_SHOW);
  const showRef = useRef(show);
  useEffect(() => {
    showRef.current = show;
  }, [show]);
  const { send } = useDataChannel(SHOW_TOPIC, (msg) => {
    if (!isHostId(msg.from?.identity)) return;
    const next = parseShow(msg.payload);
    if (!next) return;
    onChange?.(next, showRef.current);
    showRef.current = next;
    setShow(next);
  });
  const broadcast = useCallback(
    (next: ShowState, to?: string[]) => {
      void send(new TextEncoder().encode(JSON.stringify(next)), { reliable: true, ...(to ? { destinationIdentities: to } : {}) }).catch(() => undefined);
    },
    [send],
  );
  useEffect(() => {
    if (!isHost) return;
    const onJoin = (p: RemoteParticipant) => {
      const s = showRef.current;
      if (s.santa || s.countdownTo || s.cook) broadcast(s, [p.identity]);
    };
    room.on(RoomEvent.ParticipantConnected, onJoin);
    return () => {
      room.off(RoomEvent.ParticipantConnected, onJoin);
    };
  }, [room, isHost, broadcast]);
  const update = useCallback(
    (patch: Partial<ShowState>) => {
      if (!isHost) return;
      const next = { ...showRef.current, ...patch };
      showRef.current = next;
      setShow(next);
      broadcast(next);
    },
    [isHost, broadcast],
  );
  return { show, update };
}

/* -------------------------------------------------------------------------- */
/* Breakout rooms                                                              */
/* -------------------------------------------------------------------------- */

type RoomList = { ready: boolean; main: number | null; rooms: (BreakoutPublic & { open: boolean })[] };

/** The rooms this person may join, refreshed every 20 seconds (and on demand). */
export function useBreakoutList(actor: { cardId?: string; inviteToken?: string }, enabled: boolean) {
  const [list, setList] = useState<RoomList>({ ready: false, main: null, rooms: [] });
  const key = actor.cardId ? `c:${actor.cardId}` : actor.inviteToken ? `t:${actor.inviteToken}` : "";
  const refresh = useCallback(async () => {
    if (!key) return;
    try {
      const res = await fetch("/api/live/breakouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(key.startsWith("c:") ? { cardId: key.slice(2) } : { inviteToken: key.slice(2) }),
      });
      const body = (await res.json().catch(() => null)) as RoomList | null;
      if (res.ok && body) setList({ ready: body.ready === true, main: body.main ?? null, rooms: body.rooms ?? [] });
    } catch {
      /* offline: keep the last list */
    }
  }, [key]);
  useEffect(() => {
    if (!enabled) return;
    const first = window.setTimeout(() => void refresh(), 0);
    const id = window.setInterval(() => void refresh(), 20_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [enabled, refresh]);
  return { list, refresh };
}

/** Bottom sheet: Main room, then each open room with a Join button. */
export function RoomsSheet({
  list,
  here,
  hereCount,
  isHost,
  cardId,
  onJoin,
  onClose,
  onRefresh,
  onAdmin,
}: {
  list: RoomList;
  /** The breakout I'm in (null = main room). */
  here: BreakoutPublic | null;
  hereCount: number;
  isHost: boolean;
  cardId?: string;
  onJoin: (room: BreakoutPublic | null) => void;
  onClose: () => void;
  onRefresh: () => void;
  onAdmin: (body: Record<string, unknown>) => Promise<unknown>;
}) {
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const count = (n: number | null | undefined) => (typeof n === "number" ? `${n} ${n === 1 ? "person" : "people"}` : "");
  const visible = list.rooms.filter((r) => r.open || isHost);
  return (
    <aside
      aria-label="Rooms"
      data-testid="rooms-sheet"
      className="absolute inset-x-0 bottom-0 z-50 flex max-h-[56dvh] flex-col rounded-t-3xl bg-pine-950/95 text-cream shadow-[0_-20px_60px_-20px_rgb(0_0_0/0.9)] ring-1 ring-white/10 backdrop-blur-xl motion-safe:animate-toast-in sm:inset-y-3 sm:right-3 sm:left-auto sm:max-h-none sm:w-[24rem] sm:rounded-3xl"
    >
      <div className="flex items-center gap-2 border-b border-white/10 py-2 pr-2 pl-4">
        <h2 className="flex-1 font-display text-base font-semibold">Rooms</h2>
        <button type="button" onClick={onClose} aria-label="Close rooms" className="rounded-xl p-2 text-cream/70 hover:bg-white/10 hover:text-cream">
          <Icon name="x" className="h-4 w-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <p className="px-1 text-xs text-cream/60">Smaller video rooms for chatting in groups. You can come back to the main room any time.</p>
        <RoomRow
          emoji="🏠"
          name="Main room"
          detail={here ? count(list.main) : count(hereCount)}
          here={!here}
          onJoin={() => onJoin(null)}
        />
        {visible.map((r) => (
          <div key={r.id}>
            <RoomRow
              emoji={r.emoji || "🚪"}
              name={r.name}
              detail={[here?.id === r.id ? count(hereCount) : count(r.count), r.grownUp ? "Grown-up recommended" : "", !r.open ? "Closed" : ""].filter(Boolean).join(" · ")}
              here={here?.id === r.id}
              disabled={!r.open}
              onJoin={() => onJoin(r)}
            />
            {isHost && (
              <button
                type="button"
                className="mt-1 ml-14 text-xs font-semibold text-gold-300 hover:underline"
                onClick={() => void onAdmin({ action: r.open ? "room_close" : "room_open", breakoutId: r.id }).then(onRefresh)}
              >
                {r.open ? "Close this room (sends people back)" : "Open this room"}
              </button>
            )}
          </div>
        ))}
        {visible.length === 0 && <p className="px-1 py-3 text-sm text-cream/60">No other rooms are open right now.</p>}

        {isHost && (
          <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
            <button
              type="button"
              className="btn btn-gold w-full"
              data-testid="recall-all"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void onAdmin({ action: "recall" })
                  .then((r) => r && toast("Calling everyone back. They return in 20 seconds.", "success"))
                  .finally(() => setBusy(false));
              }}
            >
              <Icon name="users" className="h-4 w-4" /> Bring everyone back
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-light w-full"
              disabled={busy}
              onClick={() => void onAdmin({ action: "nudge" }).then((r) => r && toast("Asked everyone to come back when they're ready.", "info"))}
            >
              Ask to return (no timer)
            </button>
            {cardId && list.rooms.length < 12 && (
              <form
                className="flex gap-2 pt-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = newName.trim();
                  if (!name) return;
                  setNewName("");
                  void addBreakout(cardId, { name, grownUp: /kid/i.test(name) }).then((r) => {
                    if (r.ok) onRefresh();
                    else toast(r.error ?? "Couldn't add that room", "error");
                  });
                }}
              >
                <label htmlFor="room-add" className="sr-only">
                  New room name
                </label>
                <input
                  id="room-add"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={40}
                  placeholder="Add a room"
                  className="min-w-0 flex-1 rounded-xl bg-white/10 px-3 py-2 text-sm text-cream placeholder:text-cream/40 focus:ring-2 focus:ring-gold/60 focus:outline-none"
                />
                <button type="submit" className="btn btn-sm btn-outline-light" disabled={!newName.trim()}>
                  Add
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

function RoomRow({ emoji, name, detail, here, disabled = false, onJoin }: { emoji: string; name: string; detail: string; here: boolean; disabled?: boolean; onJoin: () => void }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl p-3 ring-1 ${here ? "bg-gold/15 ring-gold/40" : "bg-white/[0.06] ring-white/10"}`}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-xl" aria-hidden="true">
        {emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{name}</span>
        {detail && <span className="block text-xs text-cream/60">{detail}</span>}
      </span>
      {here ? (
        <span className="rounded-full bg-gold px-3 py-1 text-xs font-bold text-pine-950">You&apos;re here</span>
      ) : (
        <button type="button" className="btn btn-sm btn-gold min-h-11 px-4" onClick={onJoin} disabled={disabled} data-testid="room-join">
          Join
        </button>
      )}
    </div>
  );
}

/** Pinned at the top of a breakout: where you are, and a big way back. */
export function BreakoutBar({ room, count, onBack }: { room: BreakoutPublic; count: number; onBack: () => void }) {
  return (
    <div className="relative z-20 mx-auto mb-2 flex max-w-[calc(100vw-1rem)] flex-wrap items-center justify-center gap-2" data-testid="breakout-bar">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold text-cream ring-1 ring-white/15">
        <span aria-hidden="true">{room.emoji || "🚪"}</span>
        {room.name} · {count} {count === 1 ? "person" : "people"}
      </span>
      {room.grownUp && <span className="rounded-full bg-gold/20 px-2.5 py-1 text-xs font-semibold text-gold-300">Grown-up recommended</span>}
      <button type="button" onClick={onBack} className="btn btn-sm btn-gold min-h-11" data-testid="back-to-main">
        <Icon name="chevronRight" className="h-3.5 w-3.5 rotate-180" /> Back to main room
      </button>
    </div>
  );
}

/**
 * In a breakout: the host's "Bring everyone back" (20 second countdown, one
 * "Stay 1 more minute"), or a gentle "Ask to return" with no timer.
 */
export function RecallBanner({ active, onReturn }: { active: boolean; onReturn: () => void }) {
  const [recall, setRecall] = useState<{ endsAt: number | null; extended: boolean } | null>(null);
  const now = useNow();
  useDataChannel(RECALL_TOPIC, (msg) => {
    // Sent by the server (no sender) or by a host.
    if (msg.from && !isHostId(msg.from.identity)) return;
    let d: { kind?: string; seconds?: number } = {};
    try {
      d = JSON.parse(new TextDecoder().decode(msg.payload)) as typeof d;
    } catch {
      return;
    }
    const secs = Math.max(0, Math.min(120, Number(d.seconds) || 0));
    setRecall({ endsAt: d.kind === "recall" && secs > 0 ? Date.now() + secs * 1000 : null, extended: false });
  });
  const left = recall?.endsAt && now ? Math.max(0, Math.ceil((recall.endsAt - now) / 1000)) : null;
  const fired = useRef(false);
  useEffect(() => {
    if (left === 0 && !fired.current && active) {
      fired.current = true;
      onReturn();
    }
  }, [left, active, onReturn]);
  if (!recall || !active) return null;
  return (
    <div role="alert" className="absolute inset-x-3 top-20 z-[45] mx-auto max-w-md rounded-2xl bg-cream p-4 text-pine shadow-lift" data-testid="recall-banner">
      <p className="font-display text-lg font-semibold">
        {recall.endsAt ? `The host is calling everyone back. Returning in ${left ?? 20}…` : "The host asks everyone to come back to the main room."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-pine" onClick={onReturn}>
          Go back now
        </button>
        {recall.endsAt && !recall.extended && (
          <button type="button" className="btn btn-outline" onClick={() => setRecall({ endsAt: (recall.endsAt ?? Date.now()) + 60_000, extended: true })}>
            Stay 1 more minute
          </button>
        )}
        {!recall.endsAt && (
          <button type="button" className="btn btn-outline" onClick={() => setRecall(null)}>
            In a minute
          </button>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Santa tracker                                                               */
/* -------------------------------------------------------------------------- */

function useRoomClock(takeoffAt: number | null, timeZone: string | null, noLive = false): SantaClock | null {
  const [clock, setClock] = useState<SantaClock | null>(null);
  useEffect(() => {
    // v6.12: Santa stays over the far side of the Earth from the party (the middle of the night there).
    // Guests' pages don't know the party's zone; their own zone is close enough.
    const id = window.setTimeout(() => {
      const zone = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
      setClock(clockFarSide(Date.now(), performance.now(), zone, takeoffAt, { noLive }));
    }, 0);
    return () => window.clearTimeout(id);
  }, [takeoffAt, timeZone, noLive]);
  return clock;
}

/** The 2D map and a compact panel, the same on every screen in this room. */
/** v6.13: "Recipe | Where's Santa" at the top of the one side panel (cooking and the tracker share its spot). */
export function PanelTabs({ active, tracker, onPick, dark = true }: { active: "cook" | "tracker"; tracker: TrackerKind; onPick: (t: "cook" | "tracker") => void; dark?: boolean }) {
  const tabs: [("cook" | "tracker"), string][] = [
    ["cook", "🍲 Recipe"],
    ["tracker", tracker === "bunny" ? "🐰 Where's the Easter Bunny?" : "🛷 Where's Santa?"],
  ];
  return (
    <div className={"flex gap-1 p-1.5 " + (dark ? "bg-black/25" : "bg-parchment")} role="tablist" aria-label="Side panel" data-testid="panel-tabs">
      {tabs.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={active === id}
          onClick={() => onPick(id)}
          className={"flex-1 rounded-xl px-2 py-1.5 text-sm font-semibold transition " + (active === id ? "bg-gold text-pine-950" : dark ? "text-cream/75 hover:bg-white/10" : "text-pine/75 hover:bg-white")}
          data-testid={"panel-tab-" + id}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function SantaPanel({ takeoffAt, isHost, onClose, onStop, timeZone = null, tracker = "santa", tabs = null }: { takeoffAt: number | null; isHost: boolean; onClose: () => void; onStop: () => void; timeZone?: string | null; tracker?: TrackerKind; tabs?: React.ReactNode }) {
  const bunny = tracker === "bunny";
  const clock = useRoomClock(takeoffAt, timeZone, bunny);
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const snap = useSantaSnapshot(clock, reduced ? 1 : 4);
  const santa = snap?.santa;
  const place = santa ? [santa.over.city, santa.over.country].filter(Boolean).join(", ") : "";
  const [said, setSaid] = useState("");
  useEffect(() => {
    // Announce where Santa is once a minute (screen readers).
    const id = window.setInterval(() => setSaid(place ? `${bunny ? "The Easter Bunny" : "Santa"} is over ${place}` : ""), 60_000);
    return () => window.clearInterval(id);
  }, [place, bunny]);
  return (
    <aside
      aria-label={bunny ? "Easter Bunny tracker" : "Santa tracker"}
      data-testid="santa-panel"
      data-side-panel=""
      className="absolute inset-x-0 bottom-0 z-50 flex h-[56dvh] flex-col overflow-hidden rounded-t-3xl bg-[#071a33]/95 text-cream shadow-[0_-20px_60px_-20px_rgb(0_0_0/0.9)] ring-1 ring-white/10 backdrop-blur-xl motion-safe:animate-toast-in sm:inset-y-3 sm:right-3 sm:left-auto sm:h-auto sm:w-[var(--side-w,min(44vw,34rem))] sm:rounded-3xl"
    >
      {tabs}
      <div className="flex items-center gap-2 border-b border-white/10 py-2 pr-2 pl-4">
        <h2 className="flex-1 font-display text-base font-semibold">{bunny ? "🐰 Easter Bunny tracker" : "🛷 Santa tracker"}</h2>
        {!bunny && <a href="/santa" target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-light hidden lg:inline-flex">
          Big globe
        </a>}
        {isHost && (
          <button type="button" className="btn btn-sm btn-outline-light" onClick={onStop}>
            Stop sharing
          </button>
        )}
        <button type="button" onClick={onClose} aria-label={bunny ? "Close Easter Bunny tracker" : "Close Santa tracker"} className="rounded-xl p-2 text-cream/70 hover:bg-white/10 hover:text-cream">
          <Icon name="x" className="h-4 w-4" />
        </button>
      </div>
      <div className="relative min-h-0 flex-1">{clock && <RoomGlobe clock={clock} tracker={tracker} className="absolute inset-0" />}</div>
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
      {santa && (
        <div className="grid grid-cols-2 gap-2 border-t border-white/10 p-3 text-sm sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-gold-300 uppercase">
              {santa.phase === "preparing" ? "Getting ready at" : santa.phase === "home" ? "Home at" : bunny ? "The Easter Bunny is over" : "Santa is over"}
            </p>
            <p className="truncate font-display text-lg font-semibold">{santa.over.city}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-cream/55 uppercase">Next stop</p>
            <p className="truncate font-semibold">{santa.next ? santa.next.city : bunny ? "Home burrow" : "North Pole"}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-cream/55 uppercase">{bunny ? "Eggs delivered" : "Gifts delivered"}</p>
            <p className="font-semibold tabular-nums">{Math.round(santa.gifts).toLocaleString()}</p>
          </div>
          {clock?.mode === "demo" && <p className="col-span-2 text-xs text-cream/50 sm:col-span-3">{bunny ? "Over the far side of the world, where it's the middle of the night." : "Practice flight: on Christmas Eve this shows Santa's real trip."}</p>}
        </div>
      )}
    </aside>
  );
}

/** Gold overlay for everyone: "Santa leaves the North Pole in 04:59", then "Santa has taken off!". */
export function SantaCountdown({ to, onTakeoff, tracker = "santa" }: { to: number; onTakeoff: () => void; tracker?: TrackerKind }) {
  const now = useNow();
  const left = now ? Math.max(0, to - now) : null;
  const done = left === 0;
  const fired = useRef(false);
  useEffect(() => {
    if (done && !fired.current) {
      fired.current = true;
      onTakeoff();
    }
  }, [done, onTakeoff]);
  if (left === null || now === null || left > 15 * 60_000 || now - to > 8000) return null;
  const mm = String(Math.floor(left / 60_000)).padStart(2, "0");
  const ss = String(Math.floor((left % 60_000) / 1000)).padStart(2, "0");
  return (
    <div className="pointer-events-none absolute inset-x-0 top-20 z-[44] flex justify-center px-3" role="timer" aria-live="off" data-testid="santa-countdown">
      <div className="rounded-3xl bg-gold px-6 py-4 text-center text-pine-950 shadow-lift">
        {done ? (
          <p className="font-display text-2xl font-semibold">{tracker === "bunny" ? "The Easter Bunny is off! 🐰" : "Santa has taken off! 🛷"}</p>
        ) : (
          <>
            <p className="text-sm font-semibold">{tracker === "bunny" ? "The Easter Bunny sets off in" : "Santa leaves the North Pole in"}</p>
            <p className="font-display text-5xl leading-none font-semibold tabular-nums">
              {mm}:{ss}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** Built-in rows at the top of the Share panel: the Santa tracker. */
export function SantaShareRow({
  isHost,
  shared,
  onOpen,
  onShare,
  onCountdown,
  tracker = "santa",
}: {
  tracker?: TrackerKind;
  isHost: boolean;
  shared: boolean;
  onOpen: () => void;
  onShare: () => void;
  onCountdown: (minutes: number) => void;
}) {
  if (!isHost && !shared) return null;
  return (
    <div className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10" data-testid="santa-share-row">
      <p className="flex items-center gap-2 font-display text-base font-semibold">
        <span aria-hidden="true">{tracker === "bunny" ? "🐰" : "🛷"}</span> {tracker === "bunny" ? "Easter Bunny tracker" : "Santa tracker"}
      </p>
      <p className="mt-1 text-xs text-cream/60">
        {tracker === "bunny"
          ? isHost ? "Everyone in this room sees the Easter Bunny on the same globe. Light on phones." : "The host is showing the Easter Bunny."
          : isHost ? "Everyone in this room sees Santa's sleigh on the same map. Light on phones." : "The host is showing Santa's sleigh."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {isHost && !shared ? (
          <button type="button" className="btn btn-sm btn-gold" onClick={onShare}>
            Share with everyone
          </button>
        ) : (
          <button type="button" className="btn btn-sm btn-gold" onClick={onOpen}>
            Open
          </button>
        )}
        {isHost && (
          <>
            <button type="button" className="btn btn-sm btn-outline-light" onClick={() => onCountdown(1)}>
              Start a 1-minute countdown
            </button>
            <button type="button" className="btn btn-sm btn-outline-light" onClick={() => onCountdown(5)}>
              5-minute countdown
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Cook together                                                               */
/* -------------------------------------------------------------------------- */

/** "Bake for 12 minutes" → 12 (first number of minutes in a step, up to 4 hours). */
export function stepMinutes(step: string): number | null {
  const m = step.match(/(\d{1,3})(?:\s*(?:-|to)\s*\d{1,3})?\s*(?:min(?:ute)?s?|mins?)\b/i);
  if (m) return Math.min(240, Math.max(1, Number(m[1])));
  const h = step.match(/(\d)\s*(?:hours?|hrs?)\b/i);
  return h ? Math.min(240, Number(h[1]) * 60) : null;
}

function chime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.25, 0.5].forEach((t, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = [880, 1175, 1568][i];
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.6);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.7);
    });
    window.setTimeout(() => void ctx.close(), 1500);
  } catch {
    /* no sound */
  }
}

/** Keep the screen on while cooking (browsers that support it). */
function useWakeLock() {
  useEffect(() => {
    type Sentinel = { release: () => Promise<void> };
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Sentinel> } };
    if (!nav.wakeLock) return;
    let lock: Sentinel | null = null;
    let alive = true;
    const get = () =>
      void nav.wakeLock!
        .request("screen")
        .then((l) => {
          if (alive) lock = l;
          else void l.release();
        })
        .catch(() => undefined);
    get();
    const onVis = () => document.visibilityState === "visible" && get();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release().catch(() => undefined);
    };
  }, []);
}

function readTicks(id: string): number[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(`yule-cook:${id}`) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

/**
 * Cook together (spec 14): one big step at a time. Following the host is on by
 * default; anyone can go at their own pace and jump back to the group. The
 * ingredient ticks stay on this device. Timers are a shared end time, so screens agree.
 */
export function CookPanel({
  item,
  isHost,
  hostName,
  group,
  onGroupStep,
  onGroupTimer,
  onClose,
  onStopGroup,
  tabs = null,
}: {
  item: SharedItem;
  isHost: boolean;
  hostName: string;
  /** The host's step for this recipe (null when the host isn't cooking it with everyone). */
  group: CookShow | null;
  onGroupStep: (step: number) => void;
  onGroupTimer: (timer: { step: number; endsAt: number } | null) => void;
  onClose: () => void;
  onStopGroup: () => void;
  /** v6.13: "Recipe | Where's Santa" when the tracker shares this spot. */
  tabs?: React.ReactNode;
}) {
  useWakeLock();
  const ingredients = useMemo(() => listLines(item.ingredients), [item.ingredients]);
  const steps = useMemo(() => listLines(item.steps), [item.steps]);
  const [ticks, setTicks] = useState<number[]>(() => readTicks(item.id));
  const [following, setFollowing] = useState(true);
  const [ownStep, setOwnStep] = useState(0);
  const [ownTimer, setOwnTimer] = useState<{ step: number; endsAt: number } | null>(null);
  const [showIngredients, setShowIngredients] = useState(steps.length === 0);
  const followGroup = !isHost && following && group !== null;
  const step = Math.min(Math.max(0, isHost && group ? group.step : followGroup ? group!.step : ownStep), Math.max(0, steps.length - 1));
  const timer = (isHost && group) || followGroup ? group!.timer : ownTimer;
  const now = useNow();
  const left = timer && now ? Math.max(0, timer.endsAt - now) : null;
  const rang = useRef<number | null>(null);
  useEffect(() => {
    if (timer && left === 0 && rang.current !== timer.endsAt) {
      rang.current = timer.endsAt;
      chime();
    }
  }, [timer, left]);

  const tick = (i: number) => {
    const next = ticks.includes(i) ? ticks.filter((x) => x !== i) : [...ticks, i];
    setTicks(next);
    try {
      window.localStorage.setItem(`yule-cook:${item.id}`, JSON.stringify(next));
    } catch {
      /* private mode */
    }
  };
  const go = (n: number) => {
    const target = Math.min(Math.max(0, n), steps.length - 1);
    if (isHost && group) onGroupStep(target);
    else {
      if (followGroup) setFollowing(false);
      setOwnStep(target);
    }
  };
  const minutes = steps[step] ? stepMinutes(steps[step]) : null;
  const startTimer = (m: number) => {
    const t = { step, endsAt: Date.now() + m * 60_000 };
    if (isHost && group) onGroupTimer(t);
    else setOwnTimer(t);
  };
  const clearTimer = () => (isHost && group ? onGroupTimer(null) : setOwnTimer(null));
  const fmt = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor((ms % 60_000) / 1000)).padStart(2, "0")}`;

  /* v6.11: 👍 Ready / ✋ Need a minute, per step, counted for the host. */
  const [reacts, setReacts] = useState<Record<string, { step: number; kind: "ready" | "wait"; name: string }>>({});
  const [mine, setMine] = useState<{ step: number; kind: "ready" | "wait" } | null>(null);
  const { send: sendReady } = useDataChannel("cook-ready", (msg) => {
    if (!isHost || !msg.from) return;
    try {
      const d = JSON.parse(new TextDecoder().decode(msg.payload)) as { step: number; kind: "ready" | "wait" | null; item: string };
      if (d.item !== item.id) return;
      const id = msg.from.identity;
      const name = (msg.from.name || "").trim().split(/\s+/)[0] || "Someone";
      setReacts((r) => {
        const next = { ...r };
        if (d.kind === "ready" || d.kind === "wait") next[id] = { step: d.step, kind: d.kind, name };
        else delete next[id];
        return next;
      });
    } catch {
      /* ignore */
    }
  });
  const react = (kind: "ready" | "wait") => {
    const off = mine?.step === step && mine.kind === kind;
    setMine(off ? null : { step, kind });
    void sendReady(new TextEncoder().encode(JSON.stringify({ step, kind: off ? null : kind, item: item.id })), { reliable: true }).catch(() => undefined);
  };
  const here = Object.values(reacts).filter((r) => r.step === step);
  const readyCount = here.filter((r) => r.kind === "ready").length;
  const waiting = here.filter((r) => r.kind === "wait").map((r) => r.name);

  /* v6.11: bigger text (remembered on this device) and a clean printout. */
  const [big, setBig] = useState(() => {
    try {
      return typeof window !== "undefined" && window.localStorage.getItem("yule-cook-big") === "1";
    } catch {
      return false;
    }
  });
  const toggleBig = () => {
    setBig((b) => {
      try {
        window.localStorage.setItem("yule-cook-big", b ? "0" : "1");
      } catch {
        /* private mode */
      }
      return !b;
    });
  };
  const printRecipe = () => {
    const w = window.open("", "_blank", "width=720,height=900");
    if (!w) return toast("Allow pop-ups to print the recipe", "error");
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
    w.document.write(
      `<!doctype html><title>${esc(item.title || "Recipe")}</title><style>body{font:18px/1.5 Georgia,serif;margin:2.5rem;color:#123}h1{font-size:2rem;margin:0 0 1rem}h2{font-size:1.2rem;margin:1.5rem 0 .5rem}li{margin:.3rem 0}</style><h1>${esc(item.title || "Recipe")}</h1>` +
        (ingredients.length ? `<h2>Ingredients</h2><ul>${ingredients.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : "") +
        (steps.length ? `<h2>Steps</h2><ol>${steps.map((l) => `<li>${esc(l)}</li>`).join("")}</ol>` : ""),
    );
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <aside
      aria-label="Cook together"
      data-testid="cook-panel"
      data-side-panel=""
      className="absolute inset-x-0 bottom-0 z-50 flex h-[56dvh] flex-col overflow-hidden rounded-t-3xl bg-cream text-pine shadow-[0_-20px_60px_-20px_rgb(0_0_0/0.9)] motion-safe:animate-toast-in sm:inset-y-3 sm:right-3 sm:left-auto sm:h-auto sm:w-[var(--side-w,min(44vw,34rem))] sm:rounded-3xl"
    >
      {tabs}
      <div className="flex items-center gap-2 border-b border-line/60 py-2 pr-2 pl-4">
        <h2 className="min-w-0 flex-1 truncate font-display text-lg font-semibold">🍲 {item.title || "Cook together"}</h2>
        <button type="button" className="rounded-xl px-2 py-1.5 text-sm font-semibold text-muted hover:bg-parchment hover:text-pine" onClick={toggleBig} aria-pressed={big} data-testid="cook-bigger">
          {big ? "Smaller text" : "Make text bigger"}
        </button>
        <button type="button" className="rounded-xl px-2 py-1.5 text-sm font-semibold text-muted hover:bg-parchment hover:text-pine" onClick={printRecipe} data-testid="cook-print">
          Print recipe
        </button>
        {isHost && group && (
          <button type="button" className="btn btn-sm btn-outline" onClick={onStopGroup}>
            Stop for everyone
          </button>
        )}
        <button type="button" onClick={onClose} aria-label="Close Cook together" className="rounded-xl p-2 text-muted hover:bg-parchment hover:text-pine">
          <Icon name="x" className="h-5 w-5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        {ingredients.length > 0 && (
          <div className="rounded-2xl bg-white ring-1 ring-line/60">
            <button type="button" className="flex min-h-12 w-full items-center justify-between gap-2 px-4 text-left" onClick={() => setShowIngredients((s) => !s)} aria-expanded={showIngredients}>
              <span className="font-semibold">
                Ingredients <span className="font-normal text-muted">· {ticks.filter((i) => i < ingredients.length).length} of {ingredients.length} ready</span>
              </span>
              <Icon name="chevronRight" className={`h-4 w-4 transition ${showIngredients ? "rotate-90" : ""}`} />
            </button>
            {showIngredients && (
              <ul className="space-y-1 px-4 pb-3">
                {ingredients.map((line, i) => (
                  <li key={i}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
                      <input type="checkbox" className="h-6 w-6 shrink-0 accent-pine" checked={ticks.includes(i)} onChange={() => tick(i)} />
                      <span className={ticks.includes(i) ? "text-muted line-through" : ""}>{line}</span>
                    </label>
                  </li>
                ))}
                <li className="pt-1 text-sm text-muted">
                  {ticks.filter((i) => i < ingredients.length).length >= ingredients.length ? "You have everything. Let's cook!" : "Have everything? Tick them off as you go. Only you see your ticks."}
                </li>
              </ul>
            )}
          </div>
        )}

        {steps.length > 0 ? (
          <div className="mt-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-gold px-3 py-1 text-sm font-bold text-pine-950" data-testid="cook-step-chip">
                Step {step + 1} of {steps.length}
                {followGroup ? `, following ${hostName}` : isHost && group ? ", everyone follows you" : ""}
              </span>
              {!isHost && group && (following ? (
                <button type="button" className="text-sm font-semibold text-berry hover:underline" onClick={() => { setOwnStep(group.step); setFollowing(false); }}>
                  I&apos;m on my own pace
                </button>
              ) : (
                <button type="button" className="text-sm font-semibold text-berry hover:underline" onClick={() => setFollowing(true)}>
                  Jump to the group
                </button>
              ))}
            </div>
            <p
              className={`mt-3 rounded-3xl bg-white p-5 font-display leading-snug ring-2 transition ${group && (isHost || followGroup) ? "ring-gold shadow-[0_0_0_6px_rgb(244_201_93/0.25)]" : "ring-line/60"} ${big ? "text-[2.1rem] sm:text-[2.4rem]" : "text-2xl sm:text-[1.7rem]"}`}
              aria-live="polite"
              data-testid="cook-step"
            >
              {/* v6.12: amounts highlighted so they're easy to spot from across the kitchen. */}
              {amountParts(steps[step] ?? "").map((p, i) =>
                p.amount ? <mark key={i} className="rounded bg-gold/35 px-1 text-pine-950">{p.text}</mark> : <span key={i}>{p.text}</span>,
              )}
            </p>
            {group && !isHost && followGroup && (
              <div className="mt-3 grid grid-cols-2 gap-3" data-testid="cook-react">
                <button type="button" className={`btn min-h-12 text-base ${mine?.step === step && mine.kind === "ready" ? "btn-pine" : "btn-outline"}`} aria-pressed={mine?.step === step && mine.kind === "ready"} onClick={() => react("ready")}>
                  👍 Ready
                </button>
                <button type="button" className={`btn min-h-12 text-base ${mine?.step === step && mine.kind === "wait" ? "btn-pine" : "btn-outline"}`} aria-pressed={mine?.step === step && mine.kind === "wait"} onClick={() => react("wait")}>
                  ✋ Need a minute
                </button>
              </div>
            )}
            {isHost && group && (
              <p className="mt-3 rounded-2xl bg-parchment px-4 py-2.5 text-base font-semibold" data-testid="cook-counts" aria-live="polite">
                👍 {readyCount} ready · ✋ {waiting.length} need a minute
                {waiting.length > 0 && <span className="block text-sm font-normal text-muted">Waiting on {waiting.slice(0, 4).join(", ")}{waiting.length > 4 ? ` and ${waiting.length - 4} more` : ""}</span>}
              </p>
            )}
            {timer && timer.step === step && left !== null ? (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-pine px-4 py-3 text-cream">
                <span className="font-display text-3xl font-semibold tabular-nums">{left === 0 ? "Time's up!" : fmt(left)}</span>
                {(isHost || !followGroup) && (
                  <button type="button" className="btn btn-sm btn-outline-light" onClick={clearTimer}>
                    {left === 0 ? "Done" : "Stop timer"}
                  </button>
                )}
              </div>
            ) : (
              minutes && (isHost || !followGroup) && (
                <button type="button" className="btn btn-outline mt-3 w-full" onClick={() => startTimer(minutes)}>
                  <Icon name="clock" className="h-4 w-4" /> Start a {minutes}-minute timer
                </button>
              )
            )}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button type="button" className="btn btn-outline min-h-14 text-lg" onClick={() => go(step - 1)} disabled={step === 0}>
                <Icon name="chevronRight" className="h-5 w-5 rotate-180" /> Back
              </button>
              <button type="button" className="btn btn-pine min-h-14 text-lg" onClick={() => go(step + 1)} disabled={step >= steps.length - 1}>
                Next <Icon name="chevronRight" className="h-5 w-5" />
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">This recipe has no numbered steps. Share it again with one step per line to cook along.</p>
        )}
      </div>
    </aside>
  );
}
