"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import type { InviteTypeDraft } from "@/lib/form-state";
import { MAX_INVITE_TYPES, PRESETS, presetDraft, typeBadges, typeWarning, type CardOffers } from "@/lib/invite-types";

function Switch({
  checked,
  onChange,
  label,
  icon,
  disabled,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  icon: IconName;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <label className={`flex items-center gap-2.5 text-sm ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`} title={hint}>
      <span className="relative inline-flex shrink-0">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span className="h-5 w-9 rounded-full bg-line/70 transition peer-checked:bg-pine peer-focus-visible:ring-4 peer-focus-visible:ring-gold/40" />
        <span className="absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
      </span>
      <Icon name={icon} className="h-3.5 w-3.5 text-berry" />
      <span>{label}</span>
    </label>
  );
}

/**
 * "Who gets what": invite types for one card. Controlled by the card form,
 * which posts the list as JSON in the hidden "invite_types" field.
 */
export function InviteTypesEditor({
  types,
  onChange,
  offers,
  santaWord = "Secret Santa",
  guestCounts,
}: {
  types: InviteTypeDraft[];
  onChange: (next: InviteTypeDraft[]) => void;
  offers: CardOffers;
  /** v6.22: "Secret Santa" (Christmas) or "Gift exchange". */
  santaWord?: string;
  /** Guests per saved type id (edit mode), for "3 guests" labels. */
  guestCounts?: Record<string, number>;
}) {
  const [adding, setAdding] = useState(false);
  const update = (i: number, patch: Partial<InviteTypeDraft>) =>
    onChange(
      types.map((t, j) => {
        if (j !== i) return patch.is_default ? { ...t, is_default: false } : t;
        const next = { ...t, ...patch };
        if (next.can_attend_in_person) next.sees_address = true;
        return next;
      }),
    );
  const remove = (i: number) => {
    const next = types.filter((_, j) => j !== i);
    if (next.length && !next.some((t) => t.is_default)) next[0] = { ...next[0], is_default: true };
    onChange(next);
  };
  const addPreset = (key: string) => {
    let draft = presetDraft(key);
    const names = new Set(types.map((t) => t.name.trim().toLowerCase()));
    if (names.has(draft.name.toLowerCase())) {
      let n = 2;
      while (names.has(`${draft.name} ${n}`.toLowerCase())) n++;
      draft = { ...draft, name: `${draft.name} ${n}` };
    }
    onChange([...types, draft]);
    setAdding(false);
  };
  const gifts = offers.grab_bag || offers.secret_santa;

  return (
    <div className="space-y-3">
      {types.map((t, i) => {
        const warning = typeWarning(t, offers);
        const count = t.id ? guestCounts?.[t.id] ?? 0 : 0;
        return (
          <div key={t.id ?? `new-${i}`} className={`rounded-2xl border-2 bg-white p-4 ${t.is_default ? "border-pine/60" : "border-line/60"}`}>
            <div className="flex flex-wrap items-start gap-3">
              <label className="field-label min-w-0 flex-1">
                <span className="sr-only">Invite type name</span>
                <input
                  value={t.name}
                  onChange={(e) => update(i, { name: e.target.value })}
                  maxLength={60}
                  required
                  className="input mt-0 font-semibold"
                  aria-label="Invite type name"
                />
              </label>
              <div className="flex items-center gap-2 pt-2">
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted">
                  <input
                    type="radio"
                    name="invite_type_default_ui"
                    checked={t.is_default}
                    onChange={() => update(i, { is_default: true })}
                    className="accent-[var(--color-pine)]"
                  />
                  Default
                </label>
                {types.length > 1 && !t.is_default && (
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    className="rounded-full p-1.5 text-muted hover:bg-berry/10 hover:text-berry"
                    aria-label={`Remove ${t.name || "this type"}${count ? ` (its ${count} guests move to the default)` : ""}`}
                  >
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <Switch
                checked={t.can_attend_in_person}
                onChange={(v) => update(i, { can_attend_in_person: v })}
                label="Invited in person"
                icon="pin"
                disabled={!offers.in_person}
                hint={offers.in_person ? undefined : "Turn on In person under When and where"}
              />
              <Switch
                checked={t.can_join_virtually}
                onChange={(v) => update(i, { can_join_virtually: v })}
                label={t.can_attend_in_person ? "Can also drop in by video or phone" : "Joins by video"}
                icon="video"
                disabled={!offers.virtual}
                hint={offers.virtual ? undefined : "Turn on drop-in by video or phone under When and where first"}
              />
              {offers.in_person && !t.can_attend_in_person && (
                <Switch
                  checked={t.sees_address}
                  onChange={(v) => update(i, { sees_address: v })}
                  label="Show them the address anyway"
                  icon="eye"
                />
              )}
              {offers.grab_bag && (
                <Switch
                  checked={t.gift_grab_bag && t.can_attend_in_person && offers.in_person}
                  onChange={(v) => update(i, { gift_grab_bag: v })}
                  label="Grab bag"
                  icon="gift"
                  disabled={!t.can_attend_in_person || !offers.in_person}
                  hint={t.can_attend_in_person && offers.in_person ? undefined : "The grab bag is swapped in person. Guests joining by video can do " + (santaWord === "Secret Santa" ? "Secret Santa" : "the gift exchange") + " instead."}
                />
              )}
              {offers.secret_santa && (
                <Switch
                  checked={t.gift_secret_santa}
                  onChange={(v) => update(i, { gift_secret_santa: v })}
                  label={santaWord}
                  icon="shuffle"
                />
              )}
            </div>
            <label className="field-label mt-3">
              <span className="text-xs">
                Note just for this group <span className="font-normal text-muted">(optional)</span>
              </span>
              <textarea
                value={t.guest_note}
                onChange={(e) => update(i, { guest_note: e.target.value })}
                rows={2}
                maxLength={500}
                className="input text-sm"
                placeholder={
                  t.can_attend_in_person
                    ? "Park on Maple St; the side door is open."
                    : "We'll set up a laptop by the tree so you can see everyone."
                }
              />
            </label>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {typeBadges(t, offers, santaWord).map((b) => (
                <span
                  key={b}
                  className={`invite-chip ${b === "No address" ? "bg-frost/10 text-frost" : "bg-parchment text-pine"}`}
                >
                  {b}
                </span>
              ))}
              {t.id && <span className="text-xs text-muted">{count === 1 ? "1 guest" : `${count} guests`}</span>}
            </div>
            {warning && (
              <p role="alert" className="mt-2 flex items-start gap-1.5 text-xs text-berry">
                <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {warning}
              </p>
            )}
          </div>
        );
      })}

      {types.length < MAX_INVITE_TYPES &&
        (adding ? (
          <div className="rounded-2xl border border-dashed border-line bg-cream-50 p-3">
            <p className="px-1 pb-2 text-xs font-semibold text-muted">Start from</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => addPreset(p.key)}
                  className="rounded-xl bg-white px-3 py-2.5 text-left ring-1 ring-line/60 transition hover:ring-pine/50"
                >
                  <span className="block text-sm font-semibold">{p.title}</span>
                  <span className="block text-xs text-muted">{santaWord === "Secret Santa" ? p.hint : p.hint.replace("the Secret Santa", "the gift exchange")}</span>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setAdding(false)} className="mt-2 px-1 text-xs font-semibold text-muted hover:text-berry">
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="btn btn-sm btn-outline">
            <Icon name="plus" className="h-4 w-4" />
            Add an invite type
          </button>
        ))}
      <p className="text-xs text-muted">
        New guests get the default type. Guests who join by video or phone never receive the address{gifts ? ", and gift exchanges only show for the types you switch on" : ""}.
      </p>
    </div>
  );
}
