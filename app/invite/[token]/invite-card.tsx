import { CardArt } from "@/components/card-art";
import { StatusBadge } from "@/components/status-badge";
import { formatPartyWhen } from "@/lib/format";
import { DESIGN_LABELS } from "@/lib/rsvp";
import type { PublicInvite } from "@/lib/types";
import { RsvpForm } from "./rsvp-form";

/** The invitation itself: illustration, greeting, party details, and the RSVP form. */
export function InviteCard({
  invite,
  token,
}: {
  invite: PublicInvite;
  token: string;
}) {
  const whenLabel = formatPartyWhen(invite.party_date, invite.party_time);

  return (
    <article className="w-full max-w-lg overflow-hidden rounded-3xl border-2 border-[#c9a227]/70 bg-[#f7f1e3] shadow-2xl">
      <div className="bg-[#efe6cd] px-6 pb-6 pt-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#7a1f1f]">
          You&apos;re invited
        </p>
        <CardArt
          design={invite.design}
          className="mx-auto mt-4 h-52 w-52 rounded-2xl shadow-md ring-4 ring-[#c9a227]/50"
        />
        <span className="sr-only">{DESIGN_LABELS[invite.design]} card</span>
        <p className="mt-5 text-sm text-[#4a5748]">
          For{" "}
          <span className="font-semibold text-[#1a3a2a]">
            {invite.recipient_name}
          </span>
          {invite.host_name ? (
            <>
              , from{" "}
              <span className="font-semibold text-[#1a3a2a]">
                {invite.host_name}
              </span>
            </>
          ) : null}
        </p>
      </div>

      <div className="px-6 pb-8 pt-6">
        <h1 className="text-balance text-center font-serif text-3xl leading-snug text-[#1a3a2a]">
          {invite.greeting}
        </h1>
        <div className="mx-auto my-5 h-px w-24 bg-[#c9a227]" />

        <div className="rounded-2xl bg-[#efe6cd] px-4 py-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7a1f1f]">
            When
          </p>
          <p className="mt-1 font-serif text-2xl leading-snug text-[#1a3a2a]">
            {whenLabel}
          </p>
        </div>

        <dl className="mt-2 divide-y divide-[#c5b89a]/60 text-[#1a3a2a]">
          <div className="py-3">
            <dt className="text-xs uppercase tracking-wide text-[#4a5748]">
              Where
            </dt>
            <dd className="whitespace-pre-wrap font-medium">
              {invite.party_address}
            </dd>
          </div>
          {invite.special_instructions && (
            <div className="py-3">
              <dt className="text-xs uppercase tracking-wide text-[#4a5748]">
                Good to know
              </dt>
              <dd className="whitespace-pre-wrap">
                {invite.special_instructions}
              </dd>
            </div>
          )}
        </dl>

        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[#c5b89a]/60 pt-4 text-sm text-[#4a5748]">
          <span>Your response:</span>
          <StatusBadge status={invite.rsvp_status} />
        </div>

        <RsvpForm
          token={token}
          initialStatus={invite.rsvp_status}
          initialNote={invite.rsvp_note}
        />
      </div>
    </article>
  );
}
