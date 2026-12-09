"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/icons";
import { SMS_PRIVACY_URL, SMS_TERMS_URL, toUsE164 } from "@/lib/messaging/sms-copy";

/**
 * Demo-only copy of app/invite/[token]/sms-opt-in.tsx for /invite/demo (Twilio review).
 * Same layout, same unchecked checkbox and the same registered consent label
 * (copied unchanged), but "Join texts" only shows the confirmation on the page:
 * no server action, no database write, no text is sent.
 */
export function DemoSmsOptIn() {
  const [optedIn, setOptedIn] = useState(false);
  const [last4, setLast4] = useState<string | null>(null);
  const [optedOut, setOptedOut] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const ids = { box: useId(), phone: useId(), head: useId(), err: useId() };

  function join(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!agreed) {
      setError("Tick the box to join texts.");
      return;
    }
    const e164 = toUsE164(phone);
    if (!e164) {
      setError("Enter a US or Canadian mobile number, like (555) 123-4567.");
      return;
    }
    setOptedIn(true);
    setOptedOut(false);
    setLast4(e164.slice(-4));
    setAgreed(false);
    setPhone("");
  }

  function turnOff() {
    setOptedIn(false);
    setOptedOut(true);
  }

  if (optedIn) {
    return (
      <section aria-labelledby={ids.head} className="mt-6 rounded-2xl border-2 border-pine/30 bg-pine/5 p-4 sm:p-5" data-testid="sms-optin">
        <h2 id={ids.head} className="flex items-center gap-2 font-display text-lg text-pine">
          <Icon name="phone" className="h-5 w-5 text-berry" />
          Texts about parties are on
        </h2>
        <p className="mt-1 text-sm text-pine" role="status">
          You&apos;re signed up for YuleRSVP texts
          {last4 ? ` (•••${last4})` : ""}. Reply STOP to any text to cancel, or turn them off here.
        </p>
        <p className="mt-1 text-xs text-muted">Demo only: no text was sent and nothing was saved.</p>
        <button type="button" onClick={turnOff} className="btn btn-sm btn-outline mt-3">
          Turn off texts
        </button>
      </section>
    );
  }

  return (
    <section aria-labelledby={ids.head} className="mt-6 rounded-2xl border-2 border-berry/40 bg-white p-3 shadow-sm sm:p-5" data-testid="sms-optin">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={ids.head} className="flex items-center gap-2 font-display text-lg text-pine">
          <Icon name="phone" className="h-5 w-5 text-berry" />
          Get texts about parties
        </h2>
        <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold text-muted">Optional</span>
      </div>
      <p className="mt-1 text-sm text-muted">
        {optedOut ? "You turned texts off. You can join again below. " : ""}
        Your RSVP doesn&apos;t depend on this.
      </p>

      <form onSubmit={join} className="mt-3 grid gap-3" noValidate>
        <div className="flex items-start gap-2.5 rounded-xl bg-cream/60 p-2.5 sm:gap-3 sm:p-3">
          <input
            id={ids.box}
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-berry"
            aria-describedby={error ? ids.err : undefined}
          />
          <label htmlFor={ids.box} className="min-w-0 text-sm leading-relaxed text-pine [overflow-wrap:anywhere]">
            Join YuleRSVP texts to get party invitations and reminders. Msg &amp; data rates may apply. Reply STOP to cancel. Terms:{" "}
            <a href={SMS_TERMS_URL} target="_blank" rel="noopener" className="font-medium text-berry underline">{SMS_TERMS_URL}</a>{" "}
            Privacy:{" "}
            <a href={SMS_PRIVACY_URL} target="_blank" rel="noopener" className="font-medium text-berry underline">{SMS_PRIVACY_URL}</a>
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <label htmlFor={ids.phone} className="grid gap-1 text-sm font-medium text-pine">
            Mobile number (US or Canada)
            <input
              id={ids.phone}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(555) 123-4567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="input w-full"
              maxLength={25}
            />
          </label>
          <button type="submit" disabled={!agreed || !phone.trim()} className="btn btn-primary w-full sm:w-auto">
            Join texts
          </button>
        </div>
        {error && (
          <p id={ids.err} role="alert" className="text-sm text-berry">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
