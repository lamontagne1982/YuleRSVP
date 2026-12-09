"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { CardSteps, MockHostHeader, MockPage, MockPageHead, TourInviteCard } from "@/components/tour/screens/parts";
import { chosenGuests, shortName } from "@/lib/tour/helpers";
import type { ScreenProps } from "@/components/tour/screens/screen-props";

/** Scene 5: place, day, time, greeting and optional notes ("When and where" in components/card-form.tsx). */
export function DetailsScreen({ data, update, act }: ScreenProps) {
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!data.place.trim() || !data.date) {
      setError("Add the place and the day, then continue.");
      return;
    }
    setError(null);
    act({ on: "submit", target: "details" });
  }

  return (
    <div className="min-h-full bg-cream">
      <MockHostHeader email={data.email} active="Cards" />
      <MockPage>
        <CardSteps current={2} />
        <div className="mt-5">
          <MockPageHead eyebrow="New card" title="Party details" subtitle="We filled in an example. Change anything you like." />
        </div>
        <div className="mt-6 grid items-start gap-6 @4xl:grid-cols-[minmax(0,1fr)_16rem]">
          <form onSubmit={onSubmit} className="surface max-w-2xl space-y-4 p-5 @2xl:p-6" noValidate>
            <label className="field-label" data-tour="place">
              Place
              <input
                value={data.place}
                onChange={(e) => update({ place: e.target.value })}
                maxLength={200}
                className="input"
                placeholder="Our house, 12 Maple Lane"
              />
            </label>
            <div className="grid grid-cols-2 gap-3 @2xl:gap-4">
              <label className="field-label" data-tour="date">
                Day
                <input type="date" value={data.date} onChange={(e) => update({ date: e.target.value })} className="input" />
              </label>
              <label className="field-label" data-tour="time">
                Time
                <input type="time" value={data.time} onChange={(e) => update({ time: e.target.value })} className="input" />
              </label>
            </div>
            <label className="field-label" data-tour="greeting">
              Greeting
              <textarea
                value={data.greeting}
                onChange={(e) => update({ greeting: e.target.value })}
                rows={2}
                maxLength={300}
                className="input"
              />
            </label>
            <label className="field-label">
              Extra notes <span className="font-normal text-muted">(optional)</span>
              <textarea
                value={data.notes}
                onChange={(e) => update({ notes: e.target.value })}
                rows={2}
                maxLength={300}
                className="input"
                placeholder="Dress cozy! Bring a dish to share."
              />
            </label>
            {error && (
              <p role="alert" className="rounded-xl bg-berry/10 px-3.5 py-2.5 text-sm text-berry">
                {error}
              </p>
            )}
            <div className="flex justify-end pt-1">
              <button type="submit" data-tour="details-continue" className="btn btn-primary">
                Continue
                <Icon name="arrowRight" className="h-4 w-4" />
              </button>
            </div>
          </form>
          {/* Live preview, as on the real card form (wide screens only) */}
          <aside className="hidden @4xl:block" aria-label="Live preview">
            <p className="eyebrow mb-2">Live preview</p>
            <TourInviteCard data={data} guestName={shortName(chosenGuests(data)[0]?.name ?? data.contacts[0]?.name ?? "Alex")} compact />
          </aside>
        </div>
      </MockPage>
    </div>
  );
}
