"use client";

import { useState } from "react";
import { WELCOME_EXAMPLE, WELCOME_MAX } from "@/lib/welcome";

/**
 * v6.16: an optional welcome line near the top of the invitation. Off by default.
 * With no words of your own, guests see standard wording that fits their invitation.
 */
export function WelcomeControl({ on, text }: { on: boolean; text: string }) {
  const [enabled, setEnabled] = useState(on);
  return (
    <div className="rounded-2xl bg-cream-50 px-4 py-3 ring-1 ring-line/60" data-testid="welcome-control">
      <input type="hidden" name="welcome_v616" value="1" />
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name="welcome_on"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-pine"
        />
        <span>
          <span className="block text-sm font-semibold">Add a warm welcome line at the top</span>
          <span className="block text-xs text-muted">
            Meet people where they are. In-person guests see the address and an easy way to drop in by video or phone if they can&rsquo;t make it. Drop-in guests see &ldquo;no gifts, no pressure, just say hi.&rdquo;
          </span>
        </span>
      </label>
      {enabled && (
        <label className="field-label mt-3">
          Your own words <span className="font-normal text-muted">(optional)</span>
          <textarea
            name="welcome_text"
            rows={2}
            maxLength={WELCOME_MAX}
            defaultValue={text}
            className="input"
            placeholder={WELCOME_EXAMPLE}
          />
          <span className="mt-1 block text-xs font-normal text-muted">Leave it empty to use the standard wording, matched to each guest&rsquo;s invitation.</span>
        </label>
      )}
    </div>
  );
}
