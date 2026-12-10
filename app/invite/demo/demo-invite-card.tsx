import Link from "next/link";
import { CardArt } from "@/components/card-art";
import { GuestLocalTime } from "@/components/guest-local-time";
import { Icon } from "@/components/icons";
import { PartyCountdown } from "@/components/party-countdown";
import { TrackSantaLink } from "@/components/santa/track-santa-link";
import { WhenText } from "@/components/when-text";
import { grabBagLine } from "@/lib/gift";
import { categoryOf, designLabel, honoreeLine } from "@/lib/occasions";
import { partyWindow, timeZoneCity } from "@/lib/party-time";
import { opensAtLabel } from "@/lib/moments";
import type { PublicInvite } from "@/lib/types";
import { InviteSummary } from "../[token]/invite-summary";
import { DemoRsvp } from "./demo-rsvp";
import { DemoSmsOptIn } from "./demo-sms-opt-in";

/**
 * Demo copy of app/invite/[token]/invite-card.tsx for the public Twilio review page
 * (/invite/demo). Same layout, but the RSVP and text opt-in are demo-only (no
 * database, no texts), and the party-day, gift, shared-items, tips and opt-out
 * parts that need a real guest token or the current date are left out.
 */
export function DemoInviteCard({ invite }: { invite: PublicInvite }) {
  const cat = categoryOf(invite.category);
  const theme = cat.theme;
  const partyWin = partyWindow(invite);
  const honoree = honoreeLine(invite.category, invite.honoree_name, invite.honoree_age);
  const address = invite.party_address?.trim() || null;

  return (
    <article className="w-full overflow-hidden rounded-[1.75rem] bg-cream p-1.5 text-pine shadow-[0_40px_80px_-30px_rgb(0_0_0/0.55)] ring-1 ring-gold/50">
      <div className="overflow-hidden rounded-[1.4rem] border border-gold/45">
        <header className="relative bg-parchment px-6 pt-8 pb-7 text-center">
          <div className="pointer-events-none absolute inset-x-6 top-3 flex justify-between text-gold/70" aria-hidden="true">
            <Icon name="sparkle" className="h-4 w-4" />
            <Icon name="sparkle" className="h-4 w-4" />
          </div>
          <p className="text-[11px] font-semibold tracking-[0.34em] uppercase" style={{ color: theme.accent }}>
            {cat.eyebrow}
          </p>
          {invite.title && <p className="mt-1.5 font-display text-lg text-pine/80">{invite.title}</p>}
          <CardArt
            design={invite.design}
            age={invite.honoree_age}
            name={invite.honoree_name}
            className="mx-auto mt-5 h-48 w-48 rounded-2xl shadow-card ring-4 ring-white sm:h-52 sm:w-52"
          />
          <span className="sr-only">{designLabel(invite.design)} card</span>
          {honoree && <p className="mt-4 font-display text-xl font-semibold text-pine">{honoree}</p>}
          <p className={`${honoree ? "mt-1" : "mt-5"} text-sm text-muted`}>
            For <span className="font-semibold text-pine">{invite.recipient_name}</span>
            {invite.host_name ? (
              <>
                {" "}
                · from <span className="font-semibold text-pine">{invite.host_name}</span>
              </>
            ) : null}
          </p>
        </header>

        <div className="px-4 pt-7 pb-8 sm:px-8">
          <h1 className="text-center font-display text-3xl leading-snug font-semibold text-pine">{invite.greeting}</h1>
          <div className="mx-auto my-6 flex items-center justify-center gap-3 text-gold" aria-hidden="true">
            <span className="h-px w-12 bg-gold/60" />
            <Icon name="sparkle" className="h-3.5 w-3.5" />
            <span className="h-px w-12 bg-gold/60" />
          </div>

          <InviteSummary invite={invite} />

          <dl className="mt-3 grid gap-3">
            <div className="rounded-2xl px-4 py-4 text-center" style={{ background: theme.panel, color: theme.panelText }}>
              <dt className="text-[11px] font-semibold tracking-[0.24em] uppercase" style={{ color: theme.panelLabel }}>
                When
              </dt>
              <dd className="mt-1 font-display text-xl leading-snug sm:text-2xl">
                <WhenText date={invite.party_date} time={invite.party_time} />
              </dd>
              <p className="mt-1 text-xs opacity-60">{timeZoneCity(invite.timezone)} time</p>
              {partyWin && (
                <GuestLocalTime startsAt={partyWin.startsAt} partyZone={invite.timezone} className="mt-1 text-xs opacity-80" />
              )}
              {partyWin && (
                <div className="mt-4 border-t border-current/10 pt-4">
                  <PartyCountdown
                    startsAt={partyWin.startsAt}
                    endsAt={partyWin.endsAt}
                    liveHref={null}
                    opensMinutes={invite.virtual_opens_minutes}
                    hostName={invite.host_name}
                    bare
                  />
                </div>
              )}
            </div>
            {address ? (
              <div className="flex gap-3 rounded-2xl bg-parchment/70 px-5 py-4">
                <Icon name="pin" className="mt-0.5 h-5 w-5 shrink-0 text-berry" />
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Where</dt>
                  <dd className="mt-0.5 font-medium whitespace-pre-wrap">{address}</dd>
                  <dd className="mt-1">
                    <a
                      href={`https://maps.google.com/?q=${encodeURIComponent(address)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-berry hover:underline"
                    >
                      Open in Maps <Icon name="external" className="h-3 w-3" />
                    </a>
                  </dd>
                </div>
              </div>
            ) : null}
            {invite.live_room_enabled && (
              <div className="flex gap-3 rounded-2xl bg-frost/10 px-5 py-4">
                <Icon name="video" className="mt-0.5 h-5 w-5 shrink-0 text-frost" />
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">
                    {invite.in_person ? "Can't travel?" : invite.party_in_person ? "Joining you by video" : "Where"}
                  </dt>
                  <dd className="mt-0.5 font-medium">
                    {invite.in_person
                      ? "You can switch to the virtual gathering any time, even on the day."
                      : "Online. A private video room just for this gathering; no app or account needed."}
                  </dd>
                  {invite.virtual_opens_minutes !== 0 && (
                    <dd className="mt-0.5 text-sm text-muted" data-testid="room-opens-line">
                      {opensAtLabel(invite.virtual_opens_minutes, invite.party_time)
                        ? "The room opens at " + opensAtLabel(invite.virtual_opens_minutes, invite.party_time) + (invite.timezone ? " (" + timeZoneCity(invite.timezone) + " time)." : ".")
                        : "The room opens " + invite.virtual_opens_minutes + " minutes early."}
                    </dd>
                  )}
                </div>
              </div>
            )}
            {invite.special_instructions && (
              <div className="flex gap-3 rounded-2xl bg-parchment/70 px-5 py-4">
                <Icon name="star" className="mt-0.5 h-5 w-5 shrink-0 text-berry" />
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Good to know</dt>
                  <dd className="mt-0.5 whitespace-pre-wrap">{invite.special_instructions}</dd>
                </div>
              </div>
            )}
            {invite.gift.grab_bag && (
              <div className="flex gap-3 rounded-2xl bg-parchment/70 px-5 py-4">
                <Icon name="gift" className="mt-0.5 h-5 w-5 shrink-0 text-berry" />
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Grab bag</dt>
                  <dd className="mt-0.5 font-medium">{grabBagLine(invite.gift.budget, invite.gift.currency)}</dd>
                  {invite.gift.note && <dd className="mt-0.5 text-sm text-muted">{invite.gift.note}</dd>}
                </div>
              </div>
            )}
          </dl>

          <div id="reply" className="mt-8 scroll-mt-6 border-t border-line/60 pt-6">
            <DemoRsvp
              initialStatus={invite.rsvp_status}
              initialMode={invite.rsvp_mode}
              initialNote={invite.rsvp_note}
              inPerson={invite.in_person}
              virtual={invite.live_room_enabled}
              partyInPerson={invite.party_in_person}
            />
            {/* Optional text opt-in, right below the RSVP buttons (v6.3). */}
            <DemoSmsOptIn />
          </div>

          <div className="mt-6 grid gap-3">
            {cat.santaTracker && <TrackSantaLink />}
          </div>

          <nav aria-label="Legal" className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
            <Link href="/privacy" className="hover:text-berry">Privacy</Link>
            <Link href="/terms" className="hover:text-berry">Terms</Link>
          </nav>
        </div>
      </div>
    </article>
  );
}
