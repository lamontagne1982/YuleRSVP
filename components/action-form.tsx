"use client";

import { useActionState, type ReactNode } from "react";
import { toast } from "@/components/toaster";
import { idleAction, type ActionResult } from "@/lib/form-state";

type ServerAction = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

/**
 * A one-button form for a small host action. The result shows as a toast.
 * `confirm` asks first; `fields` become hidden inputs.
 */
export function ActionForm({
  action,
  fields,
  confirm,
  className = "btn btn-outline btn-sm",
  pendingLabel,
  disabled = false,
  title,
  children,
}: {
  action: ServerAction;
  fields: Record<string, string>;
  confirm?: string;
  className?: string;
  pendingLabel?: ReactNode;
  disabled?: boolean;
  title?: string;
  children: ReactNode;
}) {
  const [, run, pending] = useActionState(async (prev: ActionResult, formData: FormData) => {
    const result = await action(prev, formData);
    if (result.error) toast(result.error, "error");
    else if (result.message) toast(result.message, "success");
    return result;
  }, idleAction);

  return (
    <form action={run} className="contents">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button
        type="submit"
        disabled={disabled || pending}
        title={title}
        aria-busy={pending}
        className={className}
        onClick={(event) => {
          if (confirm && !window.confirm(confirm)) event.preventDefault();
        }}
      >
        {pending && pendingLabel ? pendingLabel : children}
      </button>
    </form>
  );
}

/** An accessible on/off switch that saves immediately. */
export function ActionSwitch({
  action,
  cardId,
  checked,
  label,
  hint,
}: {
  action: ServerAction;
  cardId: string;
  checked: boolean;
  label: string;
  hint?: string;
}) {
  const [, run, pending] = useActionState(async (prev: ActionResult, formData: FormData) => {
    const result = await action(prev, formData);
    if (result.error) toast(result.error, "error");
    else if (result.message) toast(result.message, "success");
    return result;
  }, idleAction);

  return (
    <form action={run} className="flex items-start justify-between gap-4">
      <input type="hidden" name="card_id" value={cardId} />
      <input type="hidden" name="value" value={checked ? "false" : "true"} />
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{hint}</span>}
      </span>
      <button
        type="submit"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={pending}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition focus-visible:ring-4 focus-visible:ring-gold/40 focus-visible:outline-none disabled:opacity-60 ${
          checked ? "bg-pine" : "bg-line/70"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? "translate-x-5" : ""}`}
        />
      </button>
    </form>
  );
}
