import { Icon } from "@/components/icons";
import { momentTimeLabel, type Moment } from "@/lib/moments";

/** v6.9 party day on the card page: the moments people are dropping in for, and the laptop tip. */
export function MomentsToday({ moments, pickers }: { moments: Moment[]; pickers: Record<string, string[]> }) {
  const list = moments.filter((m) => m.at || (pickers[m.key]?.length ?? 0) > 0);
  return (
    <div className="mt-3 rounded-2xl bg-frost/10 px-4 py-3 text-sm text-pine ring-1 ring-frost/20" data-testid="moments-today">
      {list.length > 0 && (
        <>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-frost uppercase">Dropping in today</p>
          <ul className="mt-1.5 grid gap-1">
            {list.map((m) => {
              const who = pickers[m.key] ?? [];
              return (
                <li key={m.key} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-semibold">{m.label}</span>
                  {momentTimeLabel(m) && <span className="text-xs text-muted">{momentTimeLabel(m)}</span>}
                  <span className="text-xs text-muted">{who.length ? who.join(", ") : "Nobody yet"}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className={"flex items-start gap-2 " + (list.length ? "mt-2" : "")}>
        <Icon name="video" className="mt-0.5 h-4 w-4 shrink-0 text-frost" />
        Leave a laptop or tablet open in the room so people can drop in, say hi, and leave.
      </p>
    </div>
  );
}
