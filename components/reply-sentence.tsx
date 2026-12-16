import Link from "next/link";
import type { GuestShow } from "@/lib/guest-filter";

/**
 * v6.21: one sentence instead of the big Replies dashboard:
 * "5 coming in person, 2 joining online, 3 can't make it, 18 haven't answered".
 * Each part is a link that shows just those guests in the guest list.
 * v6.24: the link scrolls down to the list (it used to stay put, so nothing visible changed).
 */
export type ReplyPart = { show: GuestShow; count: number; words: string };

export function ReplySentence({ parts, total, replied, basePath }: { parts: ReplyPart[]; total: number; replied: number; basePath: string }) {
  if (total === 0) {
    return (
      <p className="text-sm text-muted" data-testid="reply-sentence">
        No guests yet. Add guests below, then share the invite link.
      </p>
    );
  }
  const shown = parts.filter((p) => p.count > 0 || p.show !== "maybe");
  return (
    <div data-testid="reply-sentence">
      <p className="font-display text-xl leading-snug text-pine sm:text-2xl">
        {shown.map((p, i) => (
          <span key={p.show}>
            {i > 0 && <span className="text-muted">{i === shown.length - 1 ? (shown.length > 2 ? ", and " : " and ") : ", "}</span>}
            <Link
              href={basePath + "?show=" + p.show + "#guests"}
              data-testid={"reply-part-" + p.show}
              className="rounded-md underline decoration-gold decoration-2 underline-offset-4 hover:text-berry"
            >
              <strong className="font-semibold">{p.count}</strong> {p.words}
            </Link>
          </span>
        ))}
        <span className="text-muted">.</span>
      </p>
      <p className="mt-1 text-xs text-muted">
        {replied} of {total} {total === 1 ? "guest has" : "guests have"} replied. Tap a number to see those guests.
      </p>
    </div>
  );
}
