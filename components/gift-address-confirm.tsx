"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import type { GiftAddress } from "@/lib/types";

/**
 * v6.11 the guest confirms their own mailing address when they join the gift exchange.
 * Prefilled from what we have (an earlier party with the same host); otherwise empty.
 * "Yes, this is right" → "Address confirmed ✓" with the date; "Change my address" is one tap.
 * Shared by the real invitation and the demo tour (which passes its own onSave).
 */
type Parts = { full_name: string; street: string; unit: string; city: string; region: string; postal: string };
const EMPTY: Parts = { full_name: "", street: "", unit: "", city: "", region: "", postal: "" };
const toParts = (a: GiftAddress | null | undefined): Parts => ({
  full_name: a?.full_name ?? "",
  street: a?.street ?? "",
  unit: a?.unit ?? "",
  city: a?.city ?? "",
  region: a?.region ?? "",
  postal: a?.postal ?? "",
});
const has = (p: Parts) => Boolean(p.full_name && p.street && p.city && p.postal);

export function confirmedDay(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, { month: "long", day: "numeric" });
}

export function GiftAddressConfirm({
  initial,
  santaWord = "Secret Santa",
  onSave,
  pending = false,
}: {
  initial: GiftAddress;
  santaWord?: string;
  onSave: (parts: Parts | null) => Promise<GiftAddress | null>;
  pending?: boolean;
}) {
  const [addr, setAddr] = useState<GiftAddress>(initial);
  const [form, setForm] = useState<Parts>(toParts(initial));
  const confirmed = addr.source === "saved" && Boolean(addr.confirmed_at);
  const [editing, setEditing] = useState(!has(toParts(initial)));
  const [busy, setBusy] = useState(false);
  const current = toParts(addr);

  async function save(p: Parts) {
    setBusy(true);
    const next = await onSave(p);
    setBusy(false);
    if (next) {
      setAddr(next);
      setForm(toParts(next));
      setEditing(false);
    }
  }

  const privacy = (
    <p className="mt-2 flex items-start gap-1.5 text-xs text-muted">
      <Icon name="lock" className="mt-0.5 h-3 w-3 shrink-0" />
      Only your {santaWord} sees this, so they can mail your gift. Your host doesn&apos;t.
    </p>
  );

  if (!editing && has(current)) {
    return (
      <div className="mt-5 rounded-2xl border border-line/60 bg-white/80 p-4" data-testid="address-card">
        <p className="text-[10px] font-semibold tracking-[0.2em] text-berry uppercase">Where should your gift go?</p>
        <address className="mt-2 text-[15px] leading-snug text-pine not-italic" data-testid="address-lines">
          <span className="block font-semibold">{current.full_name}</span>
          <span className="block">
            {current.street}
            {current.unit ? ", " + current.unit : ""}
          </span>
          <span className="block">
            {current.city}
            {current.region ? ", " + current.region : ""} {current.postal}
          </span>
        </address>
        {confirmed ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="gb-pop flex items-center gap-2 rounded-full bg-pine px-3.5 py-2 text-sm font-semibold text-cream shadow-sm" role="status" data-testid="address-confirmed">
              Address confirmed ✓ <span className="font-normal text-cream/80">· {confirmedDay(addr.confirmed_at)}</span>
            </p>
            <button type="button" onClick={() => setEditing(true)} className="text-xs font-semibold text-berry underline-offset-2 hover:underline" data-testid="change-address">
              Change my address
            </button>
          </div>
        ) : (
          <>
            {addr.source === "earlier" && <p className="mt-2 text-xs text-muted">From your last party with this host. Is it still right?</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={busy || pending} onClick={() => save(current)} className="btn btn-pine" data-testid="address-yes">
                <Icon name="check" className="h-4 w-4" />
                {busy ? "Saving…" : "Yes, this is right"}
              </button>
              <button type="button" onClick={() => setEditing(true)} className="btn btn-outline" data-testid="change-address">
                Change it
              </button>
            </div>
          </>
        )}
        {privacy}
      </div>
    );
  }

  const field = (k: keyof Parts, label: string, auto: string, cls = "", req = true) => (
    <label className={"field-label " + cls}>
      {label}
      {!req && <span className="font-normal text-muted"> (optional)</span>}
      <input value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} autoComplete={auto} required={req} maxLength={160} className="input" />
    </label>
  );
  return (
    <form
      className="mt-5 rounded-2xl border border-line/60 bg-white/80 p-4"
      data-testid="address-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save(form);
      }}
    >
      <p className="text-[10px] font-semibold tracking-[0.2em] text-berry uppercase">Where should your gift go?</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-6">
        {field("full_name", "Full name", "shipping name", "sm:col-span-6")}
        {field("street", "Street", "shipping address-line1", "sm:col-span-4")}
        {field("unit", "Apt / Unit", "shipping address-line2", "sm:col-span-2", false)}
        {field("city", "City", "shipping address-level2", "sm:col-span-3")}
        {field("region", "State", "shipping address-level1", "sm:col-span-1", false)}
        {field("postal", "ZIP", "shipping postal-code", "sm:col-span-2")}
      </div>
      {privacy}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" disabled={busy || pending || !has(form)} className="btn btn-pine">
          {busy ? "Saving…" : "Save address"}
        </button>
        {has(current) && (
          <button type="button" onClick={() => { setForm(current); setEditing(false); }} className="btn btn-outline">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export { EMPTY as EMPTY_ADDRESS };
