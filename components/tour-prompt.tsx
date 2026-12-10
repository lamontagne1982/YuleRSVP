"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { dismissTourPrompt } from "@/app/dashboard/actions";
import { Icon } from "@/components/icons";

/**
 * v6.12: on the first sign-in, an optional invitation to watch the full tour. Never forced.
 * "Show me" starts the interactive tour; "No thanks" hides it. Either way it never shows
 * again (profiles.tour_prompt_done_at). The Demo page in the nav has every tour any time.
 */
export function TourPrompt({ length }: { length: string }) {
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  const [pending, start] = useTransition();
  if (hidden) return null;
  return (
    <section className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl bg-pine p-5 text-cream shadow-lift ring-1 ring-gold/40" data-testid="tour-prompt" aria-label="Optional tour">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold/20 text-gold-300">
        <Icon name="play" className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg font-semibold">New here? Watch the whole party play out first.</p>
        <p className="text-sm text-cream/75">An interactive tour with example guests ({length.toLowerCase()}). Optional, and nothing is sent.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-gold btn-sm"
          disabled={pending}
          data-testid="tour-prompt-start"
          onClick={() =>
            start(async () => {
              await dismissTourPrompt();
              router.push("/tour/send-an-invitation");
            })
          }
        >
          Show me the tour
        </button>
        <button
          type="button"
          className="btn btn-ghost-light btn-sm"
          disabled={pending}
          data-testid="tour-prompt-dismiss"
          onClick={() => {
            setHidden(true);
            start(async () => {
              await dismissTourPrompt();
            });
          }}
        >
          No thanks
        </button>
      </div>
    </section>
  );
}
