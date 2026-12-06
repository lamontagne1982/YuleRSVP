"use client";

import { useId, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { SMS_PRIVACY_URL, SMS_TERMS_URL } from "@/lib/messaging/sms-copy";
import { joinTexts, setSmsConsent } from "./actions";

/**
 * v6.3 text opt-in (the registered campaign): an UNCHECKED checkbox with the
 * exact registered wording, plus a mobile number. Optional: RSVPs never depend
 * on it. One-time and site-wide: once a number opts in, any YuleRSVP host who
 * has it can text invitation links and reminders until the guest replies STOP.
 */
export function SmsOptIn({
  token,
  initial,
}: {
  token: string;
  initial: { opted_in: boolean; phone_last4: string | null; opted_out: boolean };
}) {
  const [optedIn, setOptedIn] = useState(initial.opted_in);
  const [last4, setLast4] = useState(initial.phone_last4);
  const [optedOut, setOptedOut] = useState(initial.opted_out);
  const [agreed, setAgreed] = useState(false);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ids = { box: useId(), phone: useId(), head: useId(), err: useId() };

  function join(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!agreed) {
      setError("Tick the box to join texts.");
      return;
    }
    start(async () => {
      const result = await joinTexts(token, agreed, phone);
      if (result.error || !result.data) {
        setError(result.error ?? "Couldn't save that. Please try again.");
        return;
      }
      setOptedIn(true);
      setOptedOut(false);
      setLast4(result.data.phone_last4);
      setAgreed(false);
      setPhone("");
      setDone(
        result.data.already
          ? "You're already signed up for YuleRSVP texts on this number"
          : result.data.welcome_sent
            ? "You're in! A confirmation text is on its way"
            : "You're signed up. If you once replied STOP to YuleRSVP, text START to the same number to get texts again",
      );
    });
  }

  function turnOff() {
    start(async () => {
      const result = await setSmsConsent(token, false, "");
      if (result.error || !result.data) {
        toast(result.error ?? "Couldn't save that.", "error");
        return;
      }
      setOptedIn(false);
      setOptedOut(true);
      setDone(null);
      toast("Texts are off.");
    });
  }

  if (optedIn) {
    return (
      <section aria-labelledby={ids.head} className="mt-6 rounded-2xl border-2 border-pine/30 bg-pine/5 p-4 sm:p-5" data-testid="sms-optin">
        <h2 id={ids.head} className="flex items-center gap-2 font-display text-lg text-pine">
          <Icon name="phone" className="h-5 w-5 text-berry" />
          Texts about parties are on
        </h2>
        <p className="mt-1 text-sm text-pine" role="status">
          {done ?? "You're signed up for YuleRSVP texts"}
          {last4 ? ` (•••${last4})` : ""}. Reply STOP to any text to cancel, or turn them off here.
        </p>
        <button type="button" onClick={turnOff} disabled={pending} className="btn btn-sm btn-outline mt-3">
          {pending ? "Saving…" : "Turn off texts"}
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
          <button type="submit" disabled={pending || !agreed || !phone.trim()} className="btn btn-primary w-full sm:w-auto">
            {pending ? "Saving…" : "Join texts"}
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
