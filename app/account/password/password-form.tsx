"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { Icon } from "@/components/icons";
import { updatePasswordAction } from "../actions";

export function PasswordForm({ fromReset }: { fromReset: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  if (done) {
    return (
      <div className="surface w-full max-w-md p-7 text-center sm:p-9">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-pine/10 text-pine">
          <Icon name="check" className="h-7 w-7" strokeWidth={2.6} />
        </span>
        <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight">Password updated</h1>
        <p className="mt-2 text-sm text-muted">You&apos;re signed in. Use your new password next time.</p>
        <Link href="/dashboard" className="btn btn-primary mt-6 w-full">
          Go to my dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="surface w-full max-w-md p-7 sm:p-9">
      <h1 className="font-display text-3xl font-semibold tracking-tight">
        {fromReset ? "Choose a new password" : "Change your password"}
      </h1>
      <p className="mt-1.5 text-sm text-muted">At least 8 characters. A short phrase is easy to remember.</p>
      <form
        className="mt-6 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          start(async () => {
            const r = await updatePasswordAction(password, confirm);
            if (r.ok) {
              setDone(true);
              router.refresh();
            } else setError(r.message);
          });
        }}
      >
        <div>
          <label htmlFor="new-password" className="field-label">
            New password
          </label>
          <PasswordInput id="new-password" value={password} onChange={setPassword} minLength={8} autoComplete="new-password" />
        </div>
        <div>
          <label htmlFor="confirm-password" className="field-label">
            Confirm new password
          </label>
          <PasswordInput id="confirm-password" value={confirm} onChange={setConfirm} minLength={8} autoComplete="new-password" />
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-berry/10 px-3.5 py-2.5 text-sm text-berry">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary w-full py-3">
          {pending ? "Saving…" : "Save new password"}
        </button>
        {!fromReset && (
          <Link href="/account" className="block text-center text-sm font-semibold text-muted hover:text-berry">
            Cancel
          </Link>
        )}
      </form>
    </div>
  );
}
