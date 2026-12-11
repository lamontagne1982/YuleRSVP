"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { nameLaterAction, saveHostNameAction } from "@/app/account/actions";

/**
 * v6.5: gentle inline "What should guests call you?" prompt. Shown on the
 * dashboard and card page until the host has a real name; sending and copying
 * invite links wait for it (they're not hidden, just one step away).
 */
export function HostNameForm({
  title = "What should guests call you?",
  body = "Your name goes on every invitation and link preview, like \u201cDaniel Lamontagne invited you\u201d. Guests never see your username or email.",
  compact = false,
  allowLater = false,
}: {
  title?: string;
  body?: string;
  compact?: boolean;
  /** v6.6: show a "Later" button that hides the prompt for now. */
  allowLater?: boolean;
}) {
  const router = useRouter();
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <form
      data-testid="host-name-form"
      className={`rounded-2xl border border-gold/60 bg-parchment text-pine ${compact ? "p-4" : "p-5"}`}
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const r = await saveHostNameAction({ firstName: first, lastName: last });
          if (!r.ok) return setError(r.message);
          toast(r.message, "success");
          router.refresh();
        });
      }}
    >
      <p className="flex items-center gap-2 font-display text-lg font-semibold">
        <Icon name="edit" className="h-4 w-4 text-berry" />
        {title}
      </p>
      <p className="mt-1 text-sm text-muted">{body}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <input aria-label="First name" placeholder="First name" value={first} onChange={(e) => setFirst(e.target.value)} maxLength={40} autoComplete="given-name" className="input" />
        <input aria-label="Last name" placeholder="Last name" value={last} onChange={(e) => setLast(e.target.value)} maxLength={40} autoComplete="family-name" className="input" />
        <button type="submit" disabled={pending} className="btn btn-pine">
          {pending ? "Saving…" : "Save my name"}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-berry">{error}</p>}
      {allowLater && (
        <p className="mt-3 text-sm text-muted">
          <button
            type="button"
            disabled={pending}
            className="font-semibold text-pine underline underline-offset-2 hover:text-berry"
            onClick={() => {
              setHidden(true);
              start(async () => {
                await nameLaterAction();
              });
            }}
          >
            Later
          </button>{" "}
          · You&rsquo;ll be asked again before you send an invitation.
        </p>
      )}
    </form>
  );
}
