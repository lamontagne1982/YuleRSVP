"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { chooseUsernameAction, dismissUsernamePromptAction } from "@/app/account/actions";
import { UsernameField, type UsernameState } from "@/components/auth/username-field";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";

/** Shown once to hosts who signed up before usernames existed. */
export function UsernamePrompt({ suggestion }: { suggestion: string }) {
  const router = useRouter();
  const [name, setName] = useState(suggestion);
  const [state, setState] = useState<UsernameState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [pending, start] = useTransition();
  if (hidden) return null;

  return (
    <section className="surface mb-8 overflow-hidden">
      <div className="grid gap-5 p-6 sm:grid-cols-[minmax(0,1fr)_22rem] sm:items-start">
        <div className="flex gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-gold-900">
            <Icon name="sparkle" className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-xl font-semibold">Pick a username</h2>
            <p className="mt-1 text-sm text-muted">
              New: sign in with a username instead of your email. You can change it any time in Account.
            </p>
          </div>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (state === "taken" || state === "invalid") return;
            setError(null);
            start(async () => {
              const r = await chooseUsernameAction(name);
              if (!r.ok) return setError(r.message);
              toast(r.message);
              setHidden(true);
              router.refresh();
            });
          }}
          className="space-y-3"
        >
          <UsernameField value={name} onChange={setName} onStateChange={setState} label="Your username" />
          {error && (
            <p role="alert" className="rounded-xl bg-berry/10 px-3.5 py-2 text-sm text-berry">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button type="submit" disabled={pending || state === "checking"} className="btn btn-primary flex-1">
              {pending ? "Saving…" : "Save username"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  setHidden(true);
                  await dismissUsernamePromptAction();
                })
              }
              className="btn btn-outline"
            >
              Not now
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
