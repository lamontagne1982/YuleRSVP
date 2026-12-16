"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { TourHighlight } from "@/lib/tour/types";

/** Space kept clear at the top (tour bar) and bottom (subtitle bar) when scrolling a target into view. */
export type Band = { top: number; bottom: number };

type Box = {
  key: string;
  top: number;
  left: number;
  width: number;
  height: number;
  radius: string;
  fixed: boolean;
};

const PAD = 4;

/** "send-all" -> [data-tour="send-all"]; anything that looks like a selector is used as is. */
function selectorOf(target: string): string {
  return /^[\w-]+$/.test(target) ? `[data-tour="${target}"]` : target;
}

/** The element for a target, plus the offset of the iframe it sits in ("frame >> selector"). */
function find(target: string): { el: Element; dx: number; dy: number } | null {
  const [outer, inner] = target.split(" >> ");
  try {
    if (inner !== undefined) {
      const frame = document.querySelector(selectorOf(outer));
      if (!(frame instanceof HTMLIFrameElement)) return null;
      const el = frame.contentDocument?.querySelector(selectorOf(inner));
      if (!el) return null;
      const r = frame.getBoundingClientRect();
      return { el, dx: r.left + frame.clientLeft, dy: r.top + frame.clientTop };
    }
    const el = document.querySelector(
      `[data-tour-stage] ${selectorOf(outer)}, [data-tour-overlay] ${selectorOf(outer)}`,
    );
    return el ? { el, dx: 0, dy: 0 } : null;
  } catch {
    return null;
  }
}

/** Does the element sit inside something position: fixed (a dialog)? Then its ring is fixed too. */
function inFixed(el: Element): boolean {
  for (
    let n: Element | null = el;
    n && n !== document.body;
    n = n.parentElement
  ) {
    if (getComputedStyle(n).position === "fixed") return true;
  }
  return false;
}

function measure(targets: string[]): Box[] {
  const boxes: Box[] = [];
  for (const t of targets) {
    const hit = find(t);
    if (!hit) continue;
    const r = hit.el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const fixed = hit.dx === 0 && inFixed(hit.el);
    const radius = getComputedStyle(hit.el).borderTopLeftRadius;
    const px = parseFloat(radius) || 0;
    boxes.push({
      key: t,
      fixed,
      // Document coordinates: the ring is part of the page, so it scrolls with the target.
      top: r.top + hit.dy - PAD + (fixed ? 0 : window.scrollY),
      // v6.12: never wider than the screen (the glow is 5px past the box), so no sideways scroll.
      left: Math.max(5, r.left + hit.dx - PAD) + (fixed ? 0 : window.scrollX),
      width: Math.max(
        20,
        Math.min(r.left + hit.dx - PAD + r.width + PAD * 2, document.documentElement.clientWidth - 5) - Math.max(5, r.left + hit.dx - PAD),
      ),
      height: r.height + PAD * 2,
      radius: px >= r.height / 2 - 1 ? "9999px" : `${px + PAD}px`,
    });
  }
  return boxes;
}

const same = (a: Box[], b: Box[]) =>
  a.length === b.length &&
  a.every((x, i) => {
    const y = b[i];
    return (
      x.key === y.key &&
      x.fixed === y.fixed &&
      Math.abs(x.top - y.top) < 0.5 &&
      Math.abs(x.left - y.left) < 0.5 &&
      Math.abs(x.width - y.width) < 0.5 &&
      Math.abs(x.height - y.height) < 0.5
    );
  });

/**
 * The ring (and small hand) around the control to use.
 *
 * Rings are drawn in page coordinates (an absolutely positioned layer at the top of
 * the document), so when the visitor scrolls, the ring moves with its button exactly,
 * like part of the page. Nothing here listens for scrolling to move rings around;
 * measurements only refresh when the layout changes. Targets inside a fixed dialog get
 * a fixed ring.
 */
export function HighlightLayer({
  highlight,
  focusKey,
  band,
  paused,
}: {
  highlight?: TourHighlight;
  focusKey: string;
  band: Band;
  paused: boolean;
}) {
  const all = highlight?.targets ?? [];
  const [seqIndex, setSeqIndex] = useState(0);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const scrolledFor = useRef<string | null>(null);
  // v6.24: the ring shows once its target is in the clear band (after the gentle scroll), so it never
  // appears off screen or under the caption, even for a moment (after Back, or when a beat moves it).
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const bandRef = useRef(band);
  useEffect(() => {
    bandRef.current = band;
  }, [band]);

  // Sequence mode: step through the targets, then rest on the last. (The player keys this
  // component by beat, so the sequence starts over on every beat.)
  const sequence = Boolean(highlight?.sequence) && all.length > 1;
  useEffect(() => {
    if (!sequence || paused) return;
    const ms = highlight?.sequenceMs ?? 1500;
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      if (i >= all.length) {
        window.clearInterval(id);
        return;
      }
      setSeqIndex(i);
    }, ms);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, sequence, paused]);

  const active = sequence ? [all[Math.min(seqIndex, all.length - 1)]] : all;
  const activeKey = active.join("|");

  // Measure now and whenever the layout changes (fonts, images, a section opening).
  useEffect(() => {
    if (paused || active.length === 0) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const next = measure(active);
        setBoxes((prev) => (same(prev, next) ? prev : next));
      });
    };
    update();
    const id = window.setInterval(update, 300);
    const ro = new ResizeObserver(update);
    ro.observe(document.body);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(id);
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, paused]);

  // Bring the target into the clear band between the tour bar and the subtitle bar, once per beat
  // (and once more per sequence target). Never in response to the visitor's own scrolling.
  useEffect(() => {
    if (paused || active.length === 0) return;
    const key = `${focusKey}:${activeKey}`;
    if (scrolledFor.current === key) {
      // Already brought into view (the effect ran again, e.g. after a pause): just show the ring.
      const t = window.setTimeout(() => setReadyKey(key), 0);
      return () => window.clearTimeout(t);
    }
    let tries = 0;
    const later: number[] = [];
    let userMoved = false;
    const moved = () => {
      userMoved = true;
    };
    window.addEventListener("wheel", moved, { passive: true });
    window.addEventListener("touchmove", moved, { passive: true });
    window.addEventListener("keydown", moved);
    const id = window.setInterval(() => {
      tries += 1;
      const hits = (sequence ? active : all)
        .map(find)
        .filter((h): h is NonNullable<ReturnType<typeof find>> => h !== null);
      if (hits.length === 0) {
        if (tries > 20) window.clearInterval(id);
        return;
      }
      window.clearInterval(id);
      scrolledFor.current = key;
      if (hits.every((h) => h.dx === 0 && inFixed(h.el))) {
        setReadyKey(key);
        return;
      }
      // v6.24: bring it into view now, and check again twice as the screen settles (a screen that is
      // still drawing, or that scrolls itself, can push the target back out of sight, as after Back).
      // Never if the visitor has scrolled in the meantime.
      const moving = bring(hits);
      if (!moving) setReadyKey(key);
      else later.push(window.setTimeout(() => setReadyKey(key), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 60 : 520));
      // Keep it in view while the screen settles (an envelope opening, a section growing), for up to
      // 6 s, unless the visitor scrolls.
      let checks = 0;
      const guard = window.setInterval(() => {
        checks += 1;
        if (userMoved || checks > 15) {
          window.clearInterval(guard);
          return;
        }
        const again = (sequence ? active : all).map(find).filter((h): h is NonNullable<ReturnType<typeof find>> => h !== null);
        if (again.length) bring(again);
      }, 400);
      later.push(guard);
    }, 120);
    function bring(hits: NonNullable<ReturnType<typeof find>>[]): boolean {
      // v6.24: a target inside its own scrolling panel (a side sheet, the game card) is scrolled into
      // that panel's view first, gently, so the spotlight never points at something out of sight.
      const bandNow = bandRef.current;
      const panelShift = hits.map((h) => {
        let c: HTMLElement | null = h.el.parentElement;
        while (c && c !== document.body) {
          const st = getComputedStyle(c);
          if (/(auto|scroll)/.test(st.overflowY) && c.scrollHeight > c.clientHeight + 2) break;
          c = c.parentElement;
        }
        if (!c || c === document.body) return 0;
        const cr = c.getBoundingClientRect();
        const r = h.el.getBoundingClientRect();
        const lo = Math.max(cr.top, bandNow.top) + 12;
        const hi = Math.min(cr.bottom, window.innerHeight - bandNow.bottom) - 12;
        let d = 0;
        if (r.bottom > hi) d = Math.min(r.bottom - hi, r.top - lo);
        else if (r.top < lo) d = r.top - lo;
        const max = c.scrollHeight - c.clientHeight - c.scrollTop;
        d = Math.max(-c.scrollTop, Math.min(max, d));
        if (Math.abs(d) > 1) c.scrollBy({ top: d, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        return d;
      });
      const rects = hits.map((h, i) => {
        const r = h.el.getBoundingClientRect();
        return { top: r.top + h.dy - panelShift[i], bottom: r.bottom + h.dy - panelShift[i] };
      });
      const top = Math.min(...rects.map((r) => r.top));
      const bottom = Math.max(...rects.map((r) => r.bottom));
      const b = bandRef.current;
      // The app's own sticky header (under the tour bar) covers the page too.
      const sticky = document.querySelector("[data-tour-stage] .yt-sticky-top");
      const stickyBottom = sticky ? sticky.getBoundingClientRect().bottom : 0;
      const clearTop = Math.max(b.top, stickyBottom) + 16;
      const clearBottom = window.innerHeight - b.bottom - 16;
      if (top >= clearTop && bottom <= clearBottom) return panelShift.some((d) => Math.abs(d) > 1);
      const room = clearBottom - clearTop;
      const height = bottom - top;
      // Center it in the clear band; if it's taller than the band, line up its top.
      const shift =
        height <= room ? top - clearTop - (room - height) / 2 : top - clearTop;
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      window.scrollTo({
        top: Math.max(0, window.scrollY + shift),
        behavior: reduce ? "auto" : "smooth",
      });
      return true;
    }
    return () => {
      window.clearInterval(id);
      later.forEach((t) => { window.clearTimeout(t); window.clearInterval(t); });
      window.removeEventListener("wheel", moved);
      window.removeEventListener("touchmove", moved);
      window.removeEventListener("keydown", moved);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, activeKey, paused]);

  const focusNow = focusKey + ":" + activeKey;
  if (
    typeof document === "undefined" ||
    readyKey !== focusNow ||
    paused ||
    active.length === 0 ||
    boxes.length === 0
  )
    return null;
  const pointerOn = Boolean(highlight?.pointer);
  const ring = (b: Box, i: number) => (
    <div
      key={b.key}
      className="yt-spot"
      style={{
        top: b.top,
        left: b.left,
        width: b.width,
        height: b.height,
        borderRadius: b.radius,
      }}
      data-testid="tour-ring"
    >
      {pointerOn && i === 0 && (
        <svg
          viewBox="0 0 24 24"
          className="yt-hand"
          aria-hidden="true"
          data-testid="tour-pointer"
        >
          <path
            d="M9.2 3.6a1.6 1.6 0 0 1 3.2 0v6.1l.6-.1a1.6 1.6 0 0 1 3 .6 1.6 1.6 0 0 1 2.7 1 1.6 1.6 0 0 1 2.3 1.4v3.6c0 3.4-2.5 6.2-5.9 6.2h-1.6c-1.8 0-3.4-.8-4.5-2.2l-3.6-4.6a1.6 1.6 0 0 1 2.4-2.1l1.4 1.3z"
            fill="#fbf7ee"
            stroke="#173527"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
  const docBoxes = boxes.filter((b) => !b.fixed);
  const fixedBoxes = boxes.filter((b) => b.fixed);
  return createPortal(
    <>
      {docBoxes.length > 0 && (
        <div className="yt-spot-layer" aria-hidden="true">
          {docBoxes.map(ring)}
        </div>
      )}
      {fixedBoxes.length > 0 && (
        <div className="yt-spot-layer yt-spot-layer-fixed" aria-hidden="true">
          {fixedBoxes.map(ring)}
        </div>
      )}
    </>,
    document.body,
  );
}
