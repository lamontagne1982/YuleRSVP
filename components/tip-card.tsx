"use client";

import { useState, useTransition } from "react";
import { dismissTipAction } from "@/app/account/actions";
import { Icon } from "@/components/icons";

/**
 * v6.7 contextual tip: a cream card with two or three sentences and "Got it".
 * Shown the first time a host opens a section; once dismissed it never returns
 * (profiles.tips_seen). Same style as the guest page's "How this works".
 */
export function TipCard({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const [hidden, setHidden] = useState(false);
  const [pending, start] = useTransition();
  if (hidden) return null;
  return (
    <aside data-testid={`tip-${id}`} className="flex gap-3 rounded-2xl border border-gold/40 bg-cream-50 px-4 py-3.5 text-pine shadow-sm">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold-900">
        <Icon name="sparkle" className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">{children}</p>
        <button
          type="button"
          className="btn btn-outline btn-sm mt-3"
          disabled={pending}
          onClick={() => {
            setHidden(true);
            start(() => dismissTipAction(id));
          }}
        >
          Got it
        </button>
      </div>
    </aside>
  );
}
