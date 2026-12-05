"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup" | "magic";

const COPY: Record<Mode, { title: string; subtitle: string; cta: string }> = {
  signin: {
    title: "Welcome back",
    subtitle: "Sign in to see your cards and replies.",
    cta: "Sign in",
  },
  signup: {
    title: "Create your host account",
    subtitle: "It's free, and your first card takes minutes.",
    cta: "Create account",
  },
  magic: {
    title: "Sign in with a link",
    subtitle: "We'll email you a one-time sign-in link. No password needed.",
    cta: "Email me a link",
  },
};

function callbackUrl() {
  return `${window.location.origin}/auth/callback?next=/dashboard`;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode: Mode = searchParams.get("mode") === "signup" ? "signup" : "signin";

  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(searchParams.get("error"));
  const [info, setInfo] = useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setInfo(null);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setInfo(null);

    const supabase = createClient();
    const redirectTo = callbackUrl();

    try {
      if (mode === "magic") {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: redirectTo },
        });
        if (otpError) throw otpError;
        setInfo("Check your inbox for a sign-in link.");
        return;
      }

      if (mode === "signup") {
        const displayName = name.trim();
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirectTo,
            // Read by the profiles trigger (raw_user_meta_data ->> 'display_name').
            data: displayName ? { display_name: displayName } : undefined,
          },
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          router.replace("/dashboard");
          router.refresh();
          return;
        }
        setInfo("Almost there! Confirm your email, then come back to sign in.");
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) throw signInError;
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  const copy = COPY[mode];

  return (
    <div className="surface w-full max-w-md p-7 sm:p-9">
      {mode !== "magic" && (
        <div
          role="tablist"
          aria-label="Account"
          className="mb-7 grid grid-cols-2 rounded-full bg-parchment/70 p-1 text-sm font-semibold"
        >
          {(["signin", "signup"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={mode === tab}
              onClick={() => switchMode(tab)}
              className={`rounded-full py-2 transition ${
                mode === tab ? "bg-white text-pine shadow-sm" : "text-muted hover:text-pine"
              }`}
            >
              {tab === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>
      )}

      <h1 className="font-display text-3xl font-semibold tracking-tight">{copy.title}</h1>
      <p className="mt-1.5 text-sm text-muted">{copy.subtitle}</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        {mode === "signup" && (
          <label className="field-label">
            Your name <span className="font-normal text-muted">(shown on invitations)</span>
            <input
              type="text"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Daniel"
              className="input"
            />
          </label>
        )}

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

        {mode !== "magic" && (
          <label className="field-label">
            Password
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="input"
            />
          </label>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-berry/10 px-3.5 py-2.5 text-sm text-berry">
            {error}
          </p>
        )}
        {info && (
          <p role="status" className="flex items-start gap-2 rounded-xl bg-pine/10 px-3.5 py-2.5 text-sm text-pine">
            <Icon name="mail" className="mt-0.5 h-4 w-4 shrink-0" />
            {info}
          </p>
        )}

        <button type="submit" disabled={pending} className="btn btn-primary w-full py-3">
          {pending ? "Please wait…" : copy.cta}
        </button>
      </form>

      <div className="mt-6 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line/60" />
        or
        <span className="h-px flex-1 bg-line/60" />
      </div>
      <button
        type="button"
        onClick={() => switchMode(mode === "magic" ? "signin" : "magic")}
        className="btn btn-outline mt-4 w-full"
      >
        <Icon name={mode === "magic" ? "lock" : "mail"} className="h-4 w-4" />
        {mode === "magic" ? "Use a password instead" : "Email me a sign-in link"}
      </button>
    </div>
  );
}
