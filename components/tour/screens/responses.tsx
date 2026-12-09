"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { StatusBadge } from "@/components/status-badge";
import { WhenText } from "@/components/when-text";
import { MockHostHeader, MockPage, MockPageHead } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { guestReplies } from "@/lib/tour/helpers";
import type { TourReply } from "@/lib/tour/types";
import type { AttendMode, RsvpStatus } from "@/lib/types";

const BADGE: Record<TourReply, { status: RsvpStatus; mode: AttendMode | null }> = {
  coming: { status: "accepted", mode: "in_person" },
  declined: { status: "declined", mode: null },
  maybe: { status: "tentative", mode: null },
  pending: { status: "pending", mode: null },
};

/** First reply lands after FIRST_MS, then one every NEXT_MS. */
const FIRST_MS = 900;
const NEXT_MS = 1700;

/**
 * Scene 9: back on the card page (app/cards/[id]/page.tsx, "Guests"). The visitor's own
 * reply arrives first, then a couple of pretend replies, each badge updating gently.
 */
export function ResponsesScreen({ data }: ScreenProps) {
  const rows = guestReplies(data);
  const answered = rows.filter((r) => r.reply !== "pending").length;
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (shown >= answered) return;
    const id = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? FIRST_MS : NEXT_MS);
    return () => window.clearTimeout(id);
  }, [shown, answered]);

  // Each answered row's place in the arrival order (1, 2, 3...).
  const live = rows.map((r, i) => {
    const order = r.reply === "pending" ? 0 : rows.slice(0, i + 1).filter((x) => x.reply !== "pending").length;
    return { ...r, arrived: order > 0 && order <= shown };
  });
  const tally = (reply: TourReply) => live.filter((r) => (r.arrived ? r.reply : "pending") === reply).length;
  const tiles: { label: string; reply: TourReply; tone: string }[] = [
    { label: "Coming", reply: "coming", tone: "text-pine" },
    { label: "Can't make it", reply: "declined", tone: "text-berry" },
    { label: "Maybe", reply: "maybe", tone: "text-gold-900" },
    { label: "Waiting", reply: "pending", tone: "text-muted" },
  ];

  return (
    <div className="min-h-full bg-cream">
      <MockHostHeader email={data.email} active="Cards" />
      <MockPage>
        <MockPageHead
          eyebrow="Your card"
          title={data.title}
          subtitle={data.date ? <WhenText date={data.date} time={data.time || null} /> : undefined}
        />

        <dl className="mt-5 grid grid-cols-4 gap-2 @2xl:gap-3">
          {tiles.map((t) => (
            <div key={t.label} className="rounded-xl border border-line/50 bg-white px-2 py-2.5 text-center @2xl:px-3">
              <dd key={tally(t.reply)} className={`yt-pop font-display text-2xl leading-none font-semibold ${t.tone}`}>
                {tally(t.reply)}
              </dd>
              <dt className="mt-1 text-[11px] leading-tight text-muted @md:text-xs">{t.label}</dt>
            </div>
          ))}
        </dl>

        <section className="surface mt-5 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line/50 bg-cream-50 px-4 py-3 @2xl:px-5">
            <h3 className="font-display text-xl font-semibold">Guests</h3>
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-pine-600 opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-pine-600" />
              </span>
              Updates live
            </span>
          </div>
          <ul className="divide-y divide-line/40" data-tour="guest-list">
            {live.map((r) => {
              const badge = BADGE[r.arrived ? r.reply : "pending"];
              return (
                <li key={r.contact.id} className={`px-4 py-3.5 @2xl:px-5 ${r.arrived ? "yt-row-glow" : ""}`} data-testid="tour-guest-row">
                  <div className="flex min-w-0 items-start gap-3">
                    <Avatar name={r.contact.name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <p className="font-semibold leading-snug text-pine">{r.contact.name}</p>
                        <span key={`${r.contact.id}-${r.arrived}`} className={r.arrived ? "yt-pop" : ""}>
                          <StatusBadge status={badge.status} mode={badge.mode} />
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {r.arrived ? (r.simulated ? "Just now" : "Just now · that was you") : "No reply yet"}
                      </p>
                      {r.arrived && r.note && <p className="mt-1.5 text-sm text-pine/80 italic">&ldquo;{r.note}&rdquo;</p>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
          <Icon name="refresh" className="h-3.5 w-3.5" />
          If someone changes their answer, it updates here too.
        </p>
      </MockPage>
    </div>
  );
}
