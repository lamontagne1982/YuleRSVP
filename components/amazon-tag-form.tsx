"use client";

import { useState, useTransition } from "react";
import { saveAmazonTagAction } from "@/app/account/actions";
import { toast } from "@/components/toaster";

/** v6.8: Account > Amazon gift links. */
export function AmazonTagForm({ initial }: { initial: string | null }) {
  const [value, setValue] = useState(initial ?? "");
  const [saved, setSaved] = useState(initial ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = value.trim() !== saved;
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        start(async () => {
          const r = await saveAmazonTagAction(value);
          if (!r.ok) {
            setError(r.message);
            return;
          }
          setSaved(r.tag ?? "");
          setValue(r.tag ?? "");
          toast(r.message);
        });
      }}
    >
      <label className="field-label">
        Your Amazon tracking ID <span className="font-normal text-muted">(optional)</span>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={300}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="yourname-20"
          className="input"
          aria-describedby="amazon-tag-help"
        />
        <span id="amazon-tag-help" className="mt-1 block text-xs font-normal text-muted">
          It looks like <strong className="font-semibold">yourname-20</strong>. Leave it empty if you don&apos;t have one; gift links still work.
        </span>
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-berry/10 px-3.5 py-2.5 text-sm text-berry">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending || !dirty}>
          {pending ? "Saving…" : saved && !value.trim() ? "Remove" : "Save"}
        </button>
        {saved && !dirty && <span className="text-xs text-pine">In use on your gift links: {saved}</span>}
      </div>
    </form>
  );
}
