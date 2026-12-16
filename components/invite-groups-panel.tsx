import Link from "next/link";
import { Icon } from "@/components/icons";
import { typeBadges, typeWarning, type CardOffers } from "@/lib/invite-types";
import { attendanceFrom } from "@/lib/rsvp";
import type { AttendMode, InviteType, RsvpStatus } from "@/lib/types";

type GuestLite = { invite_type_id: string | null; status: RsvpStatus; mode: AttendMode | null; mismatch: boolean };

/** Who gets what: each invite type with its capabilities and headcounts. */
export function InviteGroupsPanel({
  cardId,
  types,
  guests,
  offers,
  santaWord = "Secret Santa",
}: {
  cardId: string;
  types: InviteType[];
  guests: GuestLite[];
  offers: CardOffers;
  santaWord?: string;
}) {
  if (types.length === 0) return null;
  const defaultId = types.find((t) => t.is_default)?.id ?? types[0].id;
  const rows = types.map((t) => {
    const mine = guests.filter((g) => (g.invite_type_id ?? defaultId) === t.id);
    const count = (a: string) => mine.filter((g) => attendanceFrom(g.status, g.mode) === a).length;
    return {
      t,
      total: mine.length,
      inPerson: count("in_person"),
      virtual: count("virtual"),
      maybe: count("tentative"),
      declined: count("declined"),
      pending: count("pending"),
      mismatch: mine.filter((g) => g.mismatch).length,
      badges: typeBadges(t, offers, santaWord),
      warning: typeWarning(t, offers),
    };
  });

  return (
    <section className="surface min-w-0 p-4 sm:p-6" aria-labelledby="groups-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="groups-heading" className="flex items-center gap-2 font-display text-xl font-semibold">
          <Icon name="users" className="h-5 w-5 text-berry" />
          Who&apos;s invited to what
        </h2>
        <Link href={`/cards/${cardId}/edit#invite-types`} className="text-sm font-semibold text-berry hover:underline">
          Edit invite types
        </Link>
      </div>
      <p className="mt-1 text-sm text-muted">
        Each guest&apos;s link only shows what their invitation includes. The address is never sent to guests whose type can&apos;t see it.
      </p>
      <div className="mt-4 sm:overflow-x-auto">
        <table className="w-full text-sm sm:min-w-[36rem] max-sm:[&_thead]:hidden max-sm:[&_tr]:grid max-sm:[&_tr]:grid-cols-2 max-sm:[&_tr]:gap-x-3 max-sm:[&_tr]:border-b max-sm:[&_tr]:border-line/40 max-sm:[&_tr]:py-2 max-sm:[&_td]:py-1 max-sm:[&_td:first-child]:col-span-2">
          <thead>
            <tr className="border-b border-line/50 text-left text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">
              <th className="py-2 pr-3 font-semibold">Invite type</th>
              <th className="px-2 py-2 text-right font-semibold">Invited</th>
              <th className="px-2 py-2 text-right font-semibold">In person</th>
              <th className="px-2 py-2 text-right font-semibold">By video or phone</th>
              <th className="px-2 py-2 text-right font-semibold">Maybe</th>
              <th className="px-2 py-2 text-right font-semibold">No</th>
              <th className="py-2 pl-2 text-right font-semibold">Waiting</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/40">
            {rows.map((r) => (
              <tr key={r.t.id} className="align-top">
                <td className="py-3 pr-3">
                  <p className="font-semibold text-pine">
                    {santaWord === "Secret Santa" ? r.t.name : r.t.name.replace(/Secret Santa/g, "gift exchange")}
                    {r.t.is_default && <span className="ml-2 text-[11px] font-normal text-muted">default</span>}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-1">
                    {r.badges.map((b) => (
                      <span key={b} className="rounded-full bg-cream-50 px-2 py-0.5 text-[11px] font-medium text-muted ring-1 ring-line/60">
                        {b}
                      </span>
                    ))}
                  </p>
                  {r.warning && (
                    <p role="note" className="mt-1.5 flex items-start gap-1.5 text-xs text-berry">
                      <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {r.warning}
                    </p>
                  )}
                  {r.mismatch > 0 && (
                    <p className="mt-1.5 text-xs text-gold-900">
                      {r.mismatch} {r.mismatch === 1 ? "reply doesn't" : "replies don't"} match this type anymore. Their link asks them to update it.
                    </p>
                  )}
                </td>
                <td className="px-2 py-3 text-right font-display text-lg tabular-nums">{r.total}</td>
                <td className="px-2 py-3 text-right tabular-nums text-pine">{r.inPerson}</td>
                <td className="px-2 py-3 text-right tabular-nums text-frost">{r.virtual}</td>
                <td className="px-2 py-3 text-right tabular-nums">{r.maybe}</td>
                <td className="px-2 py-3 text-right tabular-nums text-berry">{r.declined}</td>
                <td className="py-3 pl-2 text-right tabular-nums text-muted">{r.pending}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
