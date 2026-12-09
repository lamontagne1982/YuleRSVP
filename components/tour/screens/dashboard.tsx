"use client";

import Link from "next/link";
import { CardArt } from "@/components/card-art";
import { Icon, type IconName } from "@/components/icons";
import { WhenText } from "@/components/when-text";
import { MockHostHeader, MockPage, MockPageHead } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { guestReplies, hostFirstName } from "@/lib/tour/helpers";

/**
 * Scene 3 (and the end of the tour): the dashboard from app/dashboard/page.tsx.
 * props.afterTour = true shows the card the visitor just sent, with its replies.
 */
export function DashboardScreen({ data, act, props }: ScreenProps) {
  const afterTour = props.afterTour === true;
  const name = hostFirstName(data.email);
  const replies = afterTour ? guestReplies(data) : [];
  const count = (r: string) => replies.filter((x) => x.reply === r).length;
  const stats: { label: string; value: number; icon: IconName; tone: string }[] = [
    { label: "Guests invited", value: replies.length, icon: "users", tone: "bg-pine text-gold-300" },
    { label: "Coming", value: count("coming"), icon: "pin", tone: "bg-pine-600 text-cream" },
    { label: "Maybe", value: count("maybe"), icon: "help", tone: "bg-gold text-pine-950" },
    { label: "Awaiting reply", value: count("pending"), icon: "clock", tone: "bg-parchment text-pine" },
  ];

  const newCard = afterTour ? (
    <Link href="/login" className="btn btn-primary">
      <Icon name="plus" className="h-4 w-4" />
      New card
    </Link>
  ) : (
    <button type="button" data-tour="new-card" onClick={() => act({ on: "click", target: "new-card" })} className="btn btn-primary">
      <Icon name="plus" className="h-4 w-4" />
      New card
    </button>
  );

  return (
    <div className="min-h-full bg-cream">
      <MockHostHeader email={data.email} active="Dashboard" />
      <MockPage>
        <MockPageHead
          eyebrow="Dashboard"
          title={name === "Your host" ? "Welcome" : `Welcome, ${name}`}
          subtitle={afterTour ? "Here's how your invitations are doing." : "Let's make your first invitation."}
          actions={newCard}
        />
        <dl className="mt-6 grid grid-cols-2 gap-3 @3xl:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="surface flex items-center gap-3 p-4">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${s.tone}`}>
                <Icon name={s.icon} className="h-5 w-5" strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <dd className="font-display text-2xl leading-none font-semibold">{s.value}</dd>
                <dt className="mt-1 text-xs leading-tight text-muted @md:text-sm">{s.label}</dt>
              </div>
            </div>
          ))}
        </dl>

        <section className="mt-8">
          <h3 className="mb-3 font-display text-xl font-semibold">Your cards</h3>
          {afterTour ? (
            <div className="surface flex items-center gap-4 p-4" data-testid="tour-dashboard-card">
              <CardArt design={data.design} className="h-16 w-16 shrink-0 rounded-xl ring-2 ring-white" />
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-semibold">{data.title}</p>
                <p className="text-sm text-muted">{data.date ? <WhenText date={data.date} time={data.time || null} /> : null}</p>
                <p className="mt-1 text-xs text-muted">
                  {count("coming")} coming · {count("declined")} can&apos;t make it · {count("maybe")} maybe
                  {count("pending") > 0 ? ` · ${count("pending")} waiting` : ""}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border-2 border-dashed border-line/70 bg-cream-50 px-5 py-8 text-center">
              <p className="font-semibold text-pine">No cards yet</p>
              <p className="mt-1 text-sm text-muted">Your first one takes about two minutes.</p>
            </div>
          )}
        </section>
      </MockPage>
    </div>
  );
}
