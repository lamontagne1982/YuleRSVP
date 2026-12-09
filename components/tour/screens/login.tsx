"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { Logo, LogoMark } from "@/components/logo";
import type { ScreenProps } from "@/components/tour/screens/screen-props";

/**
 * Scene 2: "Sign in with a link" (the magic-link mode of app/login/login-form.tsx),
 * then the sign-in email arriving, so the jump to the dashboard is explained.
 */
export function LoginScreen({ data, update, act, beat }: ScreenProps) {
  const [email, setEmail] = useState(data.email);
  const [error, setError] = useState<string | null>(null);
  const sent = beat >= 1;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Please type your email, like you@example.com.");
      return;
    }
    setError(null);
    update({ email: value });
    act({ on: "submit", target: "login" });
  }

  return (
    <div className="flex min-h-full flex-col items-center bg-cream px-4 py-8 @2xl:py-12">
      <div className="mb-6">
        <Logo size="md" />
      </div>
      {!sent ? (
        <form onSubmit={onSubmit} className="surface w-full max-w-md p-6 @md:p-8" noValidate>
          <h2 className="font-display text-3xl font-semibold tracking-tight">Sign in with a link</h2>
          <p className="mt-1.5 text-sm text-muted">We&apos;ll email you a one-time sign-in link. No password needed.</p>
          <div className="mt-6 space-y-4">
            <label className="field-label" data-tour="email">
              Your email
              <input
                type="email"
                inputMode="email"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input"
                aria-invalid={error ? true : undefined}
              />
            </label>
            {error && (
              <p role="alert" className="rounded-xl bg-berry/10 px-3.5 py-2.5 text-sm text-berry">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn-primary w-full py-3" data-tour="send-link">
              <Icon name="mail" className="h-4 w-4" />
              Email me a link
            </button>
          </div>
        </form>
      ) : (
        <div className="w-full max-w-md space-y-4">
          <div className="surface p-6 text-center @md:p-7">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-parchment text-berry">
              <Icon name="envelope" className="h-6 w-6" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight">Check your email</h2>
            <p className="mt-1.5 text-sm text-muted">
              We sent a sign-in link to <strong className="font-semibold break-all text-pine">{data.email}</strong>.
            </p>
          </div>

          {/* The email, as it lands in their inbox */}
          <div className="yt-drop overflow-hidden rounded-2xl border border-line/60 bg-white shadow-card">
            <div className="flex items-center gap-2 border-b border-line/40 bg-cream-50 px-4 py-2 text-[11px] font-semibold tracking-wide text-muted uppercase">
              <Icon name="mail" className="h-3.5 w-3.5" />
              Your inbox · just now
            </div>
            <div className="flex gap-3 px-4 py-4">
              <LogoMark className="h-9 w-9 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
                  <span className="font-semibold text-pine">YuleRSVP</span>
                  <span className="text-xs text-muted">to {data.email}</span>
                </p>
                <p className="mt-0.5 text-sm font-semibold text-pine">Your sign-in link</p>
                <p className="mt-1 text-sm text-muted">Click below to sign in. This link works once.</p>
                <button
                  type="button"
                  data-tour="email-link"
                  onClick={() => act({ on: "click", target: "email-link" })}
                  className="btn btn-primary mt-3"
                >
                  Log in to YuleRSVP
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
