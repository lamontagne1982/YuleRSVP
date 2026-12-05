"use client";

import { useState } from "react";

/** Password field with a Show / Hide toggle. */
export function PasswordInput({
  value,
  onChange,
  autoComplete,
  minLength,
  name,
  id,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  name?: string;
  id?: string;
  placeholder?: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative mt-1.5 block">
      <input
        id={id}
        name={name}
        type={shown ? "text" : "password"}
        required
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="input mt-0 pr-16"
      />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        className="absolute inset-y-0 right-0 px-3.5 text-xs font-semibold text-muted hover:text-pine"
        aria-label={shown ? "Hide password" : "Show password"}
      >
        {shown ? "Hide" : "Show"}
      </button>
    </span>
  );
}
