"use client";

import Link from "next/link";
import { useState } from "react";

/** v6.21: on a phone the landing page links fold into one clean menu. "Get started free" stays visible. */
export function SiteMenu() {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative sm:hidden" data-testid="site-menu">
      <button
        type="button"
        className="btn btn-sm btn-ghost-light"
        aria-expanded={open}
        aria-controls="site-menu-panel"
        onClick={() => setOpen((o) => !o)}
        data-testid="site-menu-button"
      >
        Menu
      </button>
      {open && (
        <div id="site-menu-panel" className="absolute right-0 mt-2 w-52 rounded-2xl bg-pine-950/95 p-2 shadow-card ring-1 ring-white/15" data-testid="site-menu-panel">
          {[
            ["/tour", "Take the tour"],
            ["/login", "Sign in"],
            ["#how", "How it works"],
            ["#features", "Features"],
            ["#faq", "Questions"],
          ].map(([href, label]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2.5 text-sm font-medium text-cream hover:bg-white/10">
              {label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
