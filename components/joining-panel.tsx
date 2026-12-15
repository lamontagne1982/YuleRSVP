import Link from "next/link";
import { convertJoining, undoJoining } from "@/app/cards/[id]/gift-actions";
import { ActionForm } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { JOIN_KEYS, joinHintFor, joinLabelFor } from "@/lib/joining";
import type { InviteType, JoinKey, RsvpStatus } from "@/lib/types";

type GuestLite = { invite_type_id: string | null; status: RsvpStatus };

/**
 * v6.6: "How your guests can join". One plain choice per guest
 * (In person / Online / Either) with how many are on each.
 */
export function JoiningPanel({
  cardId,
  types,
  guests,
  undoSince,
  gathering,
  kind,
}: {
  cardId: string;
  types: InviteType[];
  guests: GuestLite[];
  /** Set when this card was switched from custom groups and can still be undone. */
  undoSince: string | null;
  /** v6.21: a Gathering calls the video choice "Drop in by video or phone". */
  gathering?: boolean;
  /** v6.22: the party kind's gift wording for the hints. */
  kind?: { giftWord?: string; noExchange?: boolean };
}) {
  const defaultId = types.find((t) => t.is_default)?.id ?? types[0]?.id;
  const keyOf = new Map(types.map((t) => [t.id, t.system_key as JoinKey]));
  const rows = JOIN_KEYS.filter((key) => types.some((t) => t.system_key === key)).map((key) => {
    const type = types.find((t) => t.system_key === key);
    const mine = guests.filter((g) => keyOf.get(g.invite_type_id ?? defaultId ?? "") === key);
    return {
      key,
      note: type?.guest_note ?? null,
      isDefault: Boolean(type?.is_default),
      invited: mine.length,
      coming: mine.filter((g) => g.status === "accepted").length,
    };
  });

  return (
    <section className="surface min-w-0 p-4 sm:p-6" aria-labelledby="joining-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="joining-heading" className="flex items-center gap-2 font-display text-xl font-semibold">
          <Icon name="users" className="h-5 w-5 text-berry" />
          How your guests can join
        </h2>
        <Link href={`/cards/${cardId}/edit#joining`} className="text-sm font-semibold text-berry hover:underline">
          Edit notes
        </Link>
      </div>
      <p className="mt-1 text-sm text-muted">
        Each guest has one choice. Change it next to their name in the guest list. Guests who drop in by video or phone never see the address. {kind?.noExchange ? "Drop in, no pressure is the gentlest choice." : "Drop in, no pressure means no gifts at all; Online only can still do " + (kind?.giftWord && kind.giftWord !== "Secret Santa" ? "the gift exchange" : "Secret Santa") + " from afar."}
      </p>
      <ul className="mt-4 divide-y divide-line/40 rounded-2xl ring-1 ring-line/60">
        {rows.map((r) => (
          <li key={r.key} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="font-semibold text-pine">
                {joinLabelFor(r.key, gathering ?? true)}
                {r.isDefault && <span className="ml-2 text-xs font-normal text-muted">(new guests start here)</span>}
              </p>
              <p className="text-xs text-muted">{joinHintFor(r.key, gathering ?? true, kind)}</p>
              {r.note && <p className="mt-1 text-sm whitespace-pre-wrap text-pine/80">&ldquo;{r.note}&rdquo;</p>}
            </div>
            <p className="text-right text-sm">
              <span className="font-display text-2xl font-semibold text-pine">{r.invited}</span>
              <span className="block text-xs text-muted">{r.coming} coming</span>
            </p>
          </li>
        ))}
      </ul>
      {undoSince && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cream-50 px-4 py-3 text-sm text-muted">
          <span>You switched from your own guest groups. You can switch back for 30 days.</span>
          <ActionForm
            action={undoJoining}
            fields={{ card_id: cardId }}
            className="btn btn-outline btn-sm"
            pendingLabel="Switching back…"
            confirm="Switch back to your own guest groups? Each guest goes back to the group they were in."
          >
            Switch back
          </ActionForm>
        </div>
      )}
    </section>
  );
}

/** Shown under the older invite-types panel on cards with custom groups. */
export function JoiningSwitchOffer({ cardId }: { cardId: string }) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gold/10 px-4 py-3 text-sm text-pine">
      <span>New: a simpler setup where each guest is just In person, Online or Either. Your guests keep what they can see.</span>
      <ActionForm
        action={convertJoining}
        fields={{ card_id: cardId }}
        className="btn btn-outline btn-sm"
        pendingLabel="Switching…"
        confirm="Switch to In person / Online / Either? Each guest gets the closest choice, and you can switch back for 30 days."
      >
        Use the simpler setup
      </ActionForm>
    </div>
  );
}
