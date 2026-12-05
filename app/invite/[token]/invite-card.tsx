import { CardArt } from "@/components/card-art";
import { Icon } from "@/components/icons";
import { PartyCountdown } from "@/components/party-countdown";
import { TrackSantaLink } from "@/components/santa/track-santa-link";
import { WhenText } from "@/components/when-text";
import { grabBagLine } from "@/lib/gift";
import { VirtualGathering } from "@/components/virtual-gathering";
import { partyWindow, timeZoneCity } from "@/lib/party-time";
import { DESIGN_LABELS } from "@/lib/rsvp";
import type { PublicInvite } from "@/lib/types";
import { GiftSection } from "./gift-section";
import { RsvpForm } from "./rsvp-form";

/** The invitation itself: illustration, greeting, party details, and the RSVP form. */
export function InviteCard({ invite, token }: { invite: PublicInvite; token: string }) {
  const partyWin = partyWindow(invite);
  const virtualGuest =
    invite.live_room_enabled && invite.rsvp_status === "accepted" && (invite.rsvp_mode === "virtual" || !invite.in_person);
  const liveHref = virtualGuest ? `/invite/${token}/live` : null;
  const gift = invite.gift;
  return (
    <article className="w-full overflow-hidden rounded-[1.75rem] bg-cream p-1.5 text-pine shadow-[0_40px_80px_-30px_rgb(0_0_0/0.65)] ring-1 ring-gold/50">
      <div className="overflow-hidden rounded-[1.4rem] border border-gold/45">
        <header className="relative bg-parchment px-6 pt-8 pb-7 text-center">
          <div className="pointer-events-none absolute inset-x-6 top-3 flex justify-between text-gold/70" aria-hidden="true">
            <Icon name="sparkle" className="h-4 w-4" />
            <Icon name="sparkle" className="h-4 w-4" />
          </div>
          <p className="text-[11px] font-semibold tracking-[0.34em] text-berry uppercase">You&apos;re invited</p>
          <CardArt
            design={invite.design}
            className="mx-auto mt-5 h-48 w-48 rounded-2xl shadow-card ring-4 ring-white sm:h-52 sm:w-52"
          />
          <span className="sr-only">{DESIGN_LABELS[invite.design]} card</span>
          <p className="mt-5 text-sm text-muted">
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
          <h1 className="text-center font-display text-3xl leading-snug font-semibold text-pine">
            {invite.greeting}
          </h1>
          <div className="mx-auto my-6 flex items-center justify-center gap-3 text-gold" aria-hidden="true">
            <span className="h-px w-12 bg-gold/60" />
            <Icon name="sparkle" className="h-3.5 w-3.5" />
            <span className="h-px w-12 bg-gold/60" />
          </div>

          <dl className="grid gap-3">
            <div className="rounded-2xl bg-pine px-4 py-4 text-center text-cream">
              <dt className="text-[11px] font-semibold tracking-[0.24em] text-gold-300 uppercase">When</dt>
              <dd className="mt-1 font-display text-xl leading-snug sm:text-2xl">
                <WhenText date={invite.party_date} time={invite.party_time} />
              </dd>
              <p className="mt-1 text-xs text-cream/55">{timeZoneCity(invite.timezone)} time</p>
              {partyWin && (
                <div className="mt-4 border-t border-white/10 pt-4">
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
            {invite.in_person && invite.party_address.trim() && (
              <div className="flex gap-3 rounded-2xl bg-parchment/70 px-5 py-4">
                <Icon name="pin" className="mt-0.5 h-5 w-5 shrink-0 text-berry" />
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Where</dt>
                  <dd className="mt-0.5 font-medium whitespace-pre-wrap">{invite.party_address}</dd>
                </div>
              </div>
            )}
            {invite.live_room_enabled && (
              <div className="flex gap-3 rounded-2xl bg-frost/10 px-5 py-4">
                <Icon name="video" className="mt-0.5 h-5 w-5 shrink-0 text-frost" />
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">
                    {invite.in_person ? "Can't travel?" : "Where"}
                  </dt>
                  <dd className="mt-0.5 font-medium">
                    {invite.in_person
                      ? "Join the virtual gathering from wherever you are."
                      : "Online. A private video room just for this gathering."}
                  </dd>
                </div>
              </div>
            )}
            {invite.special_instructions && (
              <div className="flex gap-3 rounded-2xl bg-parchment/70 px-5 py-4">
                <Icon name="gift" className="mt-0.5 h-5 w-5 shrink-0 text-berry" />
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Good to know</dt>
                  <dd className="mt-0.5 whitespace-pre-wrap">{invite.special_instructions}</dd>
                </div>
              </div>
            )}
            {gift.mode === "grab_bag" && (
              <div className="flex gap-3 rounded-2xl bg-parchment/70 px-5 py-4">
                <Icon name="gift" className="mt-0.5 h-5 w-5 shrink-0 text-berry" />
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Grab bag</dt>
                  <dd className="mt-0.5 font-medium">{grabBagLine(gift.budget, gift.currency)}</dd>
                  {gift.note && <dd className="mt-0.5 text-sm text-muted">{gift.note}</dd>}
                </div>
              </div>
            )}
          </dl>

          {liveHref && partyWin && (
            <div className="mt-6">
              <VirtualGathering
                liveHref={liveHref}
                checkHref={`/check?from=${encodeURIComponent(`/invite/${token}`)}`}
                startsAt={partyWin.startsAt}
                endsAt={partyWin.endsAt}
                opensMinutes={invite.virtual_opens_minutes}
                timeZone={invite.timezone}
                hostName={invite.host_name}
              />
            </div>
          )}

          <div className="mt-8 border-t border-line/60 pt-6">
            <RsvpForm
              token={token}
              initialStatus={invite.rsvp_status}
              initialMode={invite.rsvp_mode}
              initialNote={invite.rsvp_note}
              inPerson={invite.in_person}
              virtual={invite.live_room_enabled}
            />
          </div>

          {gift.mode === "secret_santa" && (
            <div className="mt-6">
              <GiftSection token={token} gift={gift} rsvpStatus={invite.rsvp_status} hostName={invite.host_name} />
            </div>
          )}

          <div className="mt-6 grid gap-3">
            <TrackSantaLink token={token} />
          </div>
        </div>
      </div>
    </article>
  );
}
