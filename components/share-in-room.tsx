"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { ShareComposer } from "@/components/shared-items/share-composer";
import type { SharedItem } from "@/lib/shared-items";

const KIND_LABEL: Record<string, string> = { recipe: "Recipe", note: "Note", link: "Link", photo: "Photo", pdf: "Slides" };

/** The v6.5 Share dialog, opened from the card page (dark sheet, same as in the room). */
export function ShareDialogButton({ cardId, label = "Add something to share", className = "btn btn-outline btn-sm" }: { cardId: string; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} data-testid="share-dialog-open">
        <Icon name="book" className="h-4 w-4" />
        {label}
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-pine-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Share in the room">
          <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-pine-950 text-cream shadow-lift ring-1 ring-white/10 sm:rounded-3xl">
            <div className="flex items-center gap-2 border-b border-white/10 py-2 pr-2 pl-4">
              <h2 className="flex-1 font-display text-base font-semibold">Share in the room</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-xl p-2 text-cream/70 hover:bg-white/10 hover:text-cream">
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <ShareComposer
                actor={{ cardId }}
                onShared={() => {
                  setOpen(false);
                  toast("Added. Everyone in the room can see it.", "success");
                  router.refresh();
                }}
                onCancel={() => setOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Virtual gathering → "Share in the room": prepare items ahead of time. */
export function ShareInRoomRow({ cardId, items }: { cardId: string; items: SharedItem[] }) {
  return (
    <div className="mt-4 border-t border-line/50 pt-4" data-testid="share-in-room">
      <p className="text-sm font-semibold">Share in the room</p>
      <p className="mt-0.5 text-xs leading-relaxed text-muted">
        Recipes, photos, slides or links everyone in the room can see. Add them ahead of time. Sharing slides? Start them from the Share button in the room.
      </p>
      {items.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {items.slice(0, 6).map((i) => (
            <li key={i.id} className="flex items-center gap-2 rounded-lg bg-cream-50 px-2.5 py-1.5 text-sm">
              <Icon name={i.kind === "pdf" ? "slides" : i.kind === "recipe" ? "book" : i.kind === "link" ? "link" : "star"} className="h-3.5 w-3.5 shrink-0 text-berry" />
              <span className="min-w-0 flex-1 truncate">{i.title || KIND_LABEL[i.kind] || "Shared item"}</span>
              <span className="text-xs text-muted">{KIND_LABEL[i.kind] ?? ""}</span>
            </li>
          ))}
          {items.length > 6 && (
            <li className="text-xs text-muted">
              <a href="#shared" className="font-semibold text-berry hover:underline">
                See all {items.length}
              </a>
            </li>
          )}
        </ul>
      )}
      <div className="mt-2">
        <ShareDialogButton cardId={cardId} />
      </div>
    </div>
  );
}
