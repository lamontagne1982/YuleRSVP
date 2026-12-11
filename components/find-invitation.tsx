"use client";

import { useId, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { spacedCode, telHref, type FindResult, type FoundInvitation } from "@/lib/find-invitation";
import { detectContact } from "@/lib/share-link";

/**
 * v6.20 "Find my invitation": a guest types the email address or phone number their
 * invitation went to and gets their own invitation (and the phone line) without the link.
 * The home page posts to /api/find-invitation; the guided tour passes its own lookup.
 */
export function FindInvitation({
  lookup,
  initialValue = "",
  initialResult = null,
  onOpen,
  onResult,
}: {
  /** The tour's pretend lookup. The site uses /api/find-invitation. */
  lookup?: (value: string) => Promise<FindResult>;
  initialValue?: string;
  /** The tour shows a result that's already there. */
  initialResult?: FindResult | null;
  /** The tour handles Open instead of leaving the page. */
  onOpen?: (item: FoundInvitation) => void;
  onResult?: (result: FindResult) => void;
}) {
  const ids = { value: useId(), err: useId(), hint: useId() };
  const [value, setValue] = useState(initialValue);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FindResult | null>(initialResult);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);

  async function run(v: string): Promise<FindResult> {
    if (lookup) return lookup(v);
    const res = await fetch("/api/find-invitation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: v }),
    });
    return (await res.json().catch(() => ({ status: "error" }))) as FindResult;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const c = detectContact(value);
    if (c.kind === "invalid") {
      setError(value.trim() ? "That doesn't look like an email address or a phone number. Check it and try again." : "Type the email address or phone number your invitation was sent to.");
      input.current?.focus();
      return;
    }
    if (c.kind === "phone") setValue(c.display);
    setPending(true);
    setError(null);
    let r: FindResult;
    try {
      r = await run(value.trim());
    } catch {
      r = { status: "error" };
    }
    setPending(false);
    setResult(r);
    onResult?.(r);
    window.setTimeout(() => results.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
  }

  return (
    <div className="mx-auto w-full max-w-3xl" data-testid="find-invitation">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-start" data-tour="find-form">
        <div className="min-w-0 flex-1">
          <label htmlFor={ids.value} className="field-label">Your email address or phone number</label>
          <input
            ref={input}
            id={ids.value}
            name="contact"
            value={value}
            onChange={(e) => { setValue(e.target.value); if (error) setError(null); }}
            type="text"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={320}
            placeholder="you@example.com or (555) 123-4567"
            className="input mt-1.5 h-14 text-lg"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? ids.err : ids.hint}
            data-tour="find-input"
            data-testid="find-input"
          />
          {error ? (
            <p id={ids.err} role="alert" className="mt-2 text-sm font-medium text-berry">{error}</p>
          ) : (
            <p id={ids.hint} className="mt-2 text-xs text-muted">Use the one your invitation was sent to. We only show invitations sent to exactly that.</p>
          )}
        </div>
        <button type="submit" disabled={pending} className="btn btn-lg btn-pine h-14 shrink-0 text-lg sm:mt-[1.6rem]" data-tour="find-submit" data-testid="find-submit">
          <Icon name="envelope" className="h-5 w-5" />
          {pending ? "Looking…" : "Find my invitation"}
        </button>
      </form>

      <div ref={results} aria-live="polite" className="scroll-mt-24">
        {result && <Results result={result} onOpen={onOpen} />}
      </div>
    </div>
  );
}

/** The home page card around the box (also shown in the guided tour). */
export function FindInvitationPanel(props: Parameters<typeof FindInvitation>[0]) {
  return (
    <div className="mx-auto max-w-4xl rounded-[2rem] bg-white px-5 py-8 shadow-[0_30px_60px_-40px_rgb(0_0_0/0.35)] ring-1 ring-gold/30 sm:px-10 sm:py-10" data-tour="find-panel">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-semibold tracking-[0.24em] text-berry uppercase">Invited to a party?</p>
        <h2 id="find-title" className="mt-2 font-display text-3xl font-semibold text-pine sm:text-4xl">Find your invitation</h2>
        <p className="mt-3 max-w-2xl text-pine/75">
          Lost the link, or it won&apos;t open? Type the email address or phone number your invitation was sent to.
          We&apos;ll show your invitation right here, along with the number to call if you&apos;d like to join by phone.
        </p>
      </div>
      <div className="mt-6">
        <FindInvitation {...props} />
      </div>
    </div>
  );
}

function Results({ result, onOpen }: { result: FindResult; onOpen?: (item: FoundInvitation) => void }) {
  if (result.status === "match") {
    const one = result.items.length === 1;
    return (
      <div className="mt-6" data-testid="find-results" data-tour="find-result">
        <p className="text-sm font-semibold text-pine">
          {one ? "We found your invitation." : "We found " + result.items.length + " invitations for you."}
        </p>
        <ul className={"mt-3 grid gap-4 " + (one ? "" : "lg:grid-cols-2")}>
          {result.items.map((item) => (
            <li key={item.inviteUrl}>
              <FoundCard item={item} big={one} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const msg: Record<string, { title: string; body: string }> = {
    no_match: {
      title: "We couldn't find an invitation for that",
      body: "Check it for a typo, or try the other one (your email address or your phone number). If it still doesn't turn up, ask your host which email or phone number they used. They can see it on their guest list.",
    },
    invalid: { title: "That doesn't look quite right", body: "Type the email address or phone number your invitation was sent to." },
    limited: { title: "Let's take a short break", body: "That's a lot of tries in a few minutes. Please wait about 15 minutes and try again, or ask your host to send your link again." },
    unavailable: { title: "This isn't ready yet", body: "Finding invitations here needs the site's latest update. For now, use the link your host sent you." },
    error: { title: "Something went wrong", body: "Please try again in a moment. Your host can also send your link again." },
  };
  const m = msg[result.status] ?? msg.error;
  return (
    <div className="mt-6 rounded-2xl bg-parchment/70 px-5 py-4 ring-1 ring-gold/30" role="status" data-testid={"find-" + result.status}>
      <p className="font-semibold text-pine">{m.title}</p>
      <p className="mt-1 text-sm text-muted">{m.body}</p>
    </div>
  );
}

/** One invitation the guest found (also used on the dashboard's "Parties you're invited to"). */
export function FoundCard({ item, big = false, onOpen }: { item: FoundInvitation; big?: boolean; onOpen?: (item: FoundInvitation) => void }) {
  const open = (e: React.MouseEvent) => {
    if (onOpen) {
      e.preventDefault();
      onOpen(item);
    }
  };
  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-[0_18px_40px_-28px_rgb(0_0_0/0.45)] ring-1 ring-line/60" data-testid="found-invitation">
      <div className={big ? "p-5 sm:p-7" : "p-5"}>
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            {item.guestName && <p className="text-[11px] font-semibold tracking-[0.2em] text-berry uppercase">Invitation for {item.guestName}</p>}
            <h3 className={"mt-1 font-display font-semibold leading-tight text-pine break-words " + (big ? "text-3xl" : "text-2xl")}>{item.title}</h3>
            {item.host && <p className="mt-1 text-pine/80" data-testid="found-host">from {item.host}</p>}
          </div>
          <span className="invite-chip shrink-0 bg-parchment text-pine" data-testid="found-status">{item.statusLabel}</span>
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-pine">
          <Icon name="calendar" className="h-4 w-4 text-berry" />
          <span className="font-semibold">{item.date}</span>
          {item.time && <span>at {item.time}</span>}
          {item.zone && <span className="text-muted">({item.zone})</span>}
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          {item.inPerson && <span className="inline-flex items-center gap-1"><Icon name="pin" className="h-4 w-4" />In person</span>}
          {item.online && <span className="inline-flex items-center gap-1"><Icon name="video" className="h-4 w-4" />By video</span>}
          {item.phone && <span className="inline-flex items-center gap-1"><Icon name="phone" className="h-4 w-4" />By phone</span>}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {item.joinUrl && (
            <a href={item.joinUrl} onClick={open} className="btn btn-lg btn-gold" data-testid="found-join">
              <Icon name="video" className="h-5 w-5" />
              Join the video party
            </a>
          )}
          <a href={item.inviteUrl} onClick={open} className={"btn btn-lg " + (item.joinUrl ? "btn-outline" : "btn-pine")} data-tour="find-open" data-testid="found-open">
            Open my invitation
            <Icon name="arrowRight" className="h-4 w-4" />
          </a>
        </div>
      </div>
      {item.phone && (
        <div className="border-t border-gold/30 bg-pine px-5 py-4 text-cream sm:px-7" data-tour="find-phone" data-testid="found-phone">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-gold-300 uppercase">Join by phone, no internet needed</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
            <a href={telHref(item.phone.number)} className="inline-flex items-center gap-2 font-display text-2xl font-semibold text-cream hover:text-gold-300" data-testid="found-phone-number">
              <Icon name="phone" className="h-5 w-5 text-gold-300" />
              {item.phone.display}
            </a>
            <p className="text-sm text-cream/85">
              Party code <span className="font-mono text-xl font-semibold tracking-wider text-cream" data-testid="found-phone-code">{spacedCode(item.phone.code)}</span>, then press #
            </p>
          </div>
        </div>
      )}
    </article>
  );
}
