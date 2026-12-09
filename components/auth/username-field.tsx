"use client";

import { useEffect, useRef, useState } from "react";
import { checkUsernameAction } from "@/app/login/actions";
import { Icon } from "@/components/icons";
import { normalizeUsername, usernameProblem } from "@/lib/username";

export type UsernameState = "idle" | "checking" | "available" | "taken" | "invalid";

/**
 * "@username" input with a live availability check (debounced, server-side).
 * `current` is the user's own username, which always counts as available.
 */
export function UsernameField({
  value,
  onChange,
  onStateChange,
  current,
  label = "Username",
  hint = "3-20 letters, numbers or underscores. Only for signing in; guests never see it.",
}: {
  value: string;
  onChange: (value: string) => void;
  onStateChange?: (state: UsernameState) => void;
  current?: string | null;
  label?: string;
  hint?: string;
}) {
  const [state, setState] = useState<UsernameState>(value && value === current ? "available" : "idle");
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef("");

  function update(next: UsernameState, text: string | null) {
    setState(next);
    setMessage(text);
    onStateChange?.(next);
  }

  function handle(raw: string) {
    const name = normalizeUsername(raw).replace(/[^a-z0-9_]/g, "");
    onChange(name);
    latest.current = name;
    if (timer.current) clearTimeout(timer.current);
    if (!name) return update("idle", null);
    if (current && name === current) return update("available", "This is your current username.");
    const problem = usernameProblem(name);
    if (problem) return update(name.length < 3 ? "idle" : "invalid", name.length < 3 ? null : problem);
    update("checking", null);
    timer.current = setTimeout(async () => {
      const result = await checkUsernameAction(name);
      if (latest.current !== name) return;
      update(result.available ? "available" : "taken", result.available ? "Available" : result.message);
    }, 350);
  }

  // v6.8 fix: a username filled in for the person (the suggestion made from their name on
  // the sign-up form) was never checked, so a taken one only failed after pressing
  // "Create account". Check any value that didn't come from typing here.
  useEffect(() => {
    if (value === latest.current) return;
    const t = setTimeout(() => handle(value), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const tone =
    state === "available" ? "text-pine" : state === "taken" || state === "invalid" ? "text-berry" : "text-muted";

  return (
    <label className="field-label">
      {label}
      <span className="relative mt-1.5 block">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-muted">@</span>
        <input
          type="text"
          inputMode="text"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="username"
          required
          maxLength={20}
          value={value}
          onChange={(event) => handle(event.target.value)}
          aria-invalid={state === "taken" || state === "invalid"}
          aria-describedby="username-status"
          placeholder="daniel_l"
          className="input mt-0 pr-10 pl-8"
        />
        <span className="absolute inset-y-0 right-0 flex items-center pr-3.5" aria-hidden="true">
          {state === "checking" && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-pine" />}
          {state === "available" && <Icon name="check" className="h-4 w-4 text-pine" strokeWidth={2.6} />}
          {(state === "taken" || state === "invalid") && <Icon name="x" className="h-4 w-4 text-berry" strokeWidth={2.6} />}
        </span>
      </span>
      <span id="username-status" role="status" className={`mt-1 block text-xs font-normal ${tone}`}>
        {message ?? (state === "checking" ? "Checking…" : hint)}
      </span>
    </label>
  );
}
