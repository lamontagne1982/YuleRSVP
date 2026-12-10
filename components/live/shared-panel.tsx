"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { ShareComposer, type ShareActor } from "@/components/shared-items/share-composer";
import { SharedItemCard } from "@/components/shared-items/shared-item-card";
import type { SharedItem } from "@/lib/shared-items";
import { pdfUrl } from "@/components/shared-items/shared-list";

export function sharedPdfSrc(actor: ShareActor, id: string): Promise<string> {
  return pdfUrl(id, "token" in actor ? actor.token : undefined);
}

export function sharedPhotoSrc(actor: ShareActor, id: string): string {
  return "token" in actor ? `/api/shared/${id}/photo?t=${encodeURIComponent(actor.token)}` : `/api/shared/${id}/photo`;
}

/**
 * "Shared" panel in the video room: what people have shared, newest first,
 * plus the Share sheet. A shorter sheet than chat on phones so faces stay in view.
 */
export function SharedPanel({
  actor,
  isHost,
  items,
  loadError,
  composing,
  onCompose,
  onShared,
  onRemove,
  onClose,
  focusId,
  onFocus,
  pages,
  onPage,
  views = {},
  onView,
  extras,
  onCook,
}: {
  actor: ShareActor;
  isHost: boolean;
  items: SharedItem[];
  loadError: string | null;
  composing: boolean;
  onCompose: (open: boolean) => void;
  onShared: (id: string) => void;
  onRemove: (id: string) => Promise<void>;
  onClose: () => void;
  /** A PDF opened full-panel (slides alongside the video). */
  focusId: string | null;
  onFocus: (id: string | null) => void;
  /** Current page per PDF, kept in sync over the room's data channel. */
  pages: Record<string, number>;
  onPage: (id: string, page: number) => void;
  /** v6.13: the presenter's zoom and scroll per document (everyone's view follows). */
  views?: Record<string, { zoom: number; x: number; y: number }>;
  onView?: (id: string, v: { page: number; zoom: number; x: number; y: number }) => void;
  /** v6.7: built-in rows at the top of the list (the Santa tracker). */
  extras?: React.ReactNode;
  /** v6.7: open a recipe in Cook together. */
  onCook?: (id: string) => void;
}) {
  const [removing, setRemoving] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const focused = focusId ? items.find((i) => i.id === focusId && i.kind === "pdf") ?? null : null;
  const canPresent = (item: SharedItem) => isHost || item.mine;
  return (
    <aside
      aria-label="Shared during the party"
      data-testid="shared-panel"
      className={`absolute inset-x-0 bottom-0 z-50 flex h-[56dvh] flex-col rounded-t-3xl bg-pine-950/95 text-cream shadow-[0_-20px_60px_-20px_rgb(0_0_0/0.9)] ring-1 ring-white/10 backdrop-blur-xl motion-safe:animate-toast-in sm:inset-y-3 sm:right-3 sm:left-auto sm:h-auto ${focused ? "sm:w-[var(--side-w)]" : "sm:w-[24rem]"} sm:rounded-3xl`}
    >
      <div className="flex items-center gap-2 border-b border-white/10 py-2 pr-2 pl-4">
        {focused && !composing ? (
          <button type="button" onClick={() => onFocus(null)} className="flex flex-1 items-center gap-1 text-sm font-semibold text-cream/80 hover:text-cream">
            <Icon name="chevronRight" className="h-4 w-4 rotate-180" /> All shared
          </button>
        ) : (
          <h2 className="flex-1 font-display text-base font-semibold">{composing ? "Share with everyone" : "Shared"}</h2>
        )}
        {!composing && (
          <button type="button" onClick={() => onCompose(true)} className="btn btn-sm btn-gold" data-testid="share-open">
            <Icon name="plus" className="h-3.5 w-3.5" /> Share
          </button>
        )}
        <button type="button" onClick={onClose} aria-label="Close panel" className="rounded-xl p-2 text-cream/70 hover:bg-white/10 hover:text-cream">
          <Icon name="x" className="h-4 w-4" />
        </button>
      </div>

      {composing ? (
        <ShareComposer actor={actor} onShared={onShared} onCancel={() => onCompose(false)} />
      ) : focused ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
          <SharedItemCard
            key={focused.id}
            item={focused}
            dark
            photoSrc={null}
            canRemove={isHost || focused.mine}
            removing={removing === focused.id}
            onRemove={() => {
              setRemoving(focused.id);
              void onRemove(focused.id).finally(() => setRemoving(null));
            }}
            pdf={{
              src: () => sharedPdfSrc(actor, focused.id),
              page: pages[focused.id] ?? 1,
              onPage: (n) => onPage(focused.id, n),
              view: views[focused.id] ?? null,
              onView: onView ? (v) => onView(focused.id, v) : undefined,
              canControl: canPresent(focused),
              following: canPresent(focused) ? "Everyone sees what you see" : focused.by_host ? "Following the host" : `Following ${focused.shared_by}`,
            }}
          />
        </div>
      ) : (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]" aria-live="polite">
          {extras}
          {loadError ? (
            <p className="mt-10 text-center text-sm text-cream/60">{loadError}</p>
          ) : items.length === 0 ? (
            <div className="mt-8 px-4 text-center text-sm text-cream/60">
              <Icon name="book" className="mx-auto mb-3 h-7 w-7 text-gold-300" />
              <p>Share a recipe, a link or a photo of a recipe card. Everyone sees it here, and it stays on the invitation afterwards.</p>
            </div>
          ) : (
            items.map((item) =>
              item.kind === "pdf" ? (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onFocus(item.id)}
                  data-testid="shared-item"
                  className="flex w-full items-center gap-3 rounded-2xl bg-white/[0.06] p-4 text-left ring-1 ring-white/10 transition hover:bg-white/10"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/20 text-gold-300">
                    <Icon name="slides" className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-base font-semibold">{item.title || "Slides"}</span>
                    <span className="block text-xs text-cream/55">Shared by {item.mine ? "you" : item.shared_by} · {canPresent(item) ? "Tap to present" : "Tap to view"}</span>
                  </span>
                  <Icon name="chevronRight" className="h-4 w-4 text-cream/50" />
                </button>
              ) : (
              <div key={item.id}>
                {item.kind === "recipe" && onCook && item.steps && (
                  <button
                    type="button"
                    onClick={() => onCook(item.id)}
                    data-testid="cook-open"
                    className="mb-2 flex w-full items-center gap-3 rounded-2xl bg-gold px-4 py-3 text-left text-pine-950 transition hover:bg-gold-300"
                  >
                    <span className="text-xl" aria-hidden="true">🍲</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">Cook together{item.title ? `: ${item.title}` : ""}</span>
                      <span className="block text-xs">{isHost ? "One big step at a time. Everyone follows your step." : "One big step at a time, with timers."}</span>
                    </span>
                    <Icon name="chevronRight" className="h-4 w-4" />
                  </button>
                )}
                <SharedItemCard
                  item={item}
                  dark
                  photoSrc={item.has_photo ? sharedPhotoSrc(actor, item.id) : null}
                  canRemove={isHost || item.mine}
                  removing={removing === item.id}
                  onRemove={() => {
                    setRemoving(item.id);
                    void onRemove(item.id).finally(() => setRemoving(null));
                  }}
                />
              </div>
              ),
            )
          )}
        </div>
      )}
    </aside>
  );
}
