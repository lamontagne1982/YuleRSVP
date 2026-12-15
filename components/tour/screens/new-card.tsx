"use client";

import { useState } from "react";
import { CardForm } from "@/components/card-form";
import { TourHostShell, WalkHint } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { site } from "@/components/tour/screens/site";
import { defaultCardForm, type CardFormValues } from "@/lib/form-state";
import type { CardDesign } from "@/lib/types";

/**
 * Steps 4 to 6: New card. This is the real form (components/card-form.tsx), the
 * same one at /cards/new, inside a copy of the page frame. The tour catches its
 * submit before it reaches the server, reads what the visitor chose, and carries
 * it to the next screens. Nothing is saved.
 */
export function NewCardScreen({ data, update, act }: ScreenProps) {
  // Built once per visit to the page, like the real page's first render.
  const [initial] = useState<CardFormValues>(() => ({
    ...defaultCardForm.values,
    title: data.title,
    design: data.design as CardDesign,
    greeting: data.greeting,
    party_date: data.date,
    party_time: data.time,
    party_end_time: data.endTime,
    timezone: data.timezone,
    party_address: data.address,
    special_instructions: data.instructions,
    in_person: data.inPerson,
    live_room_enabled: data.virtual,
    contact_ids: data.guestIds,
    new_guest_join: "either",
    gift_secret_santa: data.secretSanta,
    gift_budget: data.budget,
    ss_join_by: data.joinBy,
    reply_by: data.joinBy || data.date,
    ss_handoff:
      data.inPerson && data.virtual ? "mixed" : data.virtual ? "mail" : "party",
    ss_auto_draw: true,
    ss_wishlists: true,
    // v6.22: the guest of honor, already typed in for the walkthrough.
    honoree_name: data.honoree ?? "",
  }));

  function onClickCapture(e: React.MouseEvent) {
    if (!(e.target instanceof Element)) return;
    const label = e.target.closest("label");
    if (label?.querySelector(":scope > input[name=design]")) {
      // Let the visitor see their pick land before the tour moves on.
      window.setTimeout(
        () => act({ on: "event", target: "design-picked" }),
        350,
      );
      return;
    }
    // v6.22: the party picker's section tiles and kinds.
    const occ = e.target.closest("[data-tour^=occasion-]");
    if (occ) {
      const name = occ.getAttribute("data-tour") ?? "";
      window.setTimeout(() => act({ on: "click", target: name }), 300);
      return;
    }
    if (e.target.closest("[data-testid=quick-add] button"))
      act({ on: "click", target: "quick-add" });
  }

  function onSubmitCapture(e: React.FormEvent<HTMLDivElement>) {
    // Stop the real form here: it never reaches the server.
    e.preventDefault();
    e.stopPropagation();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const text = (k: string) => {
      const v = fd.get(k);
      return typeof v === "string" ? v : "";
    };
    const ids = fd
      .getAll("contact_ids")
      .filter((v): v is string => typeof v === "string");
    // v6.17: no guest picked? The walkthrough carries on with the example guests.
    if (ids.length === 0) ids.push(...(data.guestIds.length ? data.guestIds : data.contacts.slice(0, 4).map((c) => c.id)));
    const order = data.contacts.map((c) => c.id);
    update({
      design: text("design") || data.design,
      title: text("title").trim() || data.title,
      greeting: text("greeting").trim() || data.greeting,
      date: text("party_date") || data.date,
      time: text("party_time"),
      endTime: text("party_end_time"),
      timezone: text("timezone"),
      inPerson: fd.get("in_person") !== null,
      virtual: fd.get("live_room_enabled") !== null,
      address: text("party_address").trim(),
      instructions: text("special_instructions").trim(),
      guestIds: order.filter((id) => ids.includes(id)),
      secretSanta: fd.get("gift_secret_santa") !== null,
      budget: text("gift_budget").replace(/[^0-9.]/g, "") || data.budget,
      joinBy: text("ss_join_by") || data.joinBy,
    });
    act({ on: "submit", target: "create-card" });
  }

  return (
    <TourHostShell
      hostName={data.hostName}
      active="Cards"
      eyebrow="New card"
      title="Design your invitation"
      subtitle="Your guests see exactly what's in the preview."
      actions={
        <a href={site("/cards")} className="btn btn-outline">
          Cancel
        </a>
      }
    >
      <div onClickCapture={onClickCapture} onSubmitCapture={onSubmitCapture}>
        <WalkHint button="Create card" className="mb-4" />
        <CardForm
          contacts={data.contacts.map((c) => ({
            id: c.id,
            name: c.name,
            email: c.email,
            phone: null,
          }))}
          joining
          giftV2
          morningReady
          quickStart={null}
          initialValues={initial}
          groups={[
            {
              id: "family",
              name: "Family",
              memberIds: ["linda", "rose", "joe", "maya"],
            },
          ]}
        />
      </div>
    </TourHostShell>
  );
}
