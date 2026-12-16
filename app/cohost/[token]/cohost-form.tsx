"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { cohostCreateAccount, cohostEmailLink, cohostSignIn, type CohostResult } from "./actions";

/**
 * v6.24: one screen. The invited email is filled in and can't be changed. New to YuleRSVP: name and a
 * password, then one tap. Already have an account: password, or a sign-in link by email.
 */
export function CohostForm({ token, email, hasAccount, hostName, title, when }: { token: string; email: string; hasAccount: boolean; hostName: string; title: string; when: string | null }) {
  const router = useRouter();
  const [mode, setMode] = useState<"new" | "signin">(hasAccount ? "signin" : "new");
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<null | "check_email" | "sent">(null);
  const [pending, start] = useTransition();

  const handle = (r: CohostResult) => {
    if (!r.ok) {
      setError(r.error);
      if (r.code === "exists") setMode("signin");
      return;
    }
    if (r.next) router.push(r.next);
    else if (r.kind) setDone(r.kind);
  };

  if (done) {
    return (
      <div className="surface w-full max-w-md p-6 sm:p-8" data-testid="cohost-check-email">
        <h1 className="font-display text-2xl font-semibold text-pine">Check your email</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-ink/80">
          We sent a link to <strong className="text-pine">{email}</strong>. Tap it to {done === "check_email" ? "confirm your email" : "sign in"}, and {title} opens for you.
        </p>
      </div>
    );
  }

  return (
    <form
      className="surface w-full max-w-md p-6 sm:p-8"
      data-testid="cohost-form"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => handle(mode === "new" ? await cohostCreateAccount(token, first, last, password) : await cohostSignIn(token, password)));
      }}
    >
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-berry">You&rsquo;re asked to co-host</p>
      <h1 className="mt-2 font-display text-2xl font-semibold leading-tight text-pine">
        {hostName} asked you to help host {title}
      </h1>
      {when && <p className="mt-1 text-sm text-muted">{when}</p>}
      <p className="mt-3 text-[15px] leading-relaxed text-ink/80">
        {mode === "new" ? "Add your name and a password, and the party opens for you." : "Sign in with your password, and the party opens for you."}
      </p>

      <div className="mt-4 grid gap-3">
        <div>
          <span className="text-sm font-semibold text-pine">Your email</span>
          <p className="mt-1 flex min-h-11 items-center rounded-xl bg-parchment/60 px-3 text-[15px] break-all text-ink" data-testid="cohost-email-locked">
            {email}
          </p>
          <p className="mt-1 text-xs text-muted">This is the address {hostName} invited, so it can&apos;t be changed here.</p>
        </div>
        {mode === "new" && (
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-sm font-semibold text-pine">
              First name
              <input className="input h-11" value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="given-name" required data-testid="cohost-first" />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-pine">
              Last name
              <input className="input h-11" value={last} onChange={(e) => setLast(e.target.value)} autoComplete="family-name" data-testid="cohost-last" />
            </label>
          </div>
        )}
        <label className="grid gap-1 text-sm font-semibold text-pine" htmlFor="cohost-password">
          {mode === "new" ? "Choose a password" : "Your password"}
        </label>
        <PasswordInput id="cohost-password" value={password} onChange={setPassword} autoComplete={mode === "new" ? "new-password" : "current-password"} minLength={mode === "new" ? 8 : undefined} />
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-berry" data-testid="cohost-error">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-pine btn-lg mt-4 w-full" data-testid="cohost-submit">
        {pending ? "Opening the party…" : mode === "new" ? "Create my account and open the party" : "Sign in and open the party"}
      </button>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
        {mode === "new" ? (
          <button type="button" className="min-h-11 font-semibold text-berry hover:underline" onClick={() => { setMode("signin"); setError(null); }} data-testid="cohost-have-account">
            I already have an account
          </button>
        ) : (
          <>
            <button
              type="button"
              className="min-h-11 font-semibold text-berry hover:underline"
              disabled={pending}
              onClick={() => start(async () => handle(await cohostEmailLink(token)))}
              data-testid="cohost-magic"
            >
              Email me a sign-in link instead
            </button>
            {!hasAccount && (
              <button type="button" className="min-h-11 font-semibold text-pine hover:underline" onClick={() => { setMode("new"); setError(null); }}>
                I&apos;m new here
              </button>
            )}
          </>
        )}
      </div>
    </form>
  );
}
