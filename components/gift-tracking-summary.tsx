import { CARRIER_NAMES, type Carrier } from "@/lib/tracking";

export type TrackingSummary = {
  givers: number;
  bought: number;
  tracking: number;
  can_see_names: boolean;
  items: { giver: string; carrier: Carrier | null; url: string; added_at: string }[];
};

/**
 * v6.24: for the host. How many gifts are bought and how many are on their way with tracking. Who sent
 * which gift shows only if the host already chose to see the matches, and never who a gift is for.
 */
export function GiftTrackingSummary({ s }: { s: TrackingSummary }) {
  return (
    <div className="mt-3 rounded-2xl bg-white/70 px-4 py-3 text-sm ring-1 ring-line/60" data-testid="gift-tracking-summary">
      <p className="font-semibold text-pine">
        {s.bought} of {s.givers} gifts bought · {s.tracking} on {s.tracking === 1 ? "its" : "their"} way with tracking
      </p>
      {s.can_see_names && s.items.length > 0 ? (
        <ul className="mt-2 grid gap-1">
          {s.items.map((i, n) => (
            <li key={n} className="flex flex-wrap items-center gap-2">
              <span>{i.giver}</span>
              <span className="text-muted">{i.carrier ? CARRIER_NAMES[i.carrier] : ""}</span>
              <a href={i.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-berry hover:underline">
                See where it is
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-muted">Guests add tracking from their own invitation. The person getting a gift never sees tracking or who sent it.</p>
      )}
    </div>
  );
}
