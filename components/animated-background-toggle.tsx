"use client";

import { useState, useTransition } from "react";
import { setAnimatedBackground } from "@/app/cards/[id]/v621-actions";
import { toast } from "@/components/toaster";

const NAMES: Record<string, string> = {
  christmas: "gently falling snow",
  easter: "drifting spring petals",
  ramadan: "twinkling stars and lanterns",
  eid_fitr: "twinkling stars and lanterns",
  eid_adha: "twinkling stars and lanterns",
  new_year: "soft sparkles",
};

/** v6.21: optional animated background on the guest invitation. Off by default. */
export function AnimatedBackgroundToggle({ cardId, on, category, ready }: { cardId: string; on: boolean; category: string | null; ready: boolean }) {
  const [checked, setChecked] = useState(on);
  const [pending, start] = useTransition();
  const what = NAMES[category ?? ""] ?? "soft twinkling stars";
  return (
    <section className="surface mt-8 p-5 sm:p-6" data-testid="animated-background-setting">
      <h2 className="font-display text-xl font-semibold">Animated background</h2>
      <p className="mt-1 text-sm text-muted">
        Adds {what} behind the invitation. It moves slowly, stays still for guests who prefer less motion, and is off unless you turn it on.
      </p>
      {!ready ? (
        <p className="mt-3 text-sm text-muted">This needs the v6.21 database update (migration 018).</p>
      ) : (
        <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-pine">
          <input
            type="checkbox"
            className="h-5 w-5 accent-pine"
            checked={checked}
            disabled={pending}
            data-testid="animated-background-toggle"
            onChange={(e) => {
              const next = e.target.checked;
              setChecked(next);
              start(async () => {
                const r = await setAnimatedBackground(cardId, next);
                if (!r.ok) {
                  setChecked(!next);
                  toast(r.error ?? "Couldn't save that.", "error");
                } else toast(r.message ?? "Saved");
              });
            }}
          />
          Show an animated background to guests
        </label>
      )}
    </section>
  );
}
