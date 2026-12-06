"use client";

import { useEffect, useRef, useTransition, type ReactNode } from "react";
import { useState } from "react";
import { sendInvitationEmail, sendInvitationEmailsToUnsent } from "@/app/cards/[id]/actions";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/local-time";
import { toast } from "@/components/toaster";
import type { ActionResult } from "@/lib/form-state";

function Spinner({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} motion-safe:animate-spin`} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function report(result: ActionResult) {
  if (result.error) toast(result.error, "error");
  else if (result.message) toast(result.message, "success");
}

/**
 * Runs a send with a fresh idempotency key per click. While a send is in flight
 * the same key is reused, so a double-click can never email twice.
 */
function useSend(run: (key: string) => Promise<ActionResult>) {
  const [pending, startTransition] = useTransition();
  const inFlight = useRef<string | null>(null);
  const send = () => {
    if (inFlight.current) return;
    const key = crypto.randomUUID();
    inFlight.current = key;
    startTransition(async () => {
      try {
        report(await run(key));
      } catch {
        toast("Something went wrong. Please try again.", "error");
      } finally {
        inFlight.current = null;
      }
    });
  };
  return { pending, send };
}

/** A hover/focus tooltip that also works for disabled buttons. */
function WithTooltip({ tip, id, children }: { tip: string | null; id: string; children: ReactNode }) {
  if (!tip) return <>{children}</>;
  return (
    <span className="group/tip relative inline-flex max-sm:w-full" tabIndex={0} aria-describedby={id}>
      {children}
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none absolute right-0 bottom-full z-30 mb-2 w-max max-w-56 translate-y-1 rounded-xl bg-pine-950 px-3 py-2 text-left text-xs leading-snug font-medium text-cream opacity-0 shadow-lift transition group-hover/tip:translate-y-0 group-hover/tip:opacity-100 group-focus-visible/tip:translate-y-0 group-focus-visible/tip:opacity-100"
      >
        {tip}
      </span>
    </span>
  );
}

/** Modal confirm built on <dialog> (focus trap, Escape and backdrop for free). */
function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-labelledby="confirm-title"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-3xl border border-line/60 bg-cream-50 p-0 text-pine shadow-lift backdrop:bg-pine-950/55 backdrop:backdrop-blur-sm open:motion-safe:animate-[dialog-in_180ms_ease-out]"
    >
      <div className="p-6 sm:p-7">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-berry/10 text-berry">
          <Icon name="envelope" className="h-6 w-6" />
        </span>
        <h2 id="confirm-title" className="mt-4 font-display text-2xl font-semibold">
          {title}
        </h2>
        <div className="mt-2 text-sm leading-relaxed text-muted">{children}</div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-outline" onClick={onClose} autoFocus>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onClose();
              onConfirm();
            }}
          >
            <Icon name="send" className="h-4 w-4" />
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

/** "Emailed Dec 5, 1:10 AM" (and how many times), in the host's own time zone. */
export function EmailedStamp({ at, count }: { at: string | null; count: number }) {
  if (!at) return null;
  return (
    <span className="flex items-center gap-1 overflow-hidden text-[11px] font-medium whitespace-nowrap text-pine/80">
      <Icon name="check" className="h-3 w-3 shrink-0 text-pine" />
      <LocalTime iso={at} prefix="Emailed " />
      {count > 1 && <span className="text-muted">· {count}×</span>}
    </span>
  );
}

/** Per-guest "Send invite" / "Resend" button. */
export function InviteEmailButton({
  cardId,
  invitationId,
  name,
  email,
  emailed,
  configured,
  optedOut = false,
}: {
  cardId: string;
  invitationId: string;
  name: string;
  email: string | null;
  emailed: boolean;
  configured: boolean;
  /** The guest unsubscribed from email: never send (also enforced server-side). */
  optedOut?: boolean;
}) {
  const { pending, send } = useSend((key) => sendInvitationEmail(cardId, invitationId, key));
  const [confirming, setConfirming] = useState(false);
  const tip = optedOut
    ? `${name} unsubscribed from YuleRSVP emails. Share their link another way.`
    : !configured
    ? "Email sending isn't set up yet. Add RESEND_API_KEY to your environment."
    : !email
      ? `Add an email address for ${name} on the Contacts page to send this invite.`
      : null;
  const disabled = Boolean(tip) || pending;

  return (
    <>
      <WithTooltip tip={tip} id={`tip-${invitationId}`}>
        <button
          type="button"
          disabled={disabled}
          aria-busy={pending}
          title={tip ? undefined : emailed ? `Email ${name} again at ${email}` : `Email ${name} at ${email}`}
          onClick={() => (emailed ? setConfirming(true) : send())}
          className={`btn btn-sm min-w-[6.75rem] shrink-0 max-sm:w-full max-sm:py-2 ${emailed ? "btn-outline" : "btn-primary"} ${tip ? "pointer-events-none" : ""}`}
        >
          {pending ? <Spinner /> : <Icon name={emailed ? "mail" : "send"} className="h-3.5 w-3.5" />}
          {pending ? "Sending…" : emailed ? "Resend" : "Send invite"}
        </button>
      </WithTooltip>
      <ConfirmDialog
        open={confirming}
        title={`Email ${name} again?`}
        confirmLabel="Resend invite"
        onConfirm={send}
        onClose={() => setConfirming(false)}
      >
        They&apos;ll get a fresh copy of the invitation at <strong className="font-semibold text-pine">{email}</strong>. Their
        link and any reply stay the same.
      </ConfirmDialog>
    </>
  );
}

/** "Email everyone not yet sent", with a confirm dialog listing who gets it. */
export function BulkInviteEmailButton({
  cardId,
  recipients,
  configured,
  from,
  replyTo,
  hostNameMissing = false,
}: {
  cardId: string;
  recipients: { name: string; email: string }[];
  configured: boolean;
  from: string;
  replyTo: string | null;
  /** The host has no display name: the dialog says so. */
  hostNameMissing?: boolean;
}) {
  const { pending, send } = useSend((key) => sendInvitationEmailsToUnsent(cardId, key));
  const [confirming, setConfirming] = useState(false);
  const count = recipients.length;
  const tip = !configured
    ? "Email sending isn't set up yet. Add RESEND_API_KEY to your environment."
    : count === 0
      ? "Everyone with an email address already has their invitation."
      : null;

  return (
    <>
      <WithTooltip tip={tip} id={`tip-bulk-${cardId}`}>
        <button
          type="button"
          disabled={Boolean(tip) || pending}
          aria-busy={pending}
          onClick={() => setConfirming(true)}
          className={`btn btn-lg btn-primary ${tip ? "pointer-events-none" : ""}`}
        >
          {pending ? <Spinner className="h-4 w-4" /> : <Icon name="send" className="h-4 w-4" />}
          {pending ? "Sending…" : count > 0 ? `Send invites to all (${count})` : "All invites sent"}
        </button>
      </WithTooltip>
      <ConfirmDialog
        open={confirming}
        title={`Email ${count} ${count === 1 ? "invitation" : "invitations"}?`}
        confirmLabel={`Send ${count === 1 ? "invite" : `${count} invites`}`}
        onConfirm={send}
        onClose={() => setConfirming(false)}
      >
        <p>Each guest gets their own private link.</p>
        <ul className="mt-3 max-h-48 divide-y divide-line/50 overflow-y-auto rounded-2xl border border-line/60 bg-white">
          {recipients.map((r) => (
            <li key={r.email + r.name} className="flex items-baseline justify-between gap-3 px-3.5 py-2">
              <span className="truncate font-semibold text-pine">{r.name}</span>
              <span className="truncate text-xs">{r.email}</span>
            </li>
          ))}
        </ul>
        {hostNameMissing && (
          <p className="mt-3 rounded-xl bg-parchment px-3 py-2 text-xs text-pine">
            Your profile has no display name, so guests will see &ldquo;Someone who loves you&rdquo;. You can set it in Account first.
          </p>
        )}
        <p className="mt-3 text-xs">
          From <span className="font-medium text-pine">{from}</span>
          {replyTo && (
            <>
              {" "}
              · replies go to <span className="font-medium text-pine">{replyTo}</span>
            </>
          )}
        </p>
      </ConfirmDialog>
    </>
  );
}
