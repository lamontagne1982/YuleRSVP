"use client";

import { useEffect, useRef, useState } from "react";

/**
 * v6.21: search inside the guest list box. It hides rows that don't match the name, email or
 * phone, without reloading, so the chosen filter (?show=) stays as it is.
 */
export function GuestSearch({ listId }: { listId: string }) {
  const [q, setQ] = useState("");
  const [hidden, setHidden] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  // Filtering happens when the host types; the effect only reapplies the search after the list reloads.
  const apply = (value: string): number => {
    const list = document.getElementById(listId);
    if (!list) return 0;
    const needle = value.trim().toLowerCase();
    const digits = needle.replace(/\D/g, "");
    let n = 0;
    list.querySelectorAll<HTMLElement>("[data-guest-search]").forEach((row) => {
      const hay = (row.getAttribute("data-guest-search") ?? "").toLowerCase();
      const hayDigits = hay.replace(/\D/g, "");
      const match = !needle || hay.includes(needle) || (digits.length >= 3 && hayDigits.includes(digits));
      row.hidden = !match;
      if (!match) n++;
    });
    return n;
  };
  useEffect(() => {
    apply(ref.current?.value ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listId]);
  return (
    <div className="relative mt-3" data-testid="guest-search">
      <label htmlFor={listId + "-search"} className="sr-only">
        Search guests by name, email or phone
      </label>
      <input
        ref={ref}
        id={listId + "-search"}
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setHidden(apply(e.target.value));
        }}
        placeholder="Search guests by name, email or phone"
        autoComplete="off"
        className="input h-11 w-full"
        data-testid="guest-search-input"
      />
      {q && hidden > 0 && (
        <p className="mt-1 text-xs text-muted" aria-live="polite">
          {hidden} {hidden === 1 ? "guest doesn't" : "guests don't"} match &ldquo;{q}&rdquo;.
        </p>
      )}
    </div>
  );
}
