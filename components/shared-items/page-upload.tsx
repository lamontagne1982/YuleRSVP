"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { jpegPagesToPdf, type JpegPage } from "@/lib/pages-to-pdf";
import { PDF_MAX_BYTES } from "@/lib/shared-items";

/** One chosen page: a whole PDF, or a photo/scan that becomes one page. */
export type PickedPage = { id: string; file: File; kind: "pdf" | "image"; preview: string | null };

const MAX_PAGES = 20;

/** A photo or scan as a JPEG page (at most 1800px on the long side, no OCR). */
async function imageToJpeg(file: File): Promise<JpegPage> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  if (!blob) throw new Error("no jpeg");
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height };
}

/**
 * The file to upload for the chosen pages: a PDF as-is, or the photos/scans in the order
 * shown, combined into one PDF in the browser.
 */
export async function pagesToFile(pages: PickedPage[], name: string): Promise<File> {
  if (pages.length === 1 && pages[0].kind === "pdf") return pages[0].file;
  const jpegs: JpegPage[] = [];
  for (const p of pages) jpegs.push(await imageToJpeg(p.file));
  const bytes = jpegPagesToPdf(jpegs);
  if (bytes.length > PDF_MAX_BYTES) throw new Error("Those pages add up to more than 25 MB. Try fewer pages.");
  return new File([bytes as BlobPart], (name || "recipe").replace(/[^A-Za-z0-9 _-]+/g, "").trim().slice(0, 60) + ".pdf", { type: "application/pdf" });
}

/**
 * v6.13 "Show my recipe page as-is": a PDF, or one or more photos or scans of the pages.
 * Pages can be put in order before sharing. In the room it opens in the page viewer
 * the host controls (page, zoom and scroll follow the host).
 */
export function PageUpload({ pages, onChange, onError }: { pages: PickedPage[]; onChange: (p: PickedPage[]) => void; onError: (msg: string | null) => void }) {
  useEffect(() => () => pages.forEach((p) => p.preview && URL.revokeObjectURL(p.preview)), []); // eslint-disable-line react-hooks/exhaustive-deps -- on unmount
  const [over, setOver] = useState(false);
  function add(list: FileList | File[] | null) {
    onError(null);
    if (!list) return;
    const files = [...list];
    const pdfs = files.filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
    const imgs = files.filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name));
    if (pdfs.length && (imgs.length || pages.length)) return onError("Choose one PDF, or photos of the pages (not both).");
    if (pdfs.length > 1) return onError("Choose one PDF at a time.");
    if (pdfs.length) {
      if (pdfs[0].size > PDF_MAX_BYTES) return onError("That PDF is over 25 MB. Try exporting it smaller.");
      return onChange([{ id: crypto.randomUUID(), file: pdfs[0], kind: "pdf", preview: null }]);
    }
    if (!imgs.length) return onError("Choose a PDF, or photos of the pages (JPEG, PNG or WebP).");
    if (pages.some((p) => p.kind === "pdf")) return onError("Remove the PDF first, or add its pages as photos.");
    const next = [...pages, ...imgs.map((f) => ({ id: crypto.randomUUID(), file: f, kind: "image" as const, preview: URL.createObjectURL(f) }))];
    if (next.length > MAX_PAGES) return onError("Up to " + MAX_PAGES + " pages.");
    onChange(next);
  }
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= pages.length) return;
    const next = pages.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const remove = (i: number) => {
    const p = pages[i];
    if (p.preview) URL.revokeObjectURL(p.preview);
    onChange(pages.filter((_, k) => k !== i));
  };
  return (
    <div className="space-y-2" data-testid="page-upload">
      <label
        className={"flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border border-dashed px-4 py-6 text-center text-sm hover:border-gold/60 " + (over ? "border-gold/70 bg-white/[0.06]" : "border-white/20 text-cream/75")}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          add(e.dataTransfer.files);
        }}
      >
        <Icon name="book" className="h-6 w-6 text-gold-300" />
        <span className="font-semibold text-cream">{pages.length ? "Add more pages" : "Choose a PDF, or photos of the pages"}</span>
        <span className="text-xs text-cream/50">A scan or a phone photo of the recipe card is fine. Up to {MAX_PAGES} pages.</span>
        <input type="file" multiple accept="application/pdf,.pdf,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => add(e.target.files)} data-testid="page-upload-input" />
      </label>
      {pages.length > 0 && (
        <ol className="space-y-1.5" aria-label="Pages, in order">
          {pages.map((p, i) => (
            <li key={p.id} className="flex items-center gap-2 rounded-xl bg-white/[0.06] p-2 ring-1 ring-white/10" data-testid="picked-page">
              <span className="w-12 shrink-0 text-center text-xs font-semibold text-cream/60">{p.kind === "pdf" ? "PDF" : "Page " + (i + 1)}</span>
              {p.preview ? (
                // eslint-disable-next-line @next/next/no-img-element -- local preview
                <img src={p.preview} alt="" className="h-12 w-10 shrink-0 rounded bg-white object-cover" />
              ) : (
                <span className="flex h-12 w-10 shrink-0 items-center justify-center rounded bg-white/10"><Icon name="slides" className="h-4 w-4" /></span>
              )}
              <span className="min-w-0 flex-1 truncate text-sm">{p.file.name}</span>
              {p.kind === "image" && (
                <>
                  <button type="button" className="rounded-lg px-2 py-1 text-sm hover:bg-white/10 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label={"Move page " + (i + 1) + " up"}>↑</button>
                  <button type="button" className="rounded-lg px-2 py-1 text-sm hover:bg-white/10 disabled:opacity-30" disabled={i === pages.length - 1} onClick={() => move(i, 1)} aria-label={"Move page " + (i + 1) + " down"}>↓</button>
                </>
              )}
              <button type="button" className="rounded-lg p-1.5 text-cream/70 hover:bg-white/10" onClick={() => remove(i)} aria-label={"Remove " + p.file.name}>
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ol>
      )}
      <p className="text-xs text-cream/50">In the party room you turn the pages and zoom, and everyone&apos;s view follows yours.</p>
    </div>
  );
}
