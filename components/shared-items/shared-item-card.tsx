"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { kindLabel, linkAction, linkHost, listLines, type SharedItem } from "@/lib/shared-items";
import { PdfViewer } from "./pdf-viewer";

const noSubscribe = () => () => {};

/** The visitor's own time, rendered after hydration (the server doesn't know their zone). */
function When({ iso }: { iso: string }) {
  const text = useSyncExternalStore(noSubscribe, () => when(iso), () => "");
  return text ? <> · <time dateTime={iso}>{text}</time></> : null;
}

/** "8:14 PM" today, else "Dec 24". */
function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * One shared item: a recipe (ingredients + numbered steps), a note, a link
 * button, a photo, or a PDF shown page by page. `dark` for the video room, light for the invitation.
 * All text is rendered as text (React escapes it); links are http(s) only.
 */
export function SharedItemCard({
  item,
  photoSrc,
  dark = false,
  canRemove = false,
  onRemove,
  removing = false,
  pdf,
}: {
  item: SharedItem;
  photoSrc: string | null;
  dark?: boolean;
  canRemove?: boolean;
  onRemove?: () => void;
  removing?: boolean;
  /** PDF items: where to get the file, and (in the room) the shared page. */
  pdf?: { src: () => Promise<string>; page?: number; onPage?: (page: number) => void; canControl?: boolean; following?: string; view?: { zoom: number; x: number; y: number } | null; onView?: (v: { page: number; zoom: number; x: number; y: number }) => void };
}) {
  const ingredients = listLines(item.ingredients);
  const steps = listLines(item.steps);
  const muted = dark ? "text-cream/55" : "text-muted";
  const heading = item.title || (item.kind === "link" && item.url ? linkHost(item.url) : item.kind === "recipe" ? "A recipe" : null);
  return (
    <article
      data-testid="shared-item"
      className={`rounded-2xl p-4 ${dark ? "bg-white/[0.06] ring-1 ring-white/10" : "bg-white ring-1 ring-pine/10"}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-[11px] font-semibold tracking-[0.18em] uppercase ${dark ? "text-gold-300" : "text-berry"}`}>
            {kindLabel(item.kind)}
          </p>
          {heading && (
            <h3 className={`mt-0.5 font-display text-lg leading-snug font-semibold break-words ${dark ? "text-cream" : "text-pine"}`}>
              {heading}
            </h3>
          )}
          <p className={`mt-0.5 text-xs ${muted}`}>
            Shared by {item.mine ? "you" : item.shared_by}
            <When iso={item.created_at} />
          </p>
        </div>
        {canRemove && onRemove && (
          <button
            type="button"
            onClick={onRemove}
            disabled={removing}
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50 ${dark ? "text-cream/70 hover:bg-white/10 hover:text-cream" : "text-muted hover:bg-pine/5 hover:text-berry"}`}
          >
            {removing ? "Removing…" : "Remove"}
          </button>
        )}
      </header>

      {item.kind === "pdf" && pdf && (
        <PdfViewer src={pdf.src} page={pdf.page} onPage={pdf.onPage} canControl={pdf.canControl ?? true} following={pdf.following} view={pdf.view} onView={pdf.onView} dark={dark} />
      )}

      {item.kind !== "pdf" && item.has_photo && photoSrc && (
        // eslint-disable-next-line @next/next/no-img-element -- private, streamed through our own route
        <img
          src={photoSrc}
          alt={item.title ? `Photo: ${item.title}` : "Shared photo"}
          loading="lazy"
          className="mt-3 max-h-[60vh] w-full rounded-xl bg-black/5 object-contain"
        />
      )}

      {ingredients.length > 0 && (
        <section className="mt-3">
          <h4 className={`text-xs font-semibold tracking-wide uppercase ${muted}`}>Ingredients</h4>
          <ul className="mt-1.5 space-y-1 text-sm">
            {ingredients.map((l, i) => (
              <li key={i} className="flex gap-2">
                <span className={`mt-2 h-1 w-1 shrink-0 rounded-full ${dark ? "bg-gold-300" : "bg-berry"}`} aria-hidden="true" />
                <span className="break-words">{l}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {steps.length > 0 && (
        <section className="mt-3">
          <h4 className={`text-xs font-semibold tracking-wide uppercase ${muted}`}>Steps</h4>
          <ol className="mt-1.5 space-y-2 text-sm">
            {steps.map((l, i) => (
              <li key={i} className="flex gap-2.5">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${dark ? "bg-gold/20 text-gold-300" : "bg-pine/10 text-pine"}`}
                >
                  {i + 1}
                </span>
                <span className="break-words">{l}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {item.body && <p className="mt-3 text-sm whitespace-pre-wrap break-words">{item.body}</p>}

      {item.url && (
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${dark ? "bg-gold text-pine-950 hover:bg-gold-300" : "bg-pine text-cream hover:bg-pine-700"}`}
        >
          {linkAction(item.url, item.kind)}
          <span className="font-normal opacity-75">· {linkHost(item.url)}</span>
          <Icon name="external" className="h-3.5 w-3.5" />
        </a>
      )}
    </article>
  );
}
