"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon, type IconName } from "@/components/icons";
import { StatusBadge } from "@/components/status-badge";
import { toast } from "@/components/toaster";
import type { RsvpChoice, RsvpStatus } from "@/lib/types";
import { submitRsvp } from "./actions";

const CHOICES: { status: RsvpChoice; label: string; hint: string; icon: IconName; on: string }[] = [
  { status: "accepted", label: "Accept", hint: "I'll be there", icon: "check", on: "border-pine bg-pine text-cream" },
  { status: "tentative", label: "Maybe", hint: "Hoping so, not sure yet", icon: "help", on: "border-gold bg-gold text-pine-950" },
  { status: "declined", label: "Decline", hint: "I can't make it", icon: "x", on: "border-berry bg-berry text-cream" },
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
      setError("Please choose Accept, Maybe, or Decline.");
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
        toast(result.error, "error");
        return;
      }
      const text = wasUpdate
        ? "Your reply has been updated."
        : "Thank you! Your reply was sent to your host. You can change it any time with this same link.";
      setMessage(text);
      toast(wasUpdate ? "Reply updated" : "Reply sent to your host");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold text-pine">
          {alreadyResponded ? "Change your reply" : "Will you join us?"}
        </h2>
        {alreadyResponded && <StatusBadge status={initialStatus} />}
      </div>

      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Your reply">
        {CHOICES.map((choice) => {
          const selected = status === choice.status;
          return (
            <button
              key={choice.status}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setStatus(choice.status)}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-3.5 text-center transition ${
                selected
                  ? `${choice.on} shadow-card`
                  : "border-line/70 bg-white text-pine hover:-translate-y-0.5 hover:border-pine/40"
              }`}
            >
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full ${
                  selected ? "bg-white/20" : "bg-parchment"
                }`}
              >
                <Icon name={choice.icon} className="h-4 w-4" strokeWidth={2.4} />
              </span>
              <span className="text-sm font-semibold">{choice.label}</span>
              <span className={`hidden text-[11px] leading-tight sm:block ${selected ? "opacity-80" : "text-muted"}`}>
                {choice.hint}
              </span>
            </button>
          );
        })}
      </div>

      <label className="field-label">
        Note for your host <span className="font-normal text-muted">(optional)</span>
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={1000}
          rows={3}
          className="input"
          placeholder="Bringing cookies! Can we bring a plus-one?"
        />
      </label>

      {error && (
        <p role="alert" className="rounded-xl bg-berry/10 px-4 py-2.5 text-sm text-berry">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="flex items-start gap-2 rounded-xl bg-pine/10 px-4 py-2.5 text-sm text-pine">
          <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.4} />
          {message}
        </p>
      )}

      <button type="submit" disabled={isPending} className="btn btn-primary btn-lg w-full">
        <Icon name="send" className="h-4 w-4" />
        {isPending ? "Sending…" : alreadyResponded ? "Update my reply" : "Send my reply"}
      </button>
    </form>
  );
}
