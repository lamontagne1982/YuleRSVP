"use client";

import { useState } from "react";
import { Logo } from "@/components/logo";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { WalkHint } from "@/components/tour/screens/parts";
import { site } from "@/components/tour/screens/site";
import { shortDay } from "@/lib/gift-v2";
import { categoryOf } from "@/lib/occasions";
import { shareWhen } from "@/lib/share-link";
import { featuredGuest } from "@/lib/tour/helpers";

/**
 * The shared invite link page (/i/<code>), copied from app/i/[code]/page.tsx and
 * confirm-form.tsx: the friend confirms their phone or email, and lands on their own
 * invitation (a guest on the list). The email is filled in from the guest list.
 */
export function ShareConfirmScreen({ data, act }: ScreenProps) {
  const friend = featuredGuest(data);
  const [value, setValue] = useState(friend?.email ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cat = categoryOf("christmas");
  const host = data.hostName;

  return (
    <div className="flex min-h-[calc(100dvh-var(--yt-top))] flex-col bg-cream text-pine">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-10 pb-10 sm:pt-16">
        <p
          className="text-xs font-semibold tracking-[0.2em] uppercase"
          style={{ color: cat.theme.accent }}
        >
          {cat.eyebrow}
        </p>
        <p className="mt-2 font-display text-lg text-pine/80">
          {data.title} · {shareWhen(data.date, data.time || null)}
        </p>
        {data.secretSanta && (
          <p className="mt-2 inline-flex self-start rounded-full bg-gold/20 px-3 py-1 text-sm font-semibold text-pine">
            Join the Secret Santa by {shortDay(data.joinBy)}
            {data.budget ? ` (spending limit $${data.budget})` : ""}.
          </p>
        )}
        <form
          className="mt-6"
          noValidate
          data-testid="share-confirm"
          onSubmit={(e) => {
            e.preventDefault();
            // v6.17: anything (or nothing) works in the walkthrough.
            setPending(true);
            window.setTimeout(
              () => act({ on: "submit", target: "share-confirm" }),
              700,
            );
          }}
        >
          <h1 className="font-display text-[1.75rem] leading-tight font-semibold">
            Confirm your number or email to view {host}&rsquo;s invitation.
          </h1>
          <label htmlFor="tour-share-value" className="sr-only">
            Phone number or email
          </label>
          <input
            id="tour-share-value"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            type="text"
            autoComplete="email"
            placeholder="Phone or email"
            className="input mt-7 h-14 text-lg"
            data-tour="share-value"
          />
          <WalkHint className="mt-3" />
          {error && (
            <p role="alert" className="mt-2 text-sm font-medium text-berry">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="btn btn-lg btn-pine mt-5 h-14 w-full text-lg"
            data-tour="share-continue"
          >
            {pending ? "Checking…" : "Continue"}
          </button>
        </form>
      </main>
      <footer className="flex justify-center pb-6">
        <a
          href={site("/")}
          className="opacity-70 transition hover:opacity-100"
          aria-label="YuleRSVP home"
        >
          <Logo tone="dark" size="sm" />
        </a>
      </footer>
    </div>
  );
}
