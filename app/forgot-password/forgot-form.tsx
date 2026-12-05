"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { requestPasswordResetAction } from "@/app/login/actions";
import { Icon } from "@/components/icons";
import { authErrorMessage } from "@/lib/auth-messages";

export function ForgotForm() {
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");
  const [identifier, setIdentifier] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(urlError ? authErrorMessage(urlError) : null);
  const [pending, start] = useTransition();

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    start(async () => {
      const r = await requestPasswordResetAction(identifier);
      if (r.ok) setSent(true);
      else setError(r.error);
    });
  }

  if (sent) {
    return (
      <div className="surface w-full max-w-md p-7 text-center sm:p-9">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-parchment text-berry">
          <Icon name="envelope" className="h-7 w-7" />
        </span>
        <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight">Check your email</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          If there&apos;s an account for <strong className="font-semibold break-all text-pine">{identifier.trim()}</strong>,
          a link to choose a new password is on its way. It works once and expires after an hour.
        </p>
        <button type="button" onClick={() => setSent(false)} className="btn btn-outline mt-6 w-full">
          Try a different email
        </button>
        <Link href="/login" className="mt-3 inline-block text-sm font-semibold text-berry hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="surface w-full max-w-md p-7 sm:p-9">
      <Link href="/login" className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-berry">
        <Icon name="chevronRight" className="h-3 w-3 rotate-180" />
        Back to sign in
      </Link>
      <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight">Forgot your password?</h1>
      <p className="mt-1.5 text-sm text-muted">Enter your email or username and we&apos;ll send you a link to choose a new one.</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="field-label">
          Email or username
          <input
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder="you@example.com or @username"
            className="input"
          />
        </label>
        {error && (
          <p role="alert" className="rounded-xl bg-berry/10 px-3.5 py-2.5 text-sm text-berry">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary w-full py-3">
          {pending ? "Sending…" : "Send reset link"}
        </button>
      </form>
    </div>
  );
}
