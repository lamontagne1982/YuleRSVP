"use client";

import type { ReactNode } from "react";

/** A submit button that asks "are you sure?" first. Use inside a <form action={serverAction}>. */
export function ConfirmButton({
  message,
  children,
  className = "",
  disabled = false,
}: {
  message: string;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className={className}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
