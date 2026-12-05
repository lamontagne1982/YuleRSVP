"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { FrameDecor } from "./shared";

export type ModerateAction = "mute" | "remove" | "spotlight" | "unspotlight" | "lower";

/** One person in the room. Presentational: the live wrapper passes the video element. */
export function TileView({
  name,
  from,
  isHost,
  partyCam,
  local,
  speaking,
  micMuted,
  hand,
  spotlit,
  video,
  compact = false,
  canModerate,
  onModerate,
}: {
  name: string;
  from: string | null;
  isHost: boolean;
  partyCam: boolean;
  local: boolean;
  speaking: boolean;
  micMuted: boolean;
  hand: boolean;
  spotlit: boolean;
  video: React.ReactNode | null;
  compact?: boolean;
  canModerate: boolean;
  onModerate: (action: ModerateAction) => void;
}) {
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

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

  const label = partyCam ? "Party cam" : name || "Guest";
  const sub = partyCam ? (name && name !== "Party cam" ? name : "The living room") : from;

  return (
    <div
      className={`group relative h-full w-full min-h-0 overflow-hidden rounded-[1.4rem] bg-pine-900 transition-shadow duration-300 ${
        speaking
          ? "shadow-[0_0_0_2px_var(--color-gold),0_0_42px_-6px_rgb(201_162_39/0.65)]"
          : hand
            ? "shadow-[0_0_0_2px_rgb(242_217_122/0.8)]"
            : "shadow-[0_20px_50px_-28px_rgb(0_0_0/0.9)] ring-1 ring-white/10"
      }`}
    >
      {video ?? (
        <div className="flex h-full min-h-20 w-full items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(45,92,69,0.7),rgba(15,36,26,0.9)_75%)]">
          <Avatar
            name={label}
            className={`${compact ? "h-12 w-12 text-base" : "h-[clamp(3rem,12vmin,6rem)] w-[clamp(3rem,12vmin,6rem)] text-[clamp(1.1rem,4.5vmin,2.1rem)]"} ring-4 transition ${speaking ? "ring-gold" : "ring-gold/25"}`}
          />
        </div>
      )}
      {!compact && <FrameDecor glow={speaking} />}

      {hand && (
        <span className="absolute top-2.5 left-2.5 flex items-center gap-1 rounded-full bg-gold px-2 py-1 text-[11px] font-bold text-pine-950 shadow motion-safe:animate-toast-in">
          <Icon name="hand" className="h-3.5 w-3.5" />
          {!compact && "Hand up"}
        </span>
      )}
      {spotlit && !hand && (
        <span className="absolute top-2.5 left-2.5 flex items-center gap-1 rounded-full bg-black/40 px-2 py-1 text-[11px] font-semibold text-gold-300 backdrop-blur-md">
          <Icon name="pinPerson" className="h-3.5 w-3.5" />
          {!compact && "Spotlight"}
        </span>
      )}

      <div className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/60 to-transparent ${compact ? "p-1.5 pt-6" : "p-3 pt-10"}`}>
        <span
          className={`flex min-w-0 items-center gap-1.5 rounded-full bg-black/40 py-1 pr-3 pl-1.5 font-semibold text-cream backdrop-blur-md ${compact ? "text-[11px]" : "text-[13px]"}`}
        >
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${micMuted ? "bg-berry" : speaking ? "bg-gold text-pine-950" : "bg-white/15"}`}
          >
            <Icon name={micMuted ? "micOff" : "mic"} className="h-3 w-3" strokeWidth={2.2} />
          </span>
          <span className="min-w-0 truncate">
            {label}
            {local && !partyCam ? " (you)" : ""}
            {sub && !compact && <span className="font-normal text-cream/70"> · {sub}</span>}
          </span>
          {(isHost || partyCam) && !compact && (
            <span className="ml-0.5 hidden shrink-0 rounded-full bg-gold/90 px-1.5 py-px text-[10px] font-bold tracking-wider text-pine-950 uppercase sm:inline">
              {partyCam ? "Live" : "Host"}
            </span>
          )}
        </span>

        {canModerate && !local && (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenu((m) => !m)}
              aria-label={`Options for ${label}`}
              aria-expanded={menu}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-cream opacity-90 backdrop-blur-md transition hover:bg-black/60 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <Icon name="more" className="h-4 w-4" />
            </button>
            {menu && (
              <div role="menu" className="absolute right-0 bottom-full z-20 mb-2 w-48 overflow-hidden rounded-2xl bg-cream py-1 text-sm text-pine shadow-lift">
                {[
                  ...(hand ? [{ a: "lower" as const, t: "Lower hand", i: "hand" as const }] : []),
                  ...(!micMuted ? [{ a: "mute" as const, t: "Mute", i: "micOff" as const }] : []),
                  { a: spotlit ? ("unspotlight" as const) : ("spotlight" as const), t: spotlit ? "Stop spotlight" : "Spotlight for everyone", i: "pinPerson" as const },
                  { a: "remove" as const, t: "Remove from room", i: "x" as const },
                ].map((item) => (
                  <button
                    key={item.a}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenu(false);
                      onModerate(item.a);
                    }}
                    className={`flex w-full items-center gap-2 px-3.5 py-2.5 text-left hover:bg-parchment ${item.a === "remove" ? "text-berry" : ""}`}
                  >
                    <Icon name={item.i} className="h-4 w-4" />
                    {item.t}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Gallery or speaker layout for already-ordered tiles. */
export function RoomStage<T extends { key: string }>({
  mode,
  items,
  stageKey,
  page,
  pageSize,
  stripSize,
  columns,
  onPage,
  render,
}: {
  mode: "gallery" | "speaker";
  items: T[];
  stageKey: string | null;
  page: number;
  pageSize: number;
  stripSize: number;
  columns: (n: number) => number;
  onPage: (p: number) => void;
  render: (item: T, compact: boolean) => React.ReactNode;
}) {
  if (mode === "speaker") {
    const stage = items.find((i) => i.key === stageKey) ?? items[0];
    const rest = items.filter((i) => i !== stage);
    const pages = Math.max(1, Math.ceil(rest.length / stripSize));
    const p = Math.min(page, pages - 1);
    const strip = rest.slice(p * stripSize, p * stripSize + stripSize);
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 px-3 pb-2 sm:px-5">
        <div className="min-h-0 flex-1">{stage && <div className="h-full">{render(stage, false)}</div>}</div>
        {rest.length > 0 && (
          <div className="flex h-[clamp(5.5rem,16vh,8.5rem)] shrink-0 items-stretch gap-2">
            {pages > 1 && <PagerButton dir="prev" disabled={p === 0} onClick={() => onPage(p - 1)} />}
            <div className="room-strip flex min-w-0 flex-1 justify-center gap-2">
              {strip.map((item) => (
                <div key={item.key} className="aspect-[4/3] h-full shrink-0">
                  {render(item, true)}
                </div>
              ))}
            </div>
            {pages > 1 && <PagerButton dir="next" disabled={p >= pages - 1} onClick={() => onPage(p + 1)} label={`${rest.length - (p + 1) * stripSize > 0 ? `+${rest.length - (p + 1) * stripSize}` : ""}`} />}
          </div>
        )}
      </div>
    );
  }

  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const p = Math.min(page, pages - 1);
  const visible = items.slice(p * pageSize, p * pageSize + pageSize);
  const cols = columns(visible.length);
  const rows = Math.ceil(visible.length / cols);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <main
        className="live-grid min-h-0 flex-1 px-3 pb-2 sm:px-5"
        style={{ "--cs": cols, "--rs": rows, "--cl": cols, "--rl": rows } as React.CSSProperties}
      >
        {visible.map((item) => (
          <div key={item.key} className="min-h-0">
            {render(item, visible.length > 9)}
          </div>
        ))}
      </main>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-3 pb-1 text-xs text-cream/75">
          <PagerButton dir="prev" disabled={p === 0} onClick={() => onPage(p - 1)} small />
          <span aria-live="polite">
            Page {p + 1} of {pages} · {items.length} people
          </span>
          <PagerButton dir="next" disabled={p >= pages - 1} onClick={() => onPage(p + 1)} small />
        </nav>
      )}
    </div>
  );
}

function PagerButton({
  dir,
  disabled,
  onClick,
  small = false,
  label,
}: {
  dir: "prev" | "next";
  disabled: boolean;
  onClick: () => void;
  small?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === "prev" ? "Previous page" : "Next page"}
      className={`flex shrink-0 items-center justify-center gap-1 rounded-full bg-white/10 font-semibold text-cream transition hover:bg-white/20 disabled:opacity-30 ${small ? "h-8 w-8" : "w-10 self-center py-3 text-[11px]"}`}
    >
      <Icon name="chevronRight" className={`h-4 w-4 ${dir === "prev" ? "rotate-180" : ""}`} />
      {label && <span className="sr-only">{label} more</span>}
    </button>
  );
}
