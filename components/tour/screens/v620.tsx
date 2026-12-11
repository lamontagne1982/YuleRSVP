"use client";

import { useEffect, useRef } from "react";
import { Avatar } from "@/components/avatar";
import { FindInvitationPanel, FoundCard } from "@/components/find-invitation";
import { GuestContact } from "@/components/guest-contact";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { TourHostShell } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { site } from "@/components/tour/screens/site";
import { STATUS_LABEL, type FindResult, type FoundInvitation } from "@/lib/find-invitation";
import { formatPartyDate, formatPartyTime } from "@/lib/format";
import { TOUR_DIALIN } from "@/lib/tour/dialin";
import { chosenGuests } from "@/lib/tour/helpers";
import type { TourData } from "@/lib/tour/types";

/*
 * v6.20 demo screens ("Find your invitation without the link"):
 * - FindInviteScreen: the home page box (the real FindInvitationPanel). Aunt Linda types the
 *   phone number her invitation went to and sees her invitation and the phone line.
 * - GuestContactsScreen: the host's guest list, each guest's email and phone on file (the real GuestContact).
 * - InvitedPartiesScreen: Sam's own dashboard, "Parties you're invited to" (the real FoundCard).
 * Nothing is looked up or sent. The tour's example numbers are 555 numbers.
 */

/** The host's full name in these scenes (the main story only ever needs the first name). */
export const TOUR_HOST_LAST = "Morgan";

/** Example phone numbers on file for the example guests. */
export const TOUR_PHONES: Record<string, string> = {
  linda: "(802) 555-0162",
  joe: "(802) 555-0147",
  rose: "(802) 555-0118",
  sam: "(802) 555-0175",
};

const hostFull = (d: TourData) => d.hostName + " " + TOUR_HOST_LAST;

function tourInvitation(d: TourData, who: string, status: FoundInvitation["status"]): FoundInvitation {
  return {
    guestName: who,
    title: d.title,
    host: hostFull(d),
    date: formatPartyDate(d.date),
    time: d.time ? formatPartyTime(d.time) : null,
    zone: "New York time",
    inviteUrl: site("/invite/demo"),
    joinUrl: null,
    status,
    statusLabel: STATUS_LABEL[status],
    inPerson: d.inPerson,
    online: d.virtual,
    phone: d.virtual ? { display: TOUR_DIALIN.display, number: "+1" + TOUR_DIALIN.digits, code: TOUR_DIALIN.code } : null,
    today: false,
    past: false,
  };
}

/** The home page, scrolled to "Invited to a party?", as Aunt Linda sees it. */
export function FindInviteScreen({ data, act, props }: ScreenProps) {
  const found = props.found === true;
  const result: FindResult = { status: "match", items: [tourInvitation(data, "Aunt Linda", "pending")] };
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.scrollIntoView({ block: found ? "start" : "center" });
  }, [found]);
  return (
    <div className="min-h-full bg-cream">
      <section className="relative bg-pine-950 text-cream">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <a href={site("/")} aria-label="YuleRSVP home">
            <Logo tone="light" size="md" />
          </a>
          <span className="btn btn-sm btn-ghost-light">Sign in</span>
        </div>
        <div className="mx-auto max-w-6xl px-4 pt-6 pb-14 sm:px-6">
          <h1 className="font-display text-4xl leading-tight font-semibold sm:text-5xl">
            Bring everyone <span className="text-gold-300 italic">to the table.</span>
          </h1>
          <a href="#find" className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-cream ring-1 ring-gold/40">
            <Icon name="envelope" className="h-4 w-4 text-gold-300" />
            Invited to a party? Find your invitation
          </a>
        </div>
      </section>
      <section id="find" ref={panel} className="scroll-mt-4 px-4 pt-10 pb-24 sm:px-6">
        <FindInvitationPanel
          key={found ? "found" : "ask"}
          initialValue={TOUR_PHONES.linda}
          initialResult={found ? result : null}
          lookup={async () => {
            act({ on: "click", target: "find-submit" });
            return result;
          }}
          onOpen={() => act({ on: "click", target: "find-open" })}
        />
      </section>
    </div>
  );
}

/** The host's card page guest list, with the email and phone on file for each guest. */
export function GuestContactsScreen({ data }: ScreenProps) {
  const guests = chosenGuests(data);
  return (
    <TourHostShell hostName={data.hostName} active="Cards" eyebrow={<span>Your cards › {data.title}</span>} title={data.title} subtitle="Your guest list">
      <section className="surface overflow-hidden" data-tour="gc-list">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/50 bg-cream-50 px-5 py-4">
          <h2 className="font-display text-xl font-semibold">Guests</h2>
          <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
            {["Everyone", "In person", "By video or phone", "Can't make it", "Haven't answered"].map((c, k) => (
              <span key={c} className={"rounded-full px-3 py-1 ring-1 " + (k === 0 ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line")}>{c}</span>
            ))}
          </div>
        </div>
        <ul className="divide-y divide-line/40">
          {guests.map((g) => (
            <li key={g.id} className="px-4 py-4 sm:px-5" data-tour={"gc-" + g.id}>
              <div className="flex min-w-0 items-start gap-3">
                <Avatar name={g.name} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug break-words text-pine">{g.name}</p>
                  <GuestContact email={g.email} phone={TOUR_PHONES[g.id] ?? null} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </TourHostShell>
  );
}

/** Sam's own dashboard: his card, and the party he's invited to. */
export function InvitedPartiesScreen({ data, act }: ScreenProps) {
  const item = tourInvitation(data, "Sam Patel", "accepted");
  return (
    <TourHostShell hostName="Sam" active="Dashboard" eyebrow="Dashboard" title="Welcome back, Sam" subtitle="Here's how your invitations are doing.">
      <section>
        <h2 className="font-display text-2xl font-semibold">Your cards</h2>
        <div className="surface mt-4 flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-pine text-gold-300">
            <Icon name="star" className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-pine">Game night</p>
            <p className="text-sm text-muted">Your party · 8 guests</p>
          </div>
        </div>
      </section>
      <section className="mt-10" data-tour="invited-section">
        <h2 className="font-display text-2xl font-semibold">Parties you&apos;re invited to</h2>
        <p className="mt-1 text-sm text-muted">
          Invitations other hosts sent to <span className="font-semibold text-pine">sam@example.com</span>. Open yours to reply or join.
        </p>
        <div className="mt-4 max-w-2xl">
          <FoundCard item={item} onOpen={() => act({ on: "click", target: "find-open" })} />
        </div>
      </section>
    </TourHostShell>
  );
}
