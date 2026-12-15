"use client";

import { useState, type CSSProperties } from "react";
import { CardArt } from "@/components/card-art";
import { OCCASION_GROUPS, categoryOf, designsFor, type CategoryId, type OccasionGroupId } from "@/lib/occasions";

/** v6.22: the small illustration on each section tile. */
function GroupArt({ id }: { id: OccasionGroupId }) {
  const common = { viewBox: "0 0 48 48", className: "h-11 w-11 shrink-0", "aria-hidden": true } as const;
  if (id === "holidays") {
    // An ornament.
    return (
      <svg {...common}>
        <circle cx="24" cy="28" r="15" fill="#b8323a" />
        <path d="M10 26 q14 6 28 0" stroke="#f2c94c" strokeWidth="2.6" fill="none" />
        <path d="M11 32 q13 5 26 0" stroke="#ffffff" strokeWidth="1.6" fill="none" opacity="0.7" />
        <rect x="19" y="9" width="10" height="6" rx="1.5" fill="#c9a227" />
        <path d="M24 9 q-4 -6 0 -6 q4 0 0 6" stroke="#c9a227" strokeWidth="1.6" fill="none" />
        <ellipse cx="18" cy="22" rx="3" ry="4.5" fill="#ffffff" opacity="0.35" />
      </svg>
    );
  }
  if (id === "cultural") {
    // A paper lantern.
    return (
      <svg {...common}>
        <path d="M24 3 v5" stroke="#7a4a1f" strokeWidth="2" />
        <rect x="16" y="8" width="16" height="4" rx="1.5" fill="#c9a227" />
        <ellipse cx="24" cy="25" rx="14" ry="13" fill="#e8652c" />
        <path d="M24 12 v26 M17 13.5 q-5 11.5 0 23 M31 13.5 q5 11.5 0 23" stroke="#b8401f" strokeWidth="1.4" fill="none" />
        <ellipse cx="24" cy="25" rx="6" ry="8" fill="#ffd66b" opacity="0.5" />
        <rect x="16" y="37" width="16" height="4" rx="1.5" fill="#c9a227" />
        <path d="M22 41 v5 M24 41 v6 M26 41 v5" stroke="#b8401f" strokeWidth="1.2" />
      </svg>
    );
  }
  if (id === "life") {
    // A gift box.
    return (
      <svg {...common}>
        <rect x="8" y="20" width="32" height="22" rx="3" fill="#2f6b8a" />
        <rect x="6" y="14" width="36" height="8" rx="2.5" fill="#3a82a8" />
        <rect x="21" y="14" width="6" height="28" fill="#f2c94c" />
        <path d="M24 14 c-4 -8 -14 -6 -10 0 z M24 14 c4 -8 14 -6 10 0 z" fill="#f2c94c" />
      </svg>
    );
  }
  // Get-togethers: a grill with a game die beside it.
  return (
    <svg {...common}>
      <path d="M14 10 q-3 -3 0 -6 M20 10 q-3 -3 0 -6" stroke="#9aa3ad" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M4 14 h28 c0 9 -6 14 -14 14 c-8 0 -14 -5 -14 -14 z" fill="#2a2522" />
      <rect x="3" y="12" width="30" height="3" rx="1.5" fill="#6a6560" />
      <path d="M10 27 l-4 14 M26 27 l4 14 M18 28 v13" stroke="#2a2522" strokeWidth="2" />
      <rect x="30" y="28" width="15" height="15" rx="3" fill="#ffffff" stroke="#d8d0c0" transform="rotate(10 37.5 35.5)" />
      <circle cx="34.5" cy="32" r="1.4" fill="#2a2522" />
      <circle cx="40.5" cy="39" r="1.4" fill="#2a2522" />
      <circle cx="37.5" cy="35.5" r="1.4" fill="#2a2522" />
    </svg>
  );
}

/**
 * v6.22 party picker: "What are you celebrating?" with four section tiles (Holidays, Cultural celebrations,
 * Life events, Get-togethers). Tapping a tile opens that section directly below it with its kinds as small cards
 * with a design preview. One row of four on a laptop, two by two in between, stacked on a phone; only the open
 * section shows its kinds. Every tile and the open section sit in one grid, so the section lands right under the
 * tile on a phone and under the row on wider screens (CSS order per container width), with no horizontal scrolling.
 */
export function OccasionPicker({
  category,
  onChoose,
  initiallyOpen = null,
}: {
  category: CategoryId;
  onChoose: (next: CategoryId) => void;
  /** The section open on first render (null: all closed, the picked kind shows on its tile). */
  initiallyOpen?: OccasionGroupId | null;
}) {
  const [open, setOpen] = useState<OccasionGroupId | null>(initiallyOpen);
  const picked = categoryOf(category);
  const openIndex = OCCASION_GROUPS.findIndex((g) => g.id === open);
  const panelOrder: CSSProperties | undefined =
    openIndex < 0
      ? undefined
      : ({
          "--o1": openIndex * 10 + 5,
          "--o2": (Math.floor(openIndex / 2) * 2 + 1) * 10 + 5,
          "--o4": 100,
        } as CSSProperties);
  const group = OCCASION_GROUPS[openIndex];

  return (
    <fieldset className="@container" data-testid="occasion-picker">
      <legend className="font-display text-lg font-semibold text-pine">What are you celebrating?</legend>
      <div className="mt-3 grid grid-cols-1 gap-2.5 @md:grid-cols-2 @xl:grid-cols-4">
        {OCCASION_GROUPS.map((g, i) => {
          const isOpen = open === g.id;
          const holdsPick = picked.group === g.id;
          return (
            <button
              key={g.id}
              type="button"
              aria-expanded={isOpen}
              aria-controls="occasion-kinds"
              onClick={() => setOpen(isOpen ? null : g.id)}
              style={{ order: i * 10 }}
              data-testid={"occasion-group-" + g.id}
              data-tour={"occasion-group-" + g.id}
              className={"flex min-w-0 items-center gap-3 rounded-2xl border-2 p-3 text-left transition @xl:flex-col @xl:items-start @xl:gap-2 " + (isOpen ? "border-berry bg-white shadow-card" : "border-line/60 bg-cream-50 hover:border-pine/40")}
            >
              <GroupArt id={g.id} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-[15px] leading-tight font-semibold text-pine">{g.label}</span>
                  <svg viewBox="0 0 12 12" className={"h-3 w-3 shrink-0 text-muted transition @xl:hidden " + (isOpen ? "rotate-180" : "")} aria-hidden="true">
                    <path d="M2 4 l4 4 l4 -4" stroke="currentColor" strokeWidth="1.6" fill="none" />
                  </svg>
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-muted">{g.examples}</span>
                {holdsPick && (
                  <span className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full bg-berry/10 px-2 py-0.5 text-[11px] font-semibold text-berry" data-testid="occasion-picked">
                    <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 shrink-0" aria-hidden="true">
                      <path d="M2 6.5 l2.5 2.5 l5.5 -6" stroke="currentColor" strokeWidth="1.8" fill="none" />
                    </svg>
                    <span className="truncate">{picked.label}</span>
                  </span>
                )}
              </span>
            </button>
          );
        })}
        {group && (
          <div
            id="occasion-kinds"
            role="group"
            aria-label={group.label}
            style={panelOrder}
            data-testid="occasion-kinds"
            className="col-span-full order-[var(--o1)] rounded-2xl bg-white/70 p-1.5 ring-1 ring-line/60 @md:order-[var(--o2)] @xl:order-[var(--o4)]"
          >
            <div className="grid grid-cols-2 gap-1.5 @md:p-1 @lg:grid-cols-3 @lg:gap-2 @3xl:grid-cols-4">
              {group.kinds.map((id) => {
                const c = categoryOf(id);
                const on = category === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChoose(id)}
                    data-testid={"occasion-" + id}
                    data-tour={"occasion-" + id}
                    className={"flex min-w-0 items-center gap-1.5 rounded-xl border-2 py-1.5 pr-1 pl-1.5 text-left transition @lg:gap-2.5 @lg:p-2 " + (on ? "border-berry bg-white shadow-card" : "border-line/50 bg-cream-50 hover:border-pine/40")}
                  >
                    <CardArt design={designsFor(id)[0].id} age={7} className="h-8 w-8 shrink-0 rounded-lg @lg:h-10 @lg:w-10" />
                    <span className="min-w-0">
                      <span className="block text-[12.5px] leading-tight font-semibold @lg:text-[13px]">{c.label}</span>
                      <span className="hidden truncate text-[11px] text-muted @lg:block">{c.blurb}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </fieldset>
  );
}
