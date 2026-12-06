"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { setSmsConsent } from "./actions";

/**
 * v6.2: guests no longer opt in here. Texts start only when the host texts the
 * guest and the guest replies YES. If texts are on, the guest can turn them off
 * (same effect as replying STOP). Otherwise nothing is shown.
 */
export function SmsOptIn({
  token,
  initial,
}: {
  token: string;
  initial: { opted_in: boolean; phone_last4: string | null; opted_out: boolean };
}) {
  const [optedIn, setOptedIn] = useState(initial.opted_in);
  const [last4] = useState(initial.phone_last4);
  const [pending, start] = useTransition();

  if (!optedIn) return null;

  function turnOff() {
    start(async () => {
      const result = await setSmsConsent(token, false, "");
      if (result.error || !result.data) {
        toast(result.error ?? "Couldn't save that.", "error");
        return;
      }
      setOptedIn(false);
      toast("Texts are off.");
    });
  }

  return (
    <section className="rounded-2xl border border-line/60 bg-white/70 p-4" aria-label="Text messages">
      <p className="flex items-center gap-2 text-sm font-semibold text-pine">
        <Icon name="phone" className="h-4 w-4 text-berry" />
        Texts from your host are on{last4 ? ` for •••${last4}` : ""}
      </p>
      <p className="mt-1 text-xs text-muted">Reply STOP to any text, or turn them off here.</p>
      <button type="button" onClick={turnOff} disabled={pending} className="btn btn-sm btn-outline mt-3">
        {pending ? "Saving…" : "Turn off texts"}
      </button>
    </section>
  );
}
