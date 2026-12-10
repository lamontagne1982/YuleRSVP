"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { site } from "@/components/tour/screens/site";

/*
 * Copies of real page frames for the tour. The real ones are server components
 * (they read the signed-in user), so the tour can't use them directly; the markup and
 * classes here are taken from them as is. Links inside go nowhere (the player stops them).
 */

/**
 * v6.17: the gentle hint on every sign-in-like or form-like screen. The fields take anything
 * (or nothing); nothing typed is used or sent. `button` is the name of the button the visitor taps next.
 */
export function WalkHint({ button = "Continue", tone = "light", className = "" }: { button?: string; tone?: "light" | "dark"; className?: string }) {
  return (
    <p
      className={
        "flex items-start gap-2 rounded-xl px-3 py-2 text-[13px] leading-snug " +
        (tone === "dark" ? "bg-white/[0.08] text-cream/85 ring-1 ring-gold/25 " : "bg-gold/15 text-pine/85 ring-1 ring-gold/35 ") +
        className
      }
      data-testid="walk-hint"
      role="note"
    >
      <Icon name="smile" className={"mt-0.5 h-4 w-4 shrink-0 " + (tone === "dark" ? "text-gold-300" : "text-berry")} />
      <span>
        This is just the walkthrough, so type anything (or nothing) and tap <strong className="font-semibold">{button}</strong>.
      </span>
    </p>
  );
}

/** components/host-shell.tsx: header with nav, page heading, footer. */
export function TourHostShell({
  hostName,
  active,
  eyebrow,
  title,
  subtitle,
  actions,
  onNav,
  children,
}: {
  onNav?: (item: string) => void;
  hostName: string;
  active: "Dashboard" | "Cards" | "Contacts" | "Demo";
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-cream text-pine">
      <header className="yt-sticky-top sticky z-40 border-b border-white/10 bg-pine-950 text-cream shadow-[0_8px_24px_-16px_rgb(0_0_0/0.6)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <a
            href={site("/dashboard")}
            aria-label="YuleRSVP dashboard"
            className="shrink-0"
          >
            <Logo tone="light" />
          </a>
          <div className="order-last -mx-1 w-full sm:order-none sm:mx-0 sm:w-auto">
            {/* components/nav-links.tsx */}
            <nav
              aria-label="Main"
              className="flex items-center gap-1 overflow-x-auto text-sm"
            >
              {(["Dashboard", "Cards", "Contacts", "Demo"] as const).map((item) => (
                <a
                  key={item}
                  href={`/${item.toLowerCase()}`}
                  data-tour={"nav-" + item.toLowerCase()}
                  onClick={() => onNav?.(item.toLowerCase())}
                  aria-current={item === active ? "page" : undefined}
                  className={`rounded-full px-3.5 py-1.5 font-medium whitespace-nowrap transition ${
                    item === active
                      ? "bg-white/12 text-cream ring-1 ring-white/15"
                      : "text-cream/70 hover:bg-white/5 hover:text-cream"
                  }`}
                >
                  {item}
                </a>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-1">
            {/* components/account-chip.tsx */}
            <a
              href={site("/account")}
              className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-medium text-cream/85 transition hover:bg-white/10 hover:text-cream"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gold/20 text-xs font-semibold text-gold-300">
                {hostName.charAt(0).toUpperCase()}
              </span>
              <span className="max-w-[9rem] truncate">{hostName}</span>
            </a>
            <button type="button" className="btn btn-sm btn-ghost-light">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
            <h1 className="font-display text-3xl font-semibold tracking-tight text-pine sm:text-4xl">
              {title}
            </h1>
            {subtitle && (
              <div className="mt-2 text-base text-muted">{subtitle}</div>
            )}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
        <div className="mt-8">{children}</div>
      </main>

      <footer className="border-t border-line/50 bg-cream-50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-muted sm:px-6">
          <Logo size="sm" />
          <p>
            Private links for every guest. Invites go out only when you send
            them.
          </p>
        </div>
      </footer>
    </div>
  );
}

/**
 * components/toaster.tsx, one toast. Shown just above the tour's subtitle bar so the two
 * never overlap (the real one sits at the bottom of the window). Fades after a few seconds.
 */
export function TourToast({
  message,
  tone = "success",
  ms = 3200,
  action,
}: {
  message: string;
  tone?: "success" | "error";
  ms?: number;
  /** v6.15: an Undo button, like the real toast. */
  action?: { label: string; onClick: () => void };
}) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setOn(false), ms);
    return () => window.clearTimeout(id);
  }, [ms]);
  if (!on) return null;
  return (
    <div className="yt-toast-slot" aria-live="polite">
      <div
        role="status"
        className="yt-toast pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-pine-950/95 py-2.5 pr-5 pl-3 text-sm text-cream shadow-lift ring-1 ring-white/10"
        data-testid="tour-toast"
      >
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${tone === "error" ? "bg-berry" : "bg-pine-600"}`}
        >
          <Icon
            name={tone === "error" ? "x" : "check"}
            className="h-3.5 w-3.5"
            strokeWidth={2.6}
          />
        </span>
        {message}
        {action && (
          <button
            type="button"
            data-tour="toast-undo"
            data-testid="toast-action"
            className="ml-1 rounded-full bg-gold px-3 py-1 text-xs font-semibold text-pine-950 hover:bg-gold-300"
            onClick={() => {
              setOn(false);
              action.onClick();
            }}
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
