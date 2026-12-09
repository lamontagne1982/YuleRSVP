"use client";

import { Icon } from "@/components/icons";
import { CardSteps, MockHostHeader, MockPage, MockPageHead, TourInviteCard } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { chosenGuests, listNames, shortName } from "@/lib/tour/helpers";

/** Scene 7: the finished card with their details, and the Send button. */
export function PreviewScreen({ data, act }: ScreenProps) {
  const guests = chosenGuests(data);
  const names = guests.map((g) => shortName(g.name));
  const first = names[0] ?? "Your guest";
  return (
    <div className="flex min-h-full flex-col bg-cream">
      <MockHostHeader email={data.email} active="Cards" />
      <MockPage>
        <CardSteps current={4} />
        <div className="mt-5">
          <MockPageHead
            eyebrow="New card"
            title="Ready to send"
            subtitle={`Here's ${first}'s invitation. Everyone gets the same card with their own name.`}
          />
        </div>
        <div className="mx-auto mt-6 w-full max-w-md">
          <TourInviteCard data={data} guestName={first} />
        </div>
      </MockPage>
      <div className="sticky bottom-0 z-10 mt-auto border-t border-line/60 bg-white/95 px-4 py-3 backdrop-blur @2xl:px-8">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="min-w-0 text-sm text-muted">
            Sending to <span className="font-semibold text-pine">{listNames(names)}</span>
          </p>
          <button
            type="button"
            data-tour="send"
            onClick={() => act({ on: "click", target: "send" })}
            className="btn btn-primary w-full @md:w-auto"
          >
            <Icon name="send" className="h-4 w-4" />
            Send to {guests.length} {guests.length === 1 ? "guest" : "guests"}
          </button>
        </div>
      </div>
    </div>
  );
}
