"use client";

import { useId, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { detectContact } from "@/lib/share-link";
import { askToBeAdded, confirmSharedLink, openChosen } from "./actions";

type Step = "enter" | "choose" | "no_match" | "ask" | "sent";

const INVALID = "That doesn\u2019t look like a phone number or email.";
const LIMITED = "Too many tries for now. Please wait a few minutes and try again.";
const OFF = "This invite link was turned off. Ask the host for the latest link.";
const ERROR = "Something went wrong. Please try again.";

export function ConfirmForm({ code, host, hostFirst }: { code: string; host: string; hostFirst: string }) {
  const [step, setStep] = useState<Step>("enter");
  const [value, setValue] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [choices, setChoices] = useState<{ name: string; token: string }[]>([]);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const ids = { value: useId(), err: useId(), name: useId() };

  function tidy() {
    const d = detectContact(value);
    if (d.kind === "phone") setValue(d.display);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const d = detectContact(value);
    if (d.kind === "invalid") {
      setError(INVALID);
      input.current?.focus();
      return;
    }
    if (d.kind === "phone") setValue(d.display);
    start(async () => {
      const r = await confirmSharedLink(code, value);
      // A single match navigates away (server redirect).
      if (!r) return;
      if (r.status === "choose") {
        setChoices(r.choices);
        setStep("choose");
      } else if (r.status === "no_match") setStep("no_match");
      else setError(r.status === "invalid" ? INVALID : r.status === "limited" ? LIMITED : r.status === "off" ? OFF : ERROR);
    });
  }

  function ask(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Please add your name.");
      return;
    }
    start(async () => {
      const r = await askToBeAdded(code, name, value);
      if (r.status === "sent") setStep("sent");
      else setError(r.status === "invalid_name" ? "Please add your name (not an email address)." : r.status === "invalid" ? INVALID : r.status === "limited" ? LIMITED : r.status === "off" ? OFF : ERROR);
    });
  }

  function reset() {
    setStep("enter");
    setError(null);
    setValue("");
    setTimeout(() => input.current?.focus(), 0);
  }

  if (step === "choose") {
    return (
      <section className="mt-6" aria-live="polite">
        <h1 className="font-display text-[1.75rem] leading-tight font-semibold">Which invitation is yours?</h1>
        <div className="mt-6 grid gap-3">
          {choices.map((c) => (
            <button key={c.token} type="button" disabled={pending} onClick={() => start(() => openChosen(c.token))} className="btn btn-lg w-full justify-between border border-line bg-white text-pine hover:border-pine">
              {c.name}
              <Icon name="arrowRight" className="h-4 w-4" />
            </button>
          ))}
        </div>
      </section>
    );
  }

  if (step === "no_match" || step === "ask") {
    return (
      <section className="mt-6" aria-live="polite" data-testid="share-no-match">
        <h1 className="font-display text-[1.75rem] leading-tight font-semibold">
          We don&rsquo;t have that number or email on {host}&rsquo;s guest list.
        </h1>
        <p className="mt-3 text-sm text-muted">You entered {value}.</p>
        {step === "no_match" ? (
          <div className="mt-7 grid gap-3">
            <button type="button" onClick={reset} className="btn btn-lg btn-pine w-full">
              Try a different number or email
            </button>
            <button type="button" onClick={() => { setError(null); setStep("ask"); }} className="btn btn-lg btn-outline w-full">
              Ask {hostFirst} to add me
            </button>
          </div>
        ) : (
          <form onSubmit={ask} className="mt-7 grid gap-3" noValidate>
            <label htmlFor={ids.name} className="grid gap-1.5 text-sm font-semibold">
              Your name
              <input
                id={ids.name}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                maxLength={80}
                autoFocus
                className="input h-14 text-lg"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? ids.err : undefined}
              />
            </label>
            {error && <p id={ids.err} role="alert" className="text-sm font-medium text-berry">{error}</p>}
            <button type="submit" disabled={pending} className="btn btn-lg btn-pine w-full">
              {pending ? "Sending…" : `Ask ${hostFirst} to add me`}
            </button>
            <button type="button" onClick={reset} className="text-sm font-semibold text-berry hover:underline">
              Try a different number or email
            </button>
          </form>
        )}
      </section>
    );
  }

  if (step === "sent") {
    return (
      <section className="mt-6" aria-live="polite" data-testid="share-sent">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-pine text-gold-300">
          <Icon name="check" className="h-6 w-6" strokeWidth={2.6} />
        </span>
        <h1 className="mt-4 font-display text-[1.75rem] leading-tight font-semibold">Request sent</h1>
        <p className="mt-3 text-muted">
          {hostFirst === "the host" ? "The host" : hostFirst} will see your request. Once you&rsquo;re added, open this link again to see your invitation.
        </p>
      </section>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6" noValidate data-testid="share-confirm">
      <h1 className="font-display text-[1.75rem] leading-tight font-semibold">
        Confirm your number or email to view {host}&rsquo;s invitation.
      </h1>
      <label htmlFor={ids.value} className="sr-only">Phone number or email</label>
      <input
        ref={input}
        id={ids.value}
        value={value}
        onChange={(e) => { setValue(e.target.value); if (error) setError(null); }}
        onBlur={tidy}
        type="text"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={320}
        placeholder="Phone or email"
        className="input mt-7 h-14 text-lg"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? ids.err : undefined}
      />
      {error && <p id={ids.err} role="alert" className="mt-2 text-sm font-medium text-berry">{error}</p>}
      <button type="submit" disabled={pending} className="btn btn-lg btn-pine mt-5 h-14 w-full text-lg">
        {pending ? "Checking…" : "Continue"}
      </button>
    </form>
  );
}
