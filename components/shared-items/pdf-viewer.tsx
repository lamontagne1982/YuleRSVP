"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";

type PdfDoc = { numPages: number; getPage: (n: number) => Promise<PdfPage> };
type PdfPage = {
  getViewport: (o: { scale: number }) => { width: number; height: number };
  render: (o: { canvas: HTMLCanvasElement; canvasContext: CanvasRenderingContext2D; viewport: unknown }) => { promise: Promise<void>; cancel: () => void };
};

/**
 * Page-by-page PDF viewer (slides, documents) drawn with pdf.js on a canvas.
 * `page` / `onPage` let the video room keep everyone on the presenter's page;
 * without `canControl` the buttons are hidden and the viewer follows along.
 * Scripts, forms and links inside the PDF are not run (canvas rendering only).
 */
/** v6.13: what the presenter's view is, so everyone's follows: page, zoom (1 = fit) and scroll (0..1). */
export type DocView = { page: number; zoom: number; x: number; y: number };
export const ZOOMS = [1, 1.25, 1.5, 2, 2.5, 3];

export function PdfViewer({
  src,
  page,
  onPage,
  canControl = true,
  dark = false,
  following,
  view,
  onView,
}: {
  /** v6.13: zoom and scroll position to follow (the presenter's). */
  view?: Omit<DocView, "page"> | null;
  /** v6.13: the presenter zoomed or scrolled. */
  onView?: (v: DocView) => void;
  /** Returns a short-lived URL for the file (fetched when the viewer opens). */
  src: () => Promise<string>;
  page?: number;
  onPage?: (page: number) => void;
  canControl?: boolean;
  dark?: boolean;
  /** "Following Daniel L." under the page when someone else is presenting. */
  following?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localPage, setLocalPage] = useState(1);
  const [width, setWidth] = useState(0);
  const [localZoom, setLocalZoom] = useState(1);
  const zoom = canControl ? localZoom : (view?.zoom ?? 1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sendTimer = useRef<number | null>(null);
  const report = (patch: Partial<DocView>) => {
    if (!canControl || !onView) return;
    const el = scrollRef.current;
    const fx = el && el.scrollWidth > el.clientWidth ? el.scrollLeft / (el.scrollWidth - el.clientWidth) : 0;
    const fy = el && el.scrollHeight > el.clientHeight ? el.scrollTop / (el.scrollHeight - el.clientHeight) : 0;
    onView({ page: current, zoom: localZoom, x: Math.round(fx * 1000) / 1000, y: Math.round(fy * 1000) / 1000, ...patch });
  };
  // Following: put the scroll where the presenter's is (after each render of the page).
  useEffect(() => {
    if (canControl || !view) return;
    const el = scrollRef.current;
    if (!el) return;
    const id = window.requestAnimationFrame(() => {
      el.scrollTo({ left: view.x * Math.max(0, el.scrollWidth - el.clientWidth), top: view.y * Math.max(0, el.scrollHeight - el.clientHeight), behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(id);
  });
  const current = Math.min(Math.max(page ?? localPage, 1), doc?.numPages ?? 1);

  // Load the document once.
  useEffect(() => {
    let alive = true;
    let task: { promise: Promise<unknown>; destroy?: () => Promise<void> } | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const url = await src();
        if (!alive) return;
        task = pdfjs.getDocument({ url, enableXfa: false }) as unknown as typeof task;
        const loaded = (await task!.promise) as PdfDoc;
        if (alive) setDoc(loaded);
      } catch {
        if (alive) setError("This PDF couldn't be opened.");
      }
    })();
    return () => {
      alive = false;
      void task?.destroy?.().catch(() => undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per viewer
  }, []);

  // Track the box width so pages fit phones and the side panel alike.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Draw the current page.
  useEffect(() => {
    if (!doc || !width || !canvasRef.current) return;
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    (async () => {
      const p = await doc.getPage(current);
      if (cancelled || !canvasRef.current) return;
      const base = p.getViewport({ scale: 1 });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = Math.min(width / base.width, (window.innerHeight * 0.7) / base.height) * zoom;
      const vp = p.getViewport({ scale: scale * dpr });
      const canvas = canvasRef.current;
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      canvas.style.width = `${Math.floor(vp.width / dpr)}px`;
      canvas.style.height = `${Math.floor(vp.height / dpr)}px`;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const r = p.render({ canvas, canvasContext: ctx, viewport: vp });
      task = r;
      await r.promise.catch(() => undefined);
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, current, width, zoom]);

  function go(n: number) {
    if (!doc) return;
    const next = Math.min(Math.max(n, 1), doc.numPages);
    setLocalPage(next);
    onPage?.(next);
    report({ page: next, x: 0, y: 0 });
    scrollRef.current?.scrollTo({ top: 0, left: 0 });
  }
  function zoomTo(z: number) {
    setLocalZoom(z);
    report({ zoom: z });
  }

  const btn = `flex h-9 w-9 items-center justify-center rounded-full transition disabled:opacity-30 ${dark ? "bg-white/10 text-cream hover:bg-white/20" : "bg-pine/10 text-pine hover:bg-pine/15"}`;
  return (
    <div data-testid="pdf-viewer" className="mt-3">
      <div
        ref={boxRef}
        className={`min-h-40 rounded-xl ${dark ? "bg-black/40" : "bg-parchment/60"}`}
        onKeyDown={(e) => {
          if (!canControl) return;
          if (e.key === "ArrowRight") go(current + 1);
          if (e.key === "ArrowLeft") go(current - 1);
        }}
        tabIndex={canControl ? 0 : -1}
        aria-label={doc ? `Page ${current} of ${doc.numPages}` : "Loading PDF"}
      >
        <div
          ref={scrollRef}
          className={"max-h-[70vh] " + (zoom > 1 ? "overflow-auto" : "flex items-center justify-center overflow-hidden")}
          onScroll={() => {
            if (!canControl || !onView) return;
            if (sendTimer.current) window.clearTimeout(sendTimer.current);
            sendTimer.current = window.setTimeout(() => report({}), 120);
          }}
          data-testid="pdf-scroll"
        >
        {error ? (
          <p className={`p-6 text-sm ${dark ? "text-cream/60" : "text-muted"}`}>{error}</p>
        ) : (
          <canvas ref={canvasRef} className={doc ? "block" : "hidden"} />
        )}
        {!doc && !error && <p className={`p-6 text-sm ${dark ? "text-cream/60" : "text-muted"}`}>Opening…</p>}
        </div>
      </div>
      {doc && (
        <div className="mt-2 flex items-center justify-between gap-2">
          {canControl ? (
            <button type="button" className={btn} onClick={() => go(current - 1)} disabled={current <= 1} aria-label="Previous page">
              <Icon name="chevronRight" className="h-4 w-4 rotate-180" />
            </button>
          ) : (
            <span className="w-9" />
          )}
          {canControl && (
            <span className="flex items-center gap-1" data-testid="pdf-zoom">
              <button type="button" className={btn} onClick={() => zoomTo(ZOOMS[Math.max(0, ZOOMS.indexOf(zoom) - 1)] ?? 1)} disabled={zoom <= 1} aria-label="Zoom out">−</button>
              <button type="button" className={`rounded-full px-2 py-1 text-xs font-semibold ${dark ? "text-cream/80 hover:bg-white/10" : "text-pine hover:bg-pine/10"}`} onClick={() => zoomTo(1)} aria-label="Fit the page">
                {zoom === 1 ? "Fit" : Math.round(zoom * 100) + "%"}
              </button>
              <button type="button" className={btn} onClick={() => zoomTo(ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + 1)] ?? 1)} disabled={zoom >= 3} aria-label="Zoom in">+</button>
            </span>
          )}
          <p className={`text-center text-xs ${dark ? "text-cream/70" : "text-muted"}`} aria-live="polite">
            Page {current} of {doc.numPages}
            {following ? <span className="block opacity-75">{following}</span> : null}
          </p>
          {canControl ? (
            <button type="button" className={btn} onClick={() => go(current + 1)} disabled={current >= doc.numPages} aria-label="Next page">
              <Icon name="chevronRight" className="h-4 w-4" />
            </button>
          ) : (
            <span className="w-9" />
          )}
        </div>
      )}
    </div>
  );
}
