"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { UsernameField, type UsernameState } from "@/components/auth/username-field";
import { Icon } from "@/components/icons";
import { authErrorMessage } from "@/lib/auth-messages";
import { suggestUsername } from "@/lib/username";
import {
  magicLinkAction,
  resendConfirmationAction,
  signInAction,
  signUpAction,
  type AuthResult,
} from "./actions";

type Mode = "signin" | "signup" | "magic";

const COPY: Record<Mode, { title: string; subtitle: string; cta: string; busy: string }> = {
  signin: { title: "Welcome back", subtitle: "Sign in to see your cards and replies.", cta: "Sign in", busy: "Signing in…" },
  signup: {
    title: "Create your host account",
    subtitle: "It's free, and your first card takes minutes.",
    cta: "Create account",
    busy: "Creating your account…",
  },
  magic: {
    title: "Sign in with a link",
    subtitle: "We'll email you a one-time sign-in link. No password needed.",
    cta: "Email me a link",
    busy: "Sending…",
  },
};

const NOTICES: Record<string, string> = {
  password_updated: "Your password was updated. Sign in with the new one.",
  signed_out: "You've been signed out.",
};

function safeNext(value: string | null): string {
  return value && /^\/(?![/\\])\S*$/.test(value) ? value : "/dashboard";
}

/** "Check your email" screen after sign-up, with a resend button. */
function CheckEmail({ email, onBack }: { email: string; onBack: () => void }) {
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="surface w-full max-w-md p-7 text-center sm:p-9">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-parchment text-berry">
        <Icon name="envelope" className="h-7 w-7" />
      </span>
      <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight">Check your email</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        We sent a confirmation link to <strong className="font-semibold break-all text-pine">{email}</strong>. Open it on
        any device to finish setting up your account.
      </p>
      <ul className="mt-5 space-y-2 rounded-2xl bg-cream-50 px-5 py-4 text-left text-xs leading-relaxed text-muted">
        <li>Can&apos;t find it? Check spam or promotions for an email from YuleRSVP.</li>
        <li>The link works once and expires after a while. You can send a fresh one.</li>
      </ul>
      {status && (
        <p role="status" className="mt-4 rounded-xl bg-pine/10 px-3.5 py-2.5 text-sm text-pine">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-berry/10 px-3.5 py-2.5 text-sm text-berry">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await resendConfirmationAction(email);
            if (r.ok) setStatus("Sent again. It can take a minute to arrive.");
            else setError(r.error);
          })
        }
        className="btn btn-outline mt-5 w-full"
      >
        {pending ? "Sending…" : "Send the link again"}
      </button>
      <button type="button" onClick={onBack} className="mt-3 text-sm font-semibold text-berry hover:underline">
        Back to sign in
      </button>
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode: Mode = searchParams.get("mode") === "signup" ? "signup" : "signin";
  const next = safeNext(searchParams.get("next"));
  const urlError = searchParams.get("error");
  const urlNotice = searchParams.get("notice");

  const [mode, setMode] = useState<Mode>(initialMode);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameState, setUsernameState] = useState<UsernameState>("idle");
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(urlError ? authErrorMessage(urlError) : null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(urlNotice ? (NOTICES[urlNotice] ?? null) : null);
  const [checkEmail, setCheckEmail] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setError(null);
    setErrorCode(null);
    setInfo(null);
  }

  function show(result: AuthResult) {
    if (!result.ok) {
      setError(result.error);
      setErrorCode(result.code ?? null);
    }
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setErrorCode(null);
    setInfo(null);
    start(async () => {
      if (mode === "magic") {
        const r = await magicLinkAction(identifier, next);
        if (r.ok) setInfo("If there's an account for that email or username, a sign-in link is on its way.");
        else show(r);
        return;
      }
      if (mode === "signup") {
        if (usernameState === "taken" || usernameState === "invalid") {
          setError("Please pick a different username.");
          return;
        }
        const r = await signUpAction({ firstName, lastName, username, email, password });
        if (!r.ok) return show(r);
        if (r.kind === "check_email") {
          setCheckEmail(email.trim());
          return;
        }
        router.replace(next);
        router.refresh();
        return;
      }
      const r = await signInAction(identifier, password);
      if (!r.ok) return show(r);
      router.replace(next);
      router.refresh();
    });
  }

  function resend() {
    start(async () => {
      const r = await resendConfirmationAction(identifier);
      if (r.ok) {
        setError(null);
        setErrorCode(null);
        setInfo("We sent a new confirmation link. Open it, then sign in here.");
      } else show(r);
    });
  }

  if (checkEmail) {
    return (
      <CheckEmail
        email={checkEmail}
        onBack={() => {
          setCheckEmail(null);
          setIdentifier(checkEmail);
          setPassword("");
          switchMode("signin");
        }}
      />
    );
  }

  // v6.11: a guest keeping their invitations in one place (never pushy, never required).
  const guest = next.startsWith("/invitations");
  const copy = guest
    ? mode === "signup"
      ? { ...COPY.signup, title: "Keep your invitations in one place", subtitle: "Use the email your invitations came to. Your invitation links keep working either way." }
      : mode === "signin"
        ? { ...COPY.signin, subtitle: "Sign in to see all your invitations." }
        : COPY[mode]
    : COPY[mode];

  return (
    <div className="surface w-full max-w-md p-7 sm:p-9">
      {mode !== "magic" && (
        <div role="tablist" aria-label="Account" className="mb-7 grid grid-cols-2 rounded-full bg-parchment/70 p-1 text-sm font-semibold">
          {(["signin", "signup"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={mode === tab}
              onClick={() => switchMode(tab)}
              className={`rounded-full py-2 transition ${mode === tab ? "bg-white text-pine shadow-sm" : "text-muted hover:text-pine"}`}
            >
              {tab === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>
      )}

      <h1 className="font-display text-3xl font-semibold tracking-tight">{copy.title}</h1>
      <p className="mt-1.5 text-sm text-muted">{copy.subtitle}</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate={mode === "signin"}>
        {mode === "signup" ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <label className="field-label">
                First name
                <input
                  type="text"
                  autoComplete="given-name"
                  value={firstName}
                  maxLength={40}
                  required
                  onChange={(event) => setFirstName(event.target.value)}
                  placeholder="Daniel"
                  className="input"
                />
              </label>
              <label className="field-label">
                Last name
                <input
                  type="text"
                  autoComplete="family-name"
                  value={lastName}
                  maxLength={40}
                  required
                  onChange={(event) => setLastName(event.target.value)}
                  onBlur={() => {
                    const full = `${firstName} ${lastName}`.trim();
                    if (!username && full) {
                      const s = suggestUsername(full);
                      if (s) setUsername(s);
                    }
                  }}
                  placeholder="Lamontagne"
                  className="input"
                />
              </label>
            </div>
            <p className="-mt-2 text-xs text-muted">Shown on your invitations, like &ldquo;Daniel Lamontagne invited you&rdquo;.</p>
            <UsernameField value={username} onChange={setUsername} onStateChange={setUsernameState} />
            <label className="field-label">
              Email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="input"
              />
            </label>
          </>
        ) : (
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
        )}

        {mode !== "magic" && (
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="password" className="field-label">
                Password
              </label>
              {mode === "signin" && (
                <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm font-semibold text-berry hover:underline">
                  Forgot password?
                </Link>
              )}
            </div>
            <PasswordInput
              id="password"
              value={password}
              onChange={setPassword}
              minLength={mode === "signup" ? 8 : undefined}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
            {mode === "signup" && <p className="mt-1 text-xs text-muted">At least 8 characters.</p>}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl bg-berry/10 px-3.5 py-2.5 text-sm text-berry">
            <p>{error}</p>
            {errorCode === "unconfirmed" && (
              <button type="button" onClick={resend} disabled={pending} className="mt-1.5 font-semibold underline">
                Resend the confirmation email
              </button>
            )}
            {errorCode === "exists" && (
              <span className="mt-1.5 flex gap-4 font-semibold">
                <button
                  type="button"
                  className="underline"
                  onClick={() => {
                    setIdentifier(email);
                    switchMode("signin");
                  }}
                >
                  Sign in
                </button>
                <Link href="/forgot-password" className="underline">
                  Reset password
                </Link>
              </span>
            )}
          </div>
        )}
        {info && (
          <p role="status" className="flex items-start gap-2 rounded-xl bg-pine/10 px-3.5 py-2.5 text-sm text-pine">
            <Icon name="mail" className="mt-0.5 h-4 w-4 shrink-0" />
            {info}
          </p>
        )}

        {mode === "signup" && (
          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-muted">
            <input type="checkbox" required name="terms" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-pine)]" />
            <span>
              I&apos;m 13 or older and agree to the{" "}
              <Link href="/terms" target="_blank" className="font-semibold text-berry hover:underline">Terms</Link> and{" "}
              <Link href="/privacy" target="_blank" className="font-semibold text-berry hover:underline">Privacy Policy</Link>.
            </span>
          </label>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary w-full py-3">
          {pending ? copy.busy : copy.cta}
        </button>
      </form>

      <div className="mt-6 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line/60" />
        or
        <span className="h-px flex-1 bg-line/60" />
      </div>
      <button type="button" onClick={() => switchMode(mode === "magic" ? "signin" : "magic")} className="btn btn-outline mt-4 w-full">
        <Icon name={mode === "magic" ? "lock" : "mail"} className="h-4 w-4" />
        {mode === "magic" ? "Use a password instead" : "Email me a sign-in link"}
      </button>
    </div>
  );
}
