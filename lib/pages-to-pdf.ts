/**
 * v6.13 "Show my recipe page as-is": scanned or photographed pages become one PDF, in the
 * order the host set, so the room's page viewer shows them like any other document.
 * A tiny PDF writer: one page per JPEG (DCTDecode), sized to the image. No OCR, no text.
 * Safe for the browser and for tests (no DOM here; see imageToJpeg in page-upload.tsx).
 */
export type JpegPage = { bytes: Uint8Array; width: number; height: number };

export function jpegPagesToPdf(pages: JpegPage[]): Uint8Array {
  if (pages.length === 0) throw new Error("No pages");
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let length = 0;
  const offsets: number[] = [];
  const push = (c: Uint8Array | string) => {
    const b = typeof c === "string" ? enc.encode(c) : c;
    chunks.push(b);
    length += b.length;
  };
  const n = pages.length;
  // Objects: 1 catalog, 2 pages, then per page: page, image, content (3 each).
  const pageId = (i: number) => 3 + i * 3;
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  const obj = (id: number, body: () => void) => {
    offsets[id] = length;
    push(id + " 0 obj\n");
    body();
    push("\nendobj\n");
  };
  obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () => push("<< /Type /Pages /Count " + n + " /Kids [" + pages.map((_, i) => pageId(i) + " 0 R").join(" ") + "] >>"));
  pages.forEach((p, i) => {
    // Fit within US Letter-ish points while keeping the aspect ratio.
    const scale = Math.min(612 / p.width, 792 / p.height);
    const w = Math.round(p.width * scale);
    const h = Math.round(p.height * scale);
    const id = pageId(i);
    obj(id, () => push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + w + " " + h + "] /Resources << /XObject << /Im0 " + (id + 1) + " 0 R >> >> /Contents " + (id + 2) + " 0 R >>"));
    obj(id + 1, () => {
      push("<< /Type /XObject /Subtype /Image /Width " + p.width + " /Height " + p.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + p.bytes.length + " >>\nstream\n");
      push(p.bytes);
      push("\nendstream");
    });
    const content = "q " + w + " 0 0 " + h + " 0 0 cm /Im0 Do Q";
    obj(id + 2, () => push("<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream"));
  });
  const total = 3 + n * 3;
  const xref = length;
  let table = "xref\n0 " + total + "\n0000000000 65535 f \n";
  for (let id = 1; id < total; id++) table += String(offsets[id]).padStart(10, "0") + " 00000 n \n";
  push(table + "trailer\n<< /Size " + total + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
  const out = new Uint8Array(length);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}
