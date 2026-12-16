"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { CARRIER_NAMES, type Carrier } from "@/lib/tracking";

export type TrackingView = { url: string; carrier: Carrier; number: string | null; added_at: string } | null;

/**
 * v6.24: the giver adds tracking for the gift they're sending. Only the giver sees it. The person getting the
 * gift sees nothing about it, and never who sent it. The host sees only how many gifts have tracking.
 */
export function GiftTracking({
  recipient,
  load,
  save,
  initial,
  tour = false,
  tourPaste,
}: {
  recipient: string;
  load?: () => Promise<{ data: TrackingView; error: string | null }>;
  save: (raw: string | null) => Promise<{ data: TrackingView; error: string | null }>;
  initial?: TrackingView;
  tour?: boolean;
  /** v6.24 tour: a Paste button fills in this example link (the tour has no clipboard). */
  tourPaste?: string;
}) {
  const [t, setT] = useState<TrackingView>(initial ?? null);
  const [ready, setReady] = useState(Boolean(initial) || !load);
  const [hidden, setHidden] = useState(false);
  const [raw, setRaw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const loadRef = useRef(load);
  const hasInitial = Boolean(initial);
  useEffect(() => {
    const fn = loadRef.current;
    if (!fn || hasInitial) return;
    let live = true;
    void fn().then((r) => {
      if (!live) return;
      if (r.error === "schema") setHidden(true);
      setT(r.data);
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, [hasInitial]);
  if (hidden || !ready) return null;
  return (
    <section className="mt-4 rounded-2xl bg-parchment/50 p-4 ring-1 ring-line/50" data-testid="gift-tracking" data-tour="gift-tracking">
      <h4 className="flex items-center gap-2 font-semibold text-pine">
        <Icon name="gift" className="h-4 w-4 text-berry" />
        Track the gift
      </h4>
      {t ? (
        <div className="mt-2" data-testid="gift-tracking-shown">
          <p className="text-[15px] text-ink">
            {CARRIER_NAMES[t.carrier]}
            {t.number ? " · " + t.number : ""}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <a href={t.url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-pine min-h-11" data-testid="gift-tracking-open">
              See where the gift is
            </a>
            <button
              type="button"
              disabled={pending || tour}
              className="min-h-11 px-2 text-sm font-semibold text-berry hover:underline"
              onClick={() =>
                start(async () => {
                  const r = await save(null);
                  if (r.error) toast(r.error, "error");
                  else setT(null);
                })
              }
              data-testid="gift-tracking-remove"
            >
              Remove tracking
            </button>
          </div>
        </div>
      ) : (
        <form
          className="mt-2 grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            start(async () => {
              const r = await save(raw);
              if (r.error) setError(r.error);
              else {
                setT(r.data);
                setRaw("");
                toast("Tracking saved. Only you can see it.");
              }
            });
          }}
        >
          <label htmlFor="gift-tracking-input" className="text-sm text-ink/80">
            Paste the tracking number or tracking link from the shipping email. For Amazon, open the order, tap Track package, then Share tracking.
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            {tourPaste && !raw && (
              <button type="button" className="btn btn-outline h-11 shrink-0" onClick={() => setRaw(tourPaste)} data-tour="track-paste" data-testid="gift-tracking-paste">
                Paste
              </button>
            )}
            <input
              id="gift-tracking-input"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder="Tracking number or link"
              className="input h-11 min-w-0 flex-1"
              autoComplete="off"
              data-testid="gift-tracking-input"
            />
            <button type="submit" disabled={pending || !raw.trim()} className="btn btn-pine h-11 shrink-0" data-testid="gift-tracking-save" data-tour="track-save">
              {pending ? "Saving…" : "Save tracking"}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-sm font-semibold text-berry" data-testid="gift-tracking-error">
              {error}
            </p>
          )}
        </form>
      )}
      <p className="mt-2 text-xs text-muted" data-testid="gift-tracking-privacy">
        Only you see this. {recipient} never sees tracking or who sent the gift. Your host sees only how many gifts are on their way.
      </p>
    </section>
  );
}
