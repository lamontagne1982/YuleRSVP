"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setPartyKind } from "@/app/cards/[id]/v621-actions";
import { toast } from "@/components/toaster";

/** v6.21: switch a party between a Gathering and an Online Party (in settings). */
export function PartyKindSwitch({ cardId, kind }: { cardId: string; kind: "gathering" | "online" }) {
  const [k, setK] = useState(kind);
  const [pending, start] = useTransition();
  const router = useRouter();
  const pick = (next: "gathering" | "online") => {
    if (next === k) return;
    start(async () => {
      const r = await setPartyKind(cardId, next);
      if (!r.ok) toast(r.error ?? "Couldn't change that.", "error");
      else {
        setK(next);
        router.refresh();
      }
    });
  };
  return (
    <div data-testid="party-kind-switch">
      <p className="text-sm font-semibold text-pine">What kind of party is this?</p>
      <div className="mt-2 inline-flex rounded-full bg-cream-50 p-1 ring-1 ring-line/70" role="group" aria-label="Kind of party">
        {(
          [
            ["gathering", "A Gathering"],
            ["online", "An Online Party"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            disabled={pending}
            aria-pressed={k === id}
            onClick={() => pick(id)}
            data-testid={"party-kind-" + id}
            className={"min-h-9 rounded-full px-4 text-sm font-semibold transition " + (k === id ? "bg-pine text-cream" : "text-pine hover:bg-parchment")}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">
        {k === "gathering"
          ? "A Gathering is an in-person party. Family who can't be there can drop in by video or phone."
          : "An Online Party is everyone together on screen, with team activities and shared recipes."}
      </p>
    </div>
  );
}
