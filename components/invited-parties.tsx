import Link from "next/link";
import { FoundCard } from "@/components/find-invitation";
import type { FoundInvitation } from "@/lib/find-invitation";

/**
 * v6.20 dashboard: "Parties you're invited to". Only the guest's own invitation for each
 * party (their link, their reply, the phone line). Never host controls or other guests.
 */
export function InvitedParties({ items, verified, email }: { items: FoundInvitation[]; verified: boolean; email: string | null }) {
  const upcoming = items.filter((i) => !i.past);
  const earlier = items.length - upcoming.length;
  if (!verified || upcoming.length === 0) return null;
  return (
    <section className="mt-10" id="invited" data-testid="invited-parties" aria-labelledby="invited-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="invited-title" className="font-display text-2xl font-semibold">Parties you&apos;re invited to</h2>
          <p className="mt-1 text-sm text-muted">
            Invitations other hosts sent to {email ? <span className="font-semibold text-pine">{email}</span> : "you"}. Open yours to reply or join.
          </p>
        </div>
        {earlier > 0 && (
          <Link href="/invitations" className="text-sm font-semibold text-berry hover:underline">
            See earlier ones too
          </Link>
        )}
      </div>
      <ul className="grid gap-4 lg:grid-cols-2">
        {upcoming.slice(0, 6).map((item) => (
          <li key={item.inviteUrl}>
            <FoundCard item={item} />
          </li>
        ))}
      </ul>
      {upcoming.length > 6 && (
        <Link href="/invitations" className="mt-4 inline-block text-sm font-semibold text-berry hover:underline">
          See all {upcoming.length} invitations
        </Link>
      )}
    </section>
  );
}
