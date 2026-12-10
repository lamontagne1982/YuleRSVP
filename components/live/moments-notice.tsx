import { Icon } from "@/components/icons";
import { joinAroundLine, momentTimeLabel, type Moment } from "@/lib/moments";

/**
 * v6.9: shown before joining the video room. Today's drop-in moments (who's coming for
 * each, for the host), the phone line when dial-in is set up, and for the host the tip
 * to leave a laptop or tablet open in the room.
 */
export function MomentsNotice({
  moments,
  counts,
  mine = [],
  phone,
  host = false,
  zone = null,
}: {
  /** v6.16: "New York time". */
  zone?: string | null;
  moments: Moment[];
  /** Host only: how many people picked each moment. */
  counts?: Record<string, number>;
  /** Guest only: the moments they picked. */
  mine?: string[];
  phone: { display: string; number: string; code: string } | null;
  host?: boolean;
}) {
  const list = host ? moments.filter((m) => m.at || (counts?.[m.key] ?? 0) > 0) : moments.filter((m) => mine.includes(m.key) || m.at);
  if (list.length === 0 && !phone && !host) return null;
  const around = host ? null : joinAroundLine(moments, mine);
  return (
    <div className="mt-4 grid gap-3 text-left" data-testid="moments-notice">
      {list.length > 0 && (
        <div className="rounded-2xl bg-white/[0.06] px-4 py-3 ring-1 ring-gold/25">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-gold-300 uppercase">
            Moments today{zone ? <span className="font-normal tracking-normal normal-case text-cream/60"> · {zone}</span> : null}
          </p>
          <ul className="mt-1.5 grid gap-1 text-sm text-cream">
            {list.map((m) => (
              <li key={m.key} className="flex items-baseline justify-between gap-3">
                <span className={mine.includes(m.key) ? "font-semibold" : ""}>
                  {m.label}
                  {mine.includes(m.key) ? " (you)" : ""}
                </span>
                <span className="shrink-0 text-xs text-cream/65">
                  {[momentTimeLabel(m), host && counts?.[m.key] ? counts[m.key] + (counts[m.key] === 1 ? " dropping in" : " dropping in") : null].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
          {around && (
            <p className="mt-2 text-sm font-semibold text-gold-300" data-testid="join-around">
              {around}
            </p>
          )}
        </div>
      )}
      {host && (
        <p className="flex items-start gap-2 text-sm text-cream/80">
          <Icon name="video" className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
          Leave a laptop or tablet open in the room so people can drop in, say hi, and leave.
        </p>
      )}
      {phone && (
        <p className="flex items-start gap-2 text-sm text-cream/80" data-testid="dialin-line">
          <Icon name="phone" className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
          <span>
            {host ? "Hosting from your phone too? Call " : "Prefer the phone? Call "}<a className="font-semibold text-gold-300 underline" href={"tel:" + phone.number}>{phone.display}</a> and enter{" "}
            <strong className="font-semibold">{phone.code}</strong>.
          </span>
        </p>
      )}
    </div>
  );
}
