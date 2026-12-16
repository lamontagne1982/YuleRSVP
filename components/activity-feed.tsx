import Link from "next/link";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/local-time";
import type { ActivityItem, ActivityKind } from "@/lib/activity";

const ICON: Record<ActivityKind, { name: "mail" | "alert" | "message" | "check" | "link" | "eye" | "hand" | "gift"; tone: string; tag: string }> = {
  email: { name: "mail", tone: "text-pine", tag: "Email" },
  email_failed: { name: "alert", tone: "text-berry", tag: "Email" },
  text: { name: "message", tone: "text-pine", tag: "Text" },
  text_failed: { name: "alert", tone: "text-berry", tag: "Text" },
  rsvp: { name: "check", tone: "text-pine", tag: "Reply" },
  link_open: { name: "eye", tone: "text-muted", tag: "Invite link" },
  link_match: { name: "link", tone: "text-pine", tag: "Invite link" },
  link_rsvp: { name: "check", tone: "text-pine", tag: "Invite link" },
  link_request: { name: "hand", tone: "text-berry", tag: "Invite link" },
  gift: { name: "gift", tone: "text-berry", tag: "Gift exchange" },
};

/** v6.4: emails, texts, RSVPs and invite-link activity in one list. */
export function ActivityFeed({ items, showCard = false, empty = "Nothing yet. Activity shows up here once invitations go out." }: { items: ActivityItem[]; showCard?: boolean; empty?: string }) {
  if (items.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-line/60" data-testid="activity-feed">
      {items.map((it) => {
        const ic = ICON[it.kind];
        return (
          <li key={it.id} className="flex items-start gap-3 py-2.5">
            <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-parchment ${ic.tone}`}>
              <Icon name={ic.name} className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm break-words">{it.text}</p>
              <p className="text-xs text-muted">
                {ic.tag} · <LocalTime iso={it.at} />
                {showCard && it.cardTitle && (
                  <>
                    {" · "}
                    <Link href={`/cards/${it.cardId}#activity`} className="font-semibold text-berry hover:underline">{it.cardTitle}</Link>
                  </>
                )}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
