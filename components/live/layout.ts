/**
 * Pure layout math for the party room (no LiveKit imports, so it's unit-testable).
 */

export type ViewMode = "auto" | "gallery" | "speaker";
export type Screen = "phone" | "tablet" | "desktop";

/** Tiles per gallery page. Off-page videos aren't rendered, so adaptiveStream stops them. */
export const PAGE_SIZE: Record<Screen, number> = { phone: 6, tablet: 9, desktop: 16 };
/** Tiles in the speaker-view filmstrip. */
export const STRIP_SIZE: Record<Screen, number> = { phone: 3, tablet: 5, desktop: 7 };

export function gridColumns(n: number, screen: Screen): number {
  if (screen === "phone") return n <= 2 ? 1 : 2;
  if (n <= 1) return 1;
  if (n <= 4) return 2;
  if (n <= 9) return 3;
  return 4;
}

export type Orderable = {
  identity: string;
  isLocal: boolean;
  isHost: boolean;
  partyCam: boolean;
  handAt: number | null;
  lastSpokeAt: number | null;
  joinedAt: number;
};

/**
 * Gallery order: spotlight, then party cam, you, raised hands (oldest first),
 * recent speakers, then everyone else in the order they arrived.
 */
export function orderTiles<T extends Orderable>(items: T[], spotlight: string | null): T[] {
  const rank = (p: T) =>
    p.identity === spotlight ? 0 : p.partyCam ? 1 : p.isLocal ? 2 : p.handAt ? 3 : p.lastSpokeAt ? 4 : 5;
  return [...items].sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r) return r;
    if (a.handAt && b.handAt) return a.handAt - b.handAt;
    if (a.lastSpokeAt && b.lastSpokeAt) return b.lastSpokeAt - a.lastSpokeAt;
    return a.joinedAt - b.joinedAt;
  });
}

/** Who fills the stage in speaker view. */
export function stageIdentity<T extends Orderable>(items: T[], spotlight: string | null): string | null {
  if (spotlight && items.some((p) => p.identity === spotlight)) return spotlight;
  const cam = items.find((p) => p.partyCam);
  if (cam) return cam.identity;
  const speakers = items.filter((p) => !p.isLocal && p.lastSpokeAt).sort((a, b) => (b.lastSpokeAt ?? 0) - (a.lastSpokeAt ?? 0));
  if (speakers[0]) return speakers[0].identity;
  return items.find((p) => !p.isLocal)?.identity ?? items[0]?.identity ?? null;
}

export function resolveView(view: ViewMode, opts: { spotlight: boolean; partyCam: boolean; count: number }): "gallery" | "speaker" {
  if (view !== "auto") return view;
  if (opts.count <= 2) return "gallery";
  return opts.spotlight || opts.partyCam ? "speaker" : "gallery";
}

export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size));
}
