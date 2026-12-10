"use client";

import { useState } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { AuthLayout } from "@/components/auth-layout";
import type { ScreenProps } from "@/components/tour/screens/screen-props";

/**
 * Step 2: the real sign-in page. The frame is the real components/auth-layout.tsx;
 * the form copies the Sign in tab of app/login/login-form.tsx (Email or username,
 * Password, Sign in). The tour leaves out the "Email me a sign-in link" button.
 */
export function SignInScreen({ data, update, act }: ScreenProps) {
  const [identifier, setIdentifier] = useState(data.email);
  const [password, setPassword] = useState(data.password);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const id = identifier.trim();
    if (!id || !password) {
      setError("Enter your email or username and your password.");
      return;
    }
    setError(null);
    update({ email: id.includes("@") ? id : data.email, password });
    act({ on: "submit", target: "sign-in" });
  }

  return (
    <div className="text-pine">
      <AuthLayout>
        <div className="surface w-full max-w-md p-7 sm:p-9">
          <div
            role="tablist"
            aria-label="Account"
            className="mb-7 grid grid-cols-2 rounded-full bg-parchment/70 p-1 text-sm font-semibold"
          >
            <button
              type="button"
              role="tab"
              aria-selected="true"
              className="rounded-full bg-white py-2 text-pine shadow-sm transition"
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="false"
              className="rounded-full py-2 text-muted transition hover:text-pine"
            >
              Create account
            </button>
          </div>

          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Welcome back
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Sign in to see your cards and replies.
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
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
                data-tour="identifier"
              />
            </label>
            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="tour-password" className="field-label">
                  Password
                </label>
                <a
                  href="/forgot-password"
                  className="text-xs font-semibold text-berry hover:underline"
                >
                  Forgot password?
                </a>
              </div>
              <PasswordInput
                id="tour-password"
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
              />
            </div>
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-berry/10 px-3.5 py-2.5 text-sm text-berry"
              >
                <p>{error}</p>
              </div>
            )}
            <button
              type="submit"
              className="btn btn-primary w-full py-3"
              data-tour="sign-in-submit"
            >
              Sign in
            </button>
          </form>
        </div>
      </AuthLayout>
    </div>
  );
}
