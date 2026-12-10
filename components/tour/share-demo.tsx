"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icons";

/**
 * v6.17: "Share this". Copies the demo's own link. On a phone (or anywhere the Web Share API
 * is offered to a touch screen) it opens the share sheet instead. Falls back to selecting the
 * text when the browser won't let a page write to the clipboard.
 */
export const WALKTHROUGH = {
  /** The warm opener shown in the title card (REVIEW-v6.17.md lists the options). */
  opener: "Take a little walk through a YuleRSVP party. Tap along. Nothing here is real, and nothing gets sent.",
  openerShort: "Take a little walk through a YuleRSVP party.",
  badge: "Just a walkthrough · tap anything",
  formHint: "This is just the walkthrough, so type anything (or nothing) and tap",
} as const;

export function ShareDemoButton({ slug, title, className = "btn btn-sm btn-ghost-light", testId = "share-demo" }: { slug: string; title: string; className?: string; testId?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const timer = useRef<number | null>(null);
  const url = () => window.location.origin + "/tour/" + slug;
  function flash(next: "copied" | "manual") {
    setState(next);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2600);
  }
  async function share() {
    const link = url();
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (touch && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: title + " · YuleRSVP", text: "A little YuleRSVP walkthrough: " + title, url: link });
        return;
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      flash("copied");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = link;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      document.body.removeChild(ta);
      flash(ok ? "copied" : "manual");
      if (!ok) window.prompt("Copy this link", link);
    }
  }
  return (
    <button type="button" onClick={share} className={className} data-testid={testId} data-tour-exit="" aria-live="polite">
      <Icon name={state === "copied" ? "check" : "link"} className="h-3.5 w-3.5" />
      {state === "copied" ? "Link copied" : "Share this"}
    </button>
  );
}
