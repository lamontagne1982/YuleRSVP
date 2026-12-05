"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup" | "magic";

function callbackUrl() {
  return `${window.location.origin}/auth/callback?next=/dashboard`;
}

export function LoginForm() {
  const searchParams = useSearchParams();
  const initialError = searchParams.get("error");

  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [info, setInfo] = useState<string | null>(null);

  const title = useMemo(() => {
    if (mode === "signup") return "Create your host account";
    if (mode === "magic") return "Email me a sign-in link";
    return "Welcome back";
  }, [mode]);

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
        setInfo("Check your email for a sign-in link.");
        return;
      }

      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          window.location.assign("/dashboard");
          return;
        }
        setInfo("Check your email to confirm your account, then come back to sign in.");
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) throw signInError;
      window.location.assign("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-[#c9a227]/40 bg-[#f7f1e3] p-8 shadow-xl">
      <p className="text-center text-sm uppercase tracking-[0.2em] text-[#7a1f1f]">
        YuleRSVP
      </p>
      <h1 className="mt-2 text-center font-serif text-3xl text-[#1a3a2a]">
        {title}
      </h1>
      <p className="mt-2 text-center text-sm text-[#4a5748]">
        Send Christmas party invitations and gather replies.
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="block text-sm font-medium text-[#1a3a2a]">
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 w-full rounded-lg border border-[#c5b89a] bg-white px-3 py-2 text-[#1a3a2a] outline-none focus:border-[#1a3a2a] focus:ring-2 focus:ring-[#1a3a2a]/20"
          />
        </label>

        {mode !== "magic" && (
          <label className="block text-sm font-medium text-[#1a3a2a]">
            Password
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[#c5b89a] bg-white px-3 py-2 text-[#1a3a2a] outline-none focus:border-[#1a3a2a] focus:ring-2 focus:ring-[#1a3a2a]/20"
            />
          </label>
        )}

        {error && (
          <p className="rounded-lg bg-[#7a1f1f]/10 px-3 py-2 text-sm text-[#7a1f1f]">
            {error}
          </p>
        )}
        {info && (
          <p className="rounded-lg bg-[#1a3a2a]/10 px-3 py-2 text-sm text-[#1a3a2a]">
            {info}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-[#7a1f1f] px-4 py-2.5 font-medium text-[#f7f1e3] transition hover:bg-[#5c1616] disabled:opacity-60"
        >
          {pending
            ? "Please wait…"
            : mode === "signup"
              ? "Create account"
              : mode === "magic"
                ? "Send magic link"
                : "Sign in"}
        </button>
      </form>

      <div className="mt-6 space-y-2 text-center text-sm text-[#4a5748]">
        {mode !== "signin" && (
          <button
            type="button"
            className="block w-full underline decoration-[#c9a227] underline-offset-4 hover:text-[#1a3a2a]"
            onClick={() => {
              setMode("signin");
              setError(null);
              setInfo(null);
            }}
          >
            I already have an account
          </button>
        )}
        {mode !== "signup" && (
          <button
            type="button"
            className="block w-full underline decoration-[#c9a227] underline-offset-4 hover:text-[#1a3a2a]"
            onClick={() => {
              setMode("signup");
              setError(null);
              setInfo(null);
            }}
          >
            Create a new account
          </button>
        )}
        {mode !== "magic" && (
          <button
            type="button"
            className="block w-full underline decoration-[#c9a227] underline-offset-4 hover:text-[#1a3a2a]"
            onClick={() => {
              setMode("magic");
              setError(null);
              setInfo(null);
            }}
          >
            Sign in with a magic link instead
          </button>
        )}
      </div>
    </div>
  );
}
