import Link from "next/link";
import { CardArt } from "@/components/card-art";
import { RichText, type MessageFormat } from "@/lib/rich-text";
import { GuestLocalTime } from "@/components/guest-local-time";
import { Icon } from "@/components/icons";
import { PartyCountdown } from "@/components/party-countdown";
import { TrackSantaLink } from "@/components/santa/track-santa-link";
import { WhenText } from "@/components/when-text";
import { grabBagLine } from "@/lib/gift";
import { VirtualGathering } from "@/components/virtual-gathering";
import { giftName } from "@/lib/gift-v2";
import { categoryOf, designLabel, honoreeLine } from "@/lib/occasions";
import { partyWindow, timeZoneCity } from "@/lib/party-time";
import type { PublicInvite } from "@/lib/types";
import { GiftSection } from "./gift-section";
import { GrabBagFinder } from "./grab-bag-finder";
import { GiftCallout } from "./gift-callout";
import { GuestTodayHero } from "@/components/today-card";
import { todayIn } from "@/lib/gift-v2";
import type { InviteGiftV2 } from "@/lib/types";
import { SharedList } from "@/components/shared-items/shared-list";
import type { SharedItem } from "@/lib/shared-items";
import { GuestTips, InviteSummary } from "./invite-summary";
import { WelcomeLine } from "@/components/welcome-line";
import { welcomeLine } from "@/lib/welcome";
import { RsvpForm } from "./rsvp-form";
import { SmsOptIn } from "./sms-opt-in";
import { TextRemindersButton } from "./text-reminders-button";
import { BringList } from "./bring-list";
import { HonoreeGifts } from "./honoree-gifts";
import { AmazonIdeas } from "./amazon-ideas";
import { hostFirstName } from "@/lib/host-name";
import { momentsFor, opensAtLabel, type InviteExtras } from "@/lib/moments";
import { DropInMoments, GrabBagReady, PhoneLine, type DialinLine } from "./drop-in-moments";
import type { InviteShop } from "@/lib/amazon";

/**
 * The invitation itself. Everything shown here comes from get_public_invite,
 * already filtered by the guest's invite type on the server: a virtual-only
 * guest's payload has no address at all.
 */
export function InviteCard({
  invite,
  token,
  shared = [],
  giftV2 = null,
  shop = null,
  extras = null,
  dialin = null,
  replyBy = null,
  repliesClosed = false,
  isHost = false,
  bring = null,
  partyKind = "gathering",
  honoreeGifts = null,
  messageFormat = "plain",
}: {
  /** v6.24: how the note for guests is shown. */
  messageFormat?: MessageFormat;
  /** v6.22: "Gifts for <first name>" (null: not shown). tag null = Amazon links off, ideas without links. */
  honoreeGifts?: { firstName: string; tag: string | null } | null;
  /** v6.11: replies close after this day (null: open until the party). */
  replyBy?: string | null;
  repliesClosed?: boolean;
  /** v6.11: this is the host's own invitation. */
  isHost?: boolean;
  /** v6.21: who's bringing what, when the host turned it on. */
  /** v6.21: a Gathering shows the video and phone add-on as "drop in". */
  partyKind?: "gathering" | "online";
  bring?: { enabled: boolean; items: { id: string; label: string; mine: boolean; name: string | null; by_host?: boolean }[] } | null;
  /** v6.9 moments, grab bag status, dial-in (null before migration 012). */
  extras?: InviteExtras | null;
  /** v6.9 phone dial-in line (null unless the site has dial-in set up). */
  dialin?: DialinLine | null;
  invite: PublicInvite;
  /** v6.8 Amazon gift ideas (null when off, before migration 011, or no gift exchange). */
  shop?: InviteShop | null;
  token: string;
  shared?: SharedItem[];
  /** v6.6 gift exchange extras (null when GIFT_V2 is off or the card has no join-by date). */
  giftV2?: InviteGiftV2 | null;
}) {
  const cat = categoryOf(invite.category);
  const theme = cat.theme;
  const partyWin = partyWindow(invite);
  const virtualGuest =
    invite.live_room_enabled && invite.rsvp_status === "accepted" && (invite.rsvp_mode === "virtual" || !invite.in_person);
  const inPersonGuest = invite.in_person && invite.rsvp_status === "accepted" && invite.rsvp_mode !== "virtual";
  // v6.9: guests not staying for the whole party can drop in for the moments they picked.
  const moments = extras && invite.live_room_enabled ? momentsFor(extras.moments, invite.category) : [];
  // v6.11: moments belong to an in-person party with a call. Online guests (and anyone
  // undecided) pick the moments they'll join; an online-only party has one start time.
  const hybridParty = invite.party_in_person !== false && invite.live_room_enabled;
  const offerMoments = moments.length > 0 && hybridParty && !inPersonGuest && invite.rsvp_status !== "declined";
  const dropIn = offerMoments && (extras?.my_moments.length ?? 0) > 0;
  const liveHref = virtualGuest || dropIn ? `/invite/${token}/live` : null;
  const gift = invite.gift;
  // v6.16: the host's optional welcome line, tailored to this guest's invitation (never the address).
  const welcomeText = extras?.welcome_on
    ? welcomeLine({
        text: extras.welcome_text ?? null,
        inPerson: invite.invite_type.in_person,
        virtual: invite.invite_type.virtual && invite.live_room_enabled,
        noGifts: !invite.invite_type.grab_bag && !invite.invite_type.secret_santa,
        phone: dialin != null,
      })
    : null;
  const honoree = honoreeLine(invite.category, invite.honoree_name, invite.honoree_age);
  const address = invite.party_address?.trim() || null;
  // Their reply no longer fits their invitation (host changed it after they answered).
  // v6.6 party-day hero (spec 5.2): today in the party's zone is the party date.
  const partyDay = Boolean(partyWin) && todayIn(invite.timezone) === invite.party_date;
  const heroKind: "online" | "in_person" | "pending" | null = !partyDay
    ? null
    : dropIn
      ? "online"
      : invite.rsvp_status === "declined"
      ? null
      : invite.rsvp_status === "pending"
        ? "pending"
        : virtualGuest
          ? "online"
          : invite.in_person
            ? "in_person"
            : null;
  const mismatch =
    invite.rsvp_status === "accepted" &&
    ((invite.rsvp_mode === "in_person" && !invite.in_person) || (invite.rsvp_mode === "virtual" && !invite.live_room_enabled));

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
          {heroKind && partyWin && (
            <GuestTodayHero
              kind={heroKind}
              startsAt={partyWin.startsAt}
              endsAt={partyWin.endsAt}
              opensMinutes={invite.virtual_opens_minutes}
              timeZone={invite.timezone}
              liveHref={liveHref}
              checkHref={`/check?from=${encodeURIComponent(`/invite/${token}`)}`}
              address={address}
              canSwitchOnline={invite.live_room_enabled && invite.in_person}
              moments={hybridParty ? moments : []}
              startTime={invite.party_time}
              whoQuery={liveHref ? "token=" + encodeURIComponent(token) : null}
            />
          )}
          <h1 className="text-center font-display text-3xl leading-snug font-semibold text-pine">{invite.greeting}</h1>
          <div className="mx-auto my-6 flex items-center justify-center gap-3 text-gold" aria-hidden="true">
            <span className="h-px w-12 bg-gold/60" />
            <Icon name="sparkle" className="h-3.5 w-3.5" />
            <span className="h-px w-12 bg-gold/60" />
          </div>

          {welcomeText && <WelcomeLine text={welcomeText} />}

          <InviteSummary invite={invite} gathering={partyKind !== "online" && invite.party_in_person} />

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
                      ? partyKind !== "online" ? "You can drop in by video or phone any time, even on the day." : "You can switch to joining online any time, even on the day."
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
                  <dd className="mt-0.5">
                    <RichText text={invite.special_instructions} format={messageFormat} />
                  </dd>
                </div>
              </div>
            )}
            {gift.grab_bag && (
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
                dropIn={partyKind !== "online" && invite.party_in_person}
                checkHref={`/check?from=${encodeURIComponent(`/invite/${token}`)}`}
                startsAt={partyWin.startsAt}
                endsAt={partyWin.endsAt}
                opensMinutes={invite.virtual_opens_minutes}
                timeZone={invite.timezone}
                hostName={invite.host_name}
              />
              {virtualGuest && <PhoneLine dialin={dialin} className="mt-3 px-1" />}
            </div>
          )}
          {inPersonGuest && invite.live_room_enabled && (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-frost/10 px-4 py-3 text-sm text-pine">
              <Icon name="refresh" className="mt-0.5 h-4 w-4 shrink-0 text-frost" />
              {partyKind !== "online" ? "Can't make it in person after all? Change your reply to “Drop in by video or phone” and the drop-in room appears here." : "Can't make it in person after all? Change your reply to “Joining online” and the video room appears here."}
            </p>
          )}

          <div id="reply" className="mt-8 scroll-mt-6 border-t border-line/60 pt-6">
            {giftV2 && gift.secret_santa && !giftV2.excluded && (
              <GiftCallout gift={gift} v2={giftV2} category={invite.category} />
            )}
            {mismatch && (
              <p role="status" className="mb-4 flex items-start gap-2 rounded-xl bg-gold/20 px-4 py-3 text-sm text-pine">
                <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0 text-berry" />
                Your host updated your invitation since you replied. Please choose again below.
              </p>
            )}
            <RsvpForm
              token={token}
              initialStatus={invite.rsvp_status}
              initialMode={invite.rsvp_mode}
              initialNote={invite.rsvp_note}
              inPerson={invite.in_person}
              virtual={invite.live_room_enabled}
              partyInPerson={invite.party_in_person}
              replyBy={replyBy}
              closed={repliesClosed && !isHost}
              dropIn={partyKind !== "online"}
            />
            {invite.rsvp_status !== "pending" && !isHost && (
              <p className="mt-3 text-center text-xs text-muted" data-testid="keep-invitations">
                <a href={"/invitations?from=" + encodeURIComponent(token)} className="underline-offset-2 hover:text-pine hover:underline">
                  Keep all your invitations in one place
                </a>
              </p>
            )}
            {/* v6.21: a simple way in for guests who haven't asked for texts. */}
            {!invite.sms?.opted_in && <TextRemindersButton />}
            {/* Optional text opt-in, right below the RSVP buttons (v6.3). */}
            <div id="texts-signup" className="scroll-mt-24">
              <SmsOptIn token={token} initial={invite.sms} />
            </div>
            {bring && bring.enabled && <BringList token={token} initial={bring.items} />}
          </div>

          {offerMoments && extras && (
            <DropInMoments zone={timeZoneCity(invite.timezone) + " time"} token={token} moments={moments} initial={extras.my_moments} hostFirst={hostFirstName(invite.host_name)} dialin={dialin} online={virtualGuest} />
          )}

          {honoreeGifts && <HonoreeGifts category={invite.category} firstName={honoreeGifts.firstName} tag={honoreeGifts.tag} />}

          {gift.secret_santa && (
            <div className="mt-6">
              {/* v6.22: Kwanzaa: handmade gifts are traditional. */}
              {cat.giftHint && (
                <p className="mb-3 flex items-start gap-2 rounded-xl bg-parchment/70 px-4 py-2.5 text-sm text-pine" data-testid="gift-hint">
                  <Icon name="heart" className="mt-0.5 h-4 w-4 shrink-0 text-berry" />
                  {cat.giftHint}
                </p>
              )}
              <GiftSection
                token={token}
                gift={gift}
                v2={giftV2}
                category={invite.category}
                partyDate={invite.party_date}
                shop={shop}
                santaReady={extras?.santa_ready ?? false}
                rsvpStatus={invite.rsvp_status}
                hostName={invite.host_name}
                remote={invite.rsvp_status !== "declined" && (!invite.in_person || invite.rsvp_mode === "virtual")}
              />
            </div>
          )}

          {/* v6.9: grab bag players tap "I've got my gift"; grab bag guests (no Secret Santa) get gift ideas in budget. */}
          {gift.grab_bag && invite.rsvp_status !== "declined" && (extras?.grab_player || (!gift.secret_santa && shop)) && (
            <section className="mt-6 rounded-2xl bg-parchment/70 px-5 py-5 ring-1 ring-gold/40" aria-labelledby="grab-heading" data-testid="grab-section">
              <h2 id="grab-heading" className="flex items-center gap-2 font-display text-xl font-semibold text-pine">
                <Icon name="gift" className="h-5 w-5 text-berry" />
                Grab bag
              </h2>
              <p className="mt-1 text-sm text-muted">{grabBagLine(gift.budget, gift.currency)}</p>
              {/* v6.16: the grab bag gift finder (even when Secret Santa is on too), then the "I've got it" button. */}
              {shop && <GrabBagFinder tag={shop.tag} budget={gift.budget} currency={gift.currency} />}
              {extras?.grab_player && <GrabBagReady token={token} initial={extras.grab_ready} />}
              {!gift.secret_santa && shop && (
                <AmazonIdeas shop={shop} hostFirst={hostFirstName(invite.host_name)} budget={gift.budget} currency={gift.currency} catalogTitle="Need a grab bag idea?" word={giftName(invite.category)} />
              )}
            </section>
          )}

          {shared.length > 0 && (
            <section className="mt-8 border-t border-line/60 pt-6" aria-labelledby="shared-heading" data-testid="shared-section">
              <h2 id="shared-heading" className="font-display text-xl font-semibold text-pine">
                Shared during the party
              </h2>
              <p className="mt-1 mb-4 text-sm text-muted">Recipes, links and photos from the video room.</p>
              <SharedList items={shared} token={token} />
            </section>
          )}

          <div className="mt-6 grid gap-3">
            {cat.santaTracker && <TrackSantaLink token={token} />}
            <GuestTips invite={invite} token={token} />
          </div>

          <nav aria-label="Legal" className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
            <Link href="/privacy" className="hover:text-berry">Privacy</Link>
            <Link href="/terms" className="hover:text-berry">Terms</Link>
            <Link href={`/optout/${token}`} className="hover:text-berry">Email preferences &amp; your data</Link>
          </nav>
        </div>
      </div>
    </article>
  );
}
