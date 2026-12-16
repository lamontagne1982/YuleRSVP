import Link from "next/link";
import { CardArt } from "@/components/card-art";
import { Icon } from "@/components/icons";
import { RsvpBar } from "@/components/rsvp-bar";
import { WhenText } from "@/components/when-text";
import { tallies, type CardListRow } from "@/lib/rsvp";

export function CardList({ cards }: { cards: CardListRow[] }) {
  if (cards.length === 0) {
    return (
      <div className="surface flex flex-col items-center px-6 py-14 text-center">
        <div className="flex -space-x-6">
          <CardArt design="snowman" className="h-24 w-24 -rotate-6 rounded-2xl shadow-card ring-4 ring-white" />
          <CardArt design="christmas_tree" className="h-24 w-24 rotate-6 rounded-2xl shadow-card ring-4 ring-white" />
        </div>
        <h2 className="mt-6 font-display text-2xl font-semibold">No invitations yet</h2>
        <p className="mt-2 max-w-sm text-muted">
          Create your first card. You can add guests now or later.
        </p>
        <Link href="/cards/new" className="btn btn-primary mt-6">
          <Icon name="plus" className="h-4 w-4" />
          Create a card
        </Link>
      </div>
    );
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {cards.map((card) => {
        const counts = tallies(card.invitations);
        const replied = counts.total - counts.pending;
        return (
          <li key={card.id}>
            <Link
              href={`/cards/${card.id}`}
              className="group surface flex h-full gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-lift"
            >
              <CardArt design={card.design} className="h-24 w-24 shrink-0 rounded-xl" />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="truncate font-display text-xl font-semibold">{card.title}</h3>
                  <Icon
                    name="chevronRight"
                    className="mt-1 h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-berry"
                  />
                </div>
                <p className="mt-0.5 flex items-start gap-1.5 text-sm text-muted">
                  <Icon name="calendar" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <WhenText date={card.party_date} time={card.party_time} />
                </p>
                <div className="mt-auto pt-3">
                  <RsvpBar counts={counts} />
                  <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-xs text-muted">
                    <span>
                      {counts.total === 0
                        ? "No guests yet. Add guests"
                        : `${replied} of ${counts.total} replied`}
                    </span>
                    {counts.total > 0 && (
                      <span data-testid="card-list-coming">
                        {(card as { party_kind?: string | null }).party_kind === "online"
                          ? `${counts.accepted} coming`
                          : counts.virtual > 0
                            ? `${counts.in_person} in person · ${counts.virtual} dropping in`
                            : `${counts.accepted} coming`}
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
