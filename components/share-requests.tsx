import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/local-time";
import { approveShareRequest, dismissShareRequest } from "@/app/cards/share-actions";
import type { ShareRequestRow } from "@/lib/activity";

function prettyPhone(p: string): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(p);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : p;
}

/** v6.4: pending "Ask to be added" requests from the shared invite link. */
export function ShareRequests({ requests, showCard = false }: { requests: ShareRequestRow[]; showCard?: boolean }) {
  if (requests.length === 0) return null;
  return (
    <div className="surface p-5 sm:p-6" data-testid="share-requests">
      <h3 className="flex items-center gap-2 font-display text-xl font-semibold">
        <Icon name="hand" className="h-5 w-5 text-berry" />
        Requests to join
        <span className="rounded-full bg-berry px-2 py-0.5 text-xs font-semibold text-cream">{requests.length}</span>
      </h3>
      <p className="mt-1 text-sm text-muted">
        These people opened your invite link but weren&apos;t on the guest list. Approve adds them as a guest (no texts
        unless they sign up themselves).
      </p>
      <ul className="mt-4 divide-y divide-line/60">
        {requests.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-semibold break-words">{r.name}</p>
              <p className="text-sm break-all text-muted">
                {[r.email, r.phone ? prettyPhone(r.phone) : null].filter(Boolean).join(" · ")}
                <span className="text-muted/70"> · <LocalTime iso={r.created_at} /></span>
              </p>
              {showCard && r.cards?.title && (
                <Link href={`/cards/${r.card_id}#activity`} className="text-xs font-semibold text-berry hover:underline">
                  {r.cards.title}
                </Link>
              )}
            </div>
            <div className="flex shrink-0 gap-2">
              <ActionForm action={approveShareRequest} fields={{ request_id: r.id, card_id: r.card_id }} className="btn btn-pine btn-sm" pendingLabel="Adding…">
                <Icon name="check" className="h-3.5 w-3.5" />
                Approve
              </ActionForm>
              <ActionForm action={dismissShareRequest} fields={{ request_id: r.id, card_id: r.card_id }} className="btn btn-outline btn-sm" pendingLabel="…">
                Dismiss
              </ActionForm>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
