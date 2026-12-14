import Link from "next/link";
import { Icon } from "@/components/icons";

export type CohostedParty = { id: string; title: string; party_date: string | null; party_time: string | null; party_kind: string | null; host_name: string | null };

/** v6.21 dashboard: "Parties you help host". Only the parties this person was made a co-host of. */
export function CohostedParties({ items }: { items: CohostedParty[] }) {
  if (items.length === 0) return null;
  return (
    <section className="mt-10" aria-labelledby="cohosted-title" data-testid="cohosted-parties">
      <h2 id="cohosted-title" className="mb-4 font-display text-2xl font-semibold">Parties you help host</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((c) => (
          <li key={c.id}>
            <Link href={"/cards/" + c.id} className="surface flex items-center justify-between gap-3 p-4 hover:ring-pine/30">
              <span className="min-w-0">
                <span className="block truncate font-display text-lg font-semibold text-pine">{c.title}</span>
                <span className="block text-sm text-muted">
                  {c.host_name ? "Hosted by " + c.host_name + ". " : ""}
                  {c.party_kind === "online" ? "Online Party" : "Gathering"}
                  {c.party_date ? ". " + new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(c.party_date + "T12:00:00Z")) : ""}
                </span>
              </span>
              <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
