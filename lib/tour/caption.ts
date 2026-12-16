/**
 * v6.24: how long a fade-with-caption card stays up. Long enough to read at a comfortable pace:
 * 300 ms per word plus 1,500 ms, and never less than 3,500 ms. The kicker line counts too.
 */
export const CAPTION_MS_PER_WORD = 300;
export const CAPTION_BASE_MS = 1500;
export const CAPTION_MIN_MS = 3500;

export function wordCount(text: string | null | undefined): number {
  return (text ?? "").trim().split(/\s+/).filter(Boolean).length;
}

export function captionHoldMs(caption: string | null | undefined, kicker?: string | null): number {
  const words = wordCount(caption) + wordCount(kicker);
  return Math.max(CAPTION_MIN_MS, words * CAPTION_MS_PER_WORD + CAPTION_BASE_MS);
}
