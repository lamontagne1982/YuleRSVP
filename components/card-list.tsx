import Link from "next/link";
import { CardArt } from "@/components/card-art";
import { formatPartyWhen } from "@/lib/format";
import { DESIGN_LABELS, tallies, type CardListRow } from "@/lib/rsvp";

export function CardList({ cards }: { cards: CardListRow[] }) {
  if (cards.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#c5b89a] bg-white/60 p-8 text-center">
        <h2 className="font-serif text-2xl">No invitations yet</h2>
        <p className="mt-2 text-sm text-[#4a5748]">
          Add a few contacts, then create a Snowman or Christmas Tree card to
          send.
        </p>
        <Link
          href="/cards/new"
          className="mt-4 inline-block rounded-lg bg-[#7a1f1f] px-4 py-2 text-sm font-medium text-[#f7f1e3] hover:bg-[#5c1616]"
        >
          Create your first card
        </Link>
      </div>
    );
  }

  return (
    <ul className="space-y-4">
      {cards.map((card) => {
        const counts = tallies(card.invitations);
        return (
          <li key={card.id}>
            <Link
              href={`/cards/${card.id}`}
              className="flex gap-4 rounded-2xl border border-[#c5b89a] bg-white p-4 shadow-sm transition hover:border-[#7a1f1f]/50 hover:shadow"
            >
              <CardArt
                design={card.design}
                className="h-20 w-20 shrink-0 rounded-xl"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-serif text-xl">{card.title}</h2>
                    <p className="text-sm text-[#4a5748]">
                      {formatPartyWhen(card.party_date, card.party_time)} ·{" "}
                      {DESIGN_LABELS[card.design]}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm text-[#4a5748]">
                    {counts.total} {counts.total === 1 ? "guest" : "guests"}
                  </p>
                </div>
                <dl className="mt-3 grid grid-cols-4 gap-2 text-sm">
                  {(
                    [
                      ["Accepted", counts.accepted],
                      ["Declined", counts.declined],
                      ["Tentative", counts.tentative],
                      ["Pending", counts.pending],
                    ] as const
                  ).map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-lg bg-[#1a3a2a]/10 px-2 py-1.5"
                    >
                      <dt className="text-[11px] text-[#4a5748]">{label}</dt>
                      <dd className="font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
