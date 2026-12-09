"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { TourHighlight } from "@/lib/tour/types";

type Box = { top: number; left: number; width: number; height: number };

const PAD = 4;

function visible(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/** The first visible element with data-tour="<id>" inside the container. */
export function findTarget(container: HTMLElement | null, id: string): HTMLElement | null {
  if (!container) return null;
  const all = container.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(id)}"]`);
  for (const el of all) if (visible(el)) return el;
  return null;
}

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusableIn(el: HTMLElement): HTMLElement | null {
  if (el.matches(FOCUSABLE)) return el;
  return el.querySelector<HTMLElement>(FOCUSABLE);
}

function isTextField(el: HTMLElement) {
  return el.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea');
}

function reduced() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Soft pulsing rings (and an optional pointing hand) around the highlighted controls.
 * Lives inside a screen's scrolling content, so the rings scroll with it.
 * Render it with key={focusKey} so each step or beat starts fresh. On mount, the first target is scrolled into view and focused.
 */
export function HighlightLayer({
  containerRef,
  scrollRef,
  highlight,
  focusKey,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  highlight: TourHighlight | undefined;
  focusKey: string;
}) {
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [width, setWidth] = useState(0);
  const [seq, setSeq] = useState(0);
  const userTookOver = useRef(false);
  const targets = highlight?.targets ?? [];
  const sequence = Boolean(highlight?.sequence);
  const shown = sequence ? targets.slice(Math.min(seq, targets.length - 1), Math.min(seq, targets.length - 1) + 1) : targets;
  const shownKey = shown.join("|");

  // Sequence mode: walk the ring through the targets once, then rest on the last.
  useEffect(() => {
    if (!sequence || targets.length < 2) return;
    if (seq >= targets.length - 1 || userTookOver.current) return;
    const id = window.setTimeout(() => setSeq((n) => n + 1), highlight?.sequenceMs ?? 1600);
    return () => window.clearTimeout(id);
  }, [sequence, seq, targets.length, highlight?.sequenceMs]);

  // Sequence mode: the ring follows the field the visitor is in; leaving it moves the ring on.
  useEffect(() => {
    const container = containerRef.current;
    if (!sequence || !container) return;
    const indexOf = (node: EventTarget | null) =>
      targets.findIndex((id) => {
        const el = findTarget(container, id);
        return el && node instanceof Node && el.contains(node);
      });
    const onIn = (e: FocusEvent) => {
      const i = indexOf(e.target);
      if (i >= 0) {
        userTookOver.current = true;
        setSeq(i);
      }
    };
    const onOut = (e: FocusEvent) => {
      const i = indexOf(e.target);
      if (i >= 0 && indexOf(e.relatedTarget) < 0) setSeq(Math.min(i + 1, targets.length - 1));
    };
    container.addEventListener("focusin", onIn);
    container.addEventListener("focusout", onOut);
    return () => {
      container.removeEventListener("focusin", onIn);
      container.removeEventListener("focusout", onOut);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sequence, targets.join("|"), containerRef]);

  // Measure the rings (and keep measuring: screens animate and reflow).
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const base = container.getBoundingClientRect();
        setWidth((w) => (Math.abs(w - container.clientWidth) < 1 ? w : container.clientWidth));
        const next: Box[] = [];
        for (const id of shown) {
          const el = findTarget(container, id);
          if (!el) continue;
          const r = el.getBoundingClientRect();
          next.push({ top: r.top - base.top - PAD, left: r.left - base.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
        }
        setBoxes((prev) =>
          prev.length === next.length &&
          prev.every(
            (b, i) =>
              Math.abs(b.top - next[i].top) < 0.5 &&
              Math.abs(b.left - next[i].left) < 0.5 &&
              Math.abs(b.width - next[i].width) < 0.5 &&
              Math.abs(b.height - next[i].height) < 0.5,
          )
            ? prev
            : next,
        );
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    window.addEventListener("resize", measure);
    const tick = window.setInterval(measure, 300);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("resize", measure);
      window.clearInterval(tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownKey, containerRef]);

  // Bring the current ring into view (and focus it) when the step or beat changes,
  // and keep sequence rings in view as they move.
  useEffect(() => {
    const container = containerRef.current;
    const scroller = scrollRef.current;
    const first = shown[0];
    if (!container || !first) return;
    const id = window.setTimeout(() => {
      const els = shown.map((t) => findTarget(container, t)).filter((e): e is HTMLElement => Boolean(e));
      if (els.length === 0 || !scroller) return;
      const s = scroller.getBoundingClientRect();
      const rects = els.map((e) => e.getBoundingClientRect());
      const top = Math.min(...rects.map((r) => r.top));
      const bottom = Math.max(...rects.map((r) => r.bottom));
      const margin = 16;
      // Everything already in view: leave the page where it is.
      if (top >= s.top && bottom <= s.bottom) return;
      const fits = bottom - top <= s.height - margin * 2;
      // All the rings fit: center them together. Otherwise bring the first one near the top.
      const offset = fits ? top - s.top - (s.height - (bottom - top)) / 2 : rects[0].top - s.top - margin * 2;
      scroller.scrollTo({ top: scroller.scrollTop + offset, behavior: reduced() ? "auto" : "smooth" });
    }, 380);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownKey, focusKey]);

  useEffect(() => {
    const container = containerRef.current;
    const first = targets[0];
    if (!container || !first) return;
    const id = window.setTimeout(() => {
      const el = findTarget(container, first);
      const f = el && focusableIn(el);
      if (!f) return;
      // Don't pop up the phone keyboard by itself.
      if (isTextField(f) && window.matchMedia("(pointer: coarse)").matches) return;
      if (document.activeElement && container.contains(document.activeElement) && document.activeElement !== document.body) return;
      f.focus({ preventScroll: true });
    }, 520);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);

  if (!highlight || boxes.length === 0) return null;
  const p = boxes[0];
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30">
      {boxes.map((b, i) => (
        <div key={i} className="yt-ring" style={{ top: b.top, left: b.left, width: b.width, height: b.height }} />
      ))}
      {highlight.pointer && (
        <svg
          viewBox="0 0 32 32"
          className="yt-pointer"
          style={{
            top: p.top + p.height - 10,
            left: Math.max(0, Math.min(p.left + p.width - 18, (width || 9999) - 36)),
          }}
        >
          <path
            d="M11 3.5c1.4 0 2.5 1.1 2.5 2.5v8.2l1.2-.2c1.2-.2 2.3.5 2.7 1.6l.1.3 1-.2c1.2-.1 2.2.6 2.6 1.7l1-.1c1.6-.1 2.9 1.2 2.9 2.8V25c0 2.2-1.8 4-4 4h-5.6c-1.3 0-2.5-.6-3.3-1.7l-5-6.9c-.8-1.1-.6-2.6.5-3.4.9-.6 2.1-.6 2.9.2l.9.9V6c0-1.4 1.1-2.5 2.5-2.5Z"
            fill="#fbf8f1"
            stroke="#1a3a2a"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
}
