"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { StatusBadge } from "@/components/status-badge";
import type { RsvpChoice, RsvpStatus } from "@/lib/types";
import { submitRsvp } from "./actions";

const CHOICES: { status: RsvpChoice; label: string; hint: string }[] = [
  { status: "accepted", label: "Accept", hint: "I'll be there" },
  { status: "declined", label: "Decline", hint: "I can't make it" },
  { status: "tentative", label: "Tentative", hint: "Hopefully, not sure yet" },
];

export function RsvpForm({
  token,
  initialStatus,
  initialNote,
}: {
  token: string;
  initialStatus: RsvpStatus;
  initialNote: string | null;
}) {
  const router = useRouter();
  const alreadyResponded = initialStatus !== "pending";
  const [status, setStatus] = useState<RsvpChoice | null>(
    initialStatus === "pending" ? null : initialStatus,
  );
  const [note, setNote] = useState(initialNote ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!status) {
      setError("Please choose Accept, Decline, or Tentative.");
      return;
    }

    const chosen = status;
    const wasUpdate = alreadyResponded;
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await submitRsvp(token, chosen, note);
      if (result.error) {
        setError(result.error);
        return;
      }
      setMessage(
        wasUpdate
          ? "Your response has been updated."
          : "Thank you! Your response has been saved. You can change it any time with this same link.",
      );
      // Re-fetch the page so "Your response" shows the saved status.
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-xl text-[#1a3a2a]">
          {alreadyResponded ? "Change your response" : "Will you join us?"}
        </h2>
        {alreadyResponded && <StatusBadge status={initialStatus} />}
      </div>

      <div
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
        role="radiogroup"
        aria-label="Your response"
      >
        {CHOICES.map((choice) => {
          const selected = status === choice.status;
          return (
            <button
              key={choice.status}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setStatus(choice.status)}
              className={`rounded-xl border px-3 py-3 text-left transition ${
                selected
                  ? "border-[#7a1f1f] bg-[#7a1f1f] text-[#f7f1e3]"
                  : "border-[#c5b89a] bg-white text-[#1a3a2a] hover:border-[#7a1f1f]/60"
              }`}
            >
              <span className="block font-medium">{choice.label}</span>
              <span
                className={`block text-xs ${
                  selected ? "text-[#f7f1e3]/80" : "text-[#4a5748]"
                }`}
              >
                {choice.hint}
              </span>
            </button>
          );
        })}
      </div>

      <label className="block text-sm font-medium text-[#1a3a2a]">
        Note{" "}
        <span className="font-normal text-[#4a5748]">
          (optional, 1,000 character max)
        </span>
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={1000}
          rows={3}
          className="mt-1 w-full rounded-lg border border-[#c5b89a] bg-white px-3 py-2 text-[#1a3a2a] outline-none focus:border-[#1a3a2a] focus:ring-2 focus:ring-[#1a3a2a]/20"
          placeholder="Any message for the host…"
        />
      </label>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-[#7a1f1f]/10 px-3 py-2 text-sm text-[#7a1f1f]"
        >
          {error}
        </p>
      )}
      {message && (
        <p
          role="status"
          className="rounded-lg bg-[#1a3a2a]/10 px-3 py-2 text-sm text-[#1a3a2a]"
        >
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-[#1a3a2a] px-5 py-2.5 font-medium text-[#f7f1e3] transition hover:bg-[#12261c] disabled:opacity-60"
      >
        {isPending
          ? "Saving…"
          : alreadyResponded
            ? "Update response"
            : "Send response"}
      </button>
    </form>
  );
}
