"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { consentLabel, SMS_BRAND } from "@/lib/messaging/sms-copy";
import { setSmsConsent } from "./actions";

/**
 * Guest-given text consent (toll-free verification or A2P 10DLC). The box starts unchecked, nothing is
 * pre-filled from the host's address book, and RSVP never depends on it.
 */
export function SmsOptIn({
  token,
  initial,
}: {
  token: string;
  initial: { opted_in: boolean; phone_last4: string | null; opted_out: boolean };
}) {
  const id = useId();
  const [optedIn, setOptedIn] = useState(initial.opted_in);
  const [last4, setLast4] = useState(initial.phone_last4);
  const [checked, setChecked] = useState(false);
  const [phone, setPhone] = useState("");
  const [pending, start] = useTransition();

  function save(next: boolean) {
    start(async () => {
      const result = await setSmsConsent(token, next, phone);
      if (result.error || !result.data) {
        toast(result.error ?? "Couldn't save that.", "error");
        return;
      }
      setOptedIn(result.data.opted_in);
      setLast4(result.data.phone_last4);
      setChecked(false);
      setPhone("");
      toast(result.data.opted_in ? "Texts are on. We sent a confirmation." : "Texts are off.");
    });
  }

  if (optedIn) {
    return (
      <section className="rounded-2xl border border-line/60 bg-white/70 p-4" aria-label="Text reminders">
        <p className="flex items-center gap-2 text-sm font-semibold text-pine">
          <Icon name="phone" className="h-4 w-4 text-berry" />
          Text reminders are on{last4 ? ` for •••${last4}` : ""}
        </p>
        <p className="mt-1 text-xs text-muted">Reply STOP to any text, or turn them off here.</p>
        <button type="button" onClick={() => save(false)} disabled={pending} className="btn btn-sm btn-outline mt-3">
          {pending ? "Saving…" : "Turn off texts"}
        </button>
      </section>
    );
  }

  return (
    <form
      className="rounded-2xl border border-line/60 bg-white/70 p-4"
      aria-label="Text reminders"
      onSubmit={(event) => {
        event.preventDefault();
        if (!checked) {
          toast("Tick the box to agree to texts first.", "error");
          return;
        }
        save(true);
      }}
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-pine">
        <Icon name="phone" className="h-4 w-4 text-berry" />
        Want a text reminder? <span className="font-normal text-muted">(optional)</span>
      </p>
      {initial.opted_out && (
        <p className="mt-1 text-xs text-muted">You turned texts off earlier. Opt in again below if you&apos;d like them back.</p>
      )}
      <label className="field-label mt-3">
        Mobile number
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="(555) 123-4567"
          className="input"
          aria-describedby={`${id}-consent`}
        />
      </label>
      <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-muted">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => setChecked(event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-pine)]"
          name="sms_consent"
        />
        <span id={`${id}-consent`}>
          {consentLabel()} See{" "}
          <Link href="/sms-terms" className="font-semibold text-berry underline-offset-2 hover:underline" target="_blank">
            {SMS_BRAND} SMS Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="font-semibold text-berry underline-offset-2 hover:underline" target="_blank">
            Privacy Policy
          </Link>
          .
        </span>
      </label>
      <button type="submit" disabled={pending || !checked || phone.trim().length < 7} className="btn btn-sm btn-pine mt-3">
        {pending ? "Saving…" : "Text me reminders"}
      </button>
    </form>
  );
}
