"use client";

import { useRef, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { HighlightLayer } from "@/components/tour/highlight-layer";
import type { TourHighlight, TourScreen } from "@/lib/tour/types";

/**
 * The window a mock screen sits in: a light browser window for the host, a phone
 * outline for the guest (on wide screens), or nothing for full-bleed screens.
 * The content scrolls inside it, and the highlight rings scroll with the content.
 */
export function DeviceFrame({
  screen,
  highlight,
  focusKey,
  children,
}: {
  screen: TourScreen;
  highlight: TourHighlight | undefined;
  focusKey: string;
  children: ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const frame = screen.frame ?? "browser";

  const body = (
    <div ref={scrollRef} className="yt-scroll relative flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain">
      <div ref={contentRef} className="@container relative flex flex-1 flex-col text-pine *:grow">
        {children}
        <HighlightLayer key={focusKey} containerRef={contentRef} scrollRef={scrollRef} highlight={highlight} focusKey={focusKey} />
      </div>
    </div>
  );

  if (frame === "none") {
    return <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-[1.4rem] ring-1 ring-white/10">{body}</div>;
  }

  const bar = screen.url ? (
    <div className="flex shrink-0 items-center gap-3 border-b border-line/50 bg-cream-50 px-3 py-2">
      {frame === "browser" && (
        <span className="hidden gap-1.5 sm:flex" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-berry/50" />
          <span className="h-2.5 w-2.5 rounded-full bg-gold/60" />
          <span className="h-2.5 w-2.5 rounded-full bg-pine-600/50" />
        </span>
      )}
      <span className="mx-auto flex min-w-0 items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] text-muted ring-1 ring-line/50 sm:text-xs">
        <Icon name="lock" className="h-3 w-3 shrink-0" />
        <span className="truncate">{screen.url}</span>
      </span>
      {frame === "browser" && <span className="hidden w-[46px] sm:block" aria-hidden="true" />}
    </div>
  ) : null;

  if (frame === "phone") {
    return (
      <div className="flex h-full min-h-0 justify-center">
        <div className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[1.4rem] bg-white shadow-lift ring-1 ring-white/15 lg:max-w-[25rem] lg:rounded-[2.6rem] lg:border-[10px] lg:border-pine-900 lg:ring-white/20">
          {bar}
          {body}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-[1.4rem] bg-white shadow-lift ring-1 ring-white/15">
      {bar}
      {body}
    </div>
  );
}
