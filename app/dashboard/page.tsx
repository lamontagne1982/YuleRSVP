import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CardList } from "@/components/card-list";
import { HostShell } from "@/components/host-shell";
import { Icon, type IconName } from "@/components/icons";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import { listCardsWithTallies } from "@/lib/queries";
import { tallies } from "@/lib/rsvp";
import type { Profile } from "@/lib/types";
import { suggestUsername } from "@/lib/username";
import { FlashToast } from "@/components/flash-toast";
import { HostTour } from "@/components/host-tour";
import { TourPrompt } from "@/components/tour-prompt";
import { lengthLabel, tourLength } from "@/lib/tour/length";
import { sendAnInvitation } from "@/lib/tour/tours/send-an-invitation";
import { UsernamePrompt } from "./username-prompt";
import { HostNameForm } from "@/components/host-name-form";
import { resolveHostName, nameLaterActive } from "@/lib/host-name";
import { ActivityFeed } from "@/components/activity-feed";
import { ShareRequests } from "@/components/share-requests";
import { loadActivity } from "@/lib/activity";
import { InvitedParties } from "@/components/invited-parties";
import { CohostedParties, type CohostedParty } from "@/components/cohosted-parties";
import { loadMyInvitations } from "@/lib/my-invitations-server";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage({ searchParams }: { searchParams: Promise<{ notice?: string | string[]; tour?: string }> }) {
  return (
    <Suspense fallback={<PageFallback label="Loading your invitations…" />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({ searchParams }: { searchParams: Promise<{ notice?: string | string[]; tour?: string }> }) {
  const { notice, tour } = await searchParams;
  const { supabase, email } = await requireUser();
  // v6.24: a new co-host who just confirmed their email goes straight to the party they were invited to (once).
  const landing = await supabase.rpc("cohost_fresh_landing");
  if (!landing.error && typeof landing.data === "string" && landing.data) redirect("/cards/" + landing.data + "?notice=cohost_welcome");

  const [{ data: profile }, { cards, error }, contactsRes, activity, promptRes, invited] = await Promise.all([
    supabase.from("profiles").select("*").maybeSingle<Profile>(),
    listCardsWithTallies(supabase),
    supabase.from("contacts").select("id", { count: "exact", head: true }),
    loadActivity(supabase, { limit: 12 }),
    // v6.12 (015): the optional full-tour prompt, until dismissed or started. Off on an older database.
    supabase.rpc("tour_prompt_state"),
    // v6.20 (017): parties other hosts invited this account to (its confirmed email or phone).
    loadMyInvitations(supabase),
  ]);
  // v6.21 (018): parties this account helps host as a co-host. Empty before migration 018.
  const cohostedRes = await supabase.rpc("my_cohosted_cards");
  const cohosted = cohostedRes.error ? [] : ((cohostedRes.data ?? []) as CohostedParty[]);

  const offerTour = !promptRes.error && promptRes.data === true && tour !== "1";

  const host = resolveHostName({ firstName: profile?.first_name, lastName: profile?.last_name, displayName: profile?.display_name, username: profile?.username, email });
  const contactCount = contactsRes.count ?? 0;
  // Only once migration 003 has added usernames, and only until they choose one or say "Not now".
  // First-run tour once migration 004 adds tutorial_done_at (or when replayed from Account).
  // v6.6: "Later" hides the name prompt here for 14 days (sending still asks).
  const laterAt = profile != null && "name_prompt_later_at" in profile ? (profile as { name_prompt_later_at?: string | null }).name_prompt_later_at : null;
  const nameLaterRecent = nameLaterActive(laterAt);
  // v6.12: the full-tour prompt replaces the first-run checklist tour on the first visit (one prompt, never both).
  const showTour = tour === "1" || (!offerTour && profile != null && "tutorial_done_at" in profile && !profile.tutorial_done_at);
  const askForUsername =
    profile != null && "username" in profile && !profile.username && !profile.username_prompt_dismissed_at;
  const overall = tallies(cards.flatMap((card) => card.invitations ?? []));
  const replied = overall.total - overall.pending;
  const firstCardHref = cards[0] ? `/cards/${cards[0].id}` : "/cards/new";

  const steps = [
    {
      done: contactCount > 0,
      title: "Add your guests",
      body: "Save names with an email or phone so you can share in a tap.",
      href: "/contacts",
      cta: "Add contacts",
    },
    {
      done: cards.length > 0,
      title: "Design your first card",
      body: "Choose an occasion, one of 24 designs and how it opens, then add your party details.",
      href: "/cards/new",
      cta: "Create a card",
    },
    {
      done: overall.total > 0,
      title: "Put guests on the card",
      body: "Each guest gets their own private reply link.",
      href: `${firstCardHref}#add-guests`,
      cta: "Add guests",
    },
    {
      done: replied > 0,
      title: "Share links and collect replies",
      body: "Use Email, Text or Copy on the card page. Replies show up here.",
      href: firstCardHref,
      cta: "Share links",
    },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  const nextStep = steps.findIndex((step) => !step.done);
  const allDone = doneCount === steps.length;

  const stats: { label: string; value: number; icon: IconName; tone: string }[] = [
    { label: "Guests invited", value: overall.total, icon: "users", tone: "bg-pine text-gold-300" },
    { label: "Coming in person", value: overall.in_person, icon: "pin", tone: "bg-pine-600 text-cream" },
    { label: "By video or phone", value: overall.virtual, icon: "video", tone: "bg-frost text-cream" },
    { label: "Awaiting reply", value: overall.pending, icon: "clock", tone: "bg-parchment text-pine" },
  ];

  return (
    <HostShell
      eyebrow="Dashboard"
      title={host.neutral ? "Welcome back" : `Welcome back, ${host.first}`}
      subtitle="Here's how your invitations are doing."
      actions={
        <Link href="/cards/new" className="btn btn-primary">
          <Icon name="plus" className="h-4 w-4" />
          New card
        </Link>
      }
    >
      {notice === "welcome" && <FlashToast message="You're all set. Welcome to YuleRSVP!" tone="success" />}
      {offerTour && <TourPrompt length={lengthLabel(tourLength(sendAnInvitation).seconds)} />}
      {showTour && <HostTour initiallyOpen />}
      {host.neutral && !showTour && !nameLaterRecent && (
        <div className="mb-6">
          <HostNameForm allowLater />
        </div>
      )}
      {askForUsername && !showTour && !host.neutral && <UsernamePrompt suggestion={suggestUsername(profile?.display_name || email || "")} />}
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="surface flex items-center gap-4 p-5">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.tone}`}>
              <Icon name={stat.icon} className="h-5 w-5" strokeWidth={2.2} />
            </span>
            <div>
              <dd className="font-display text-3xl leading-none font-semibold">{stat.value}</dd>
              <dt className="mt-1 text-sm text-muted">{stat.label}</dt>
            </div>
          </div>
        ))}
      </dl>

      {activity.requests.length > 0 && (
        <section className="mt-8" id="requests">
          <ShareRequests requests={activity.requests} showCard />
        </section>
      )}

      {!allDone && (
        <section className="surface mt-8 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/50 bg-cream-50 px-6 py-4">
            <div>
              <h2 className="font-display text-xl font-semibold">Get your party ready</h2>
              <p className="text-sm text-muted">
                {doneCount} of {steps.length} done
              </p>
            </div>
            <div className="h-2 w-40 overflow-hidden rounded-full bg-line/30">
              <div
                className="h-full rounded-full bg-gold"
                style={{ width: `${(doneCount / steps.length) * 100}%` }}
              />
            </div>
          </div>
          <ol className="divide-y divide-line/40">
            {steps.map((step, index) => (
              <li key={step.title} className="flex flex-wrap items-center gap-4 px-6 py-4">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                    step.done
                      ? "bg-pine-600 text-cream"
                      : index === nextStep
                        ? "border-2 border-berry text-berry"
                        : "border-2 border-line text-muted"
                  }`}
                >
                  {step.done ? <Icon name="check" className="h-4 w-4" strokeWidth={2.6} /> : index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`font-semibold ${step.done ? "text-muted line-through decoration-line" : ""}`}>
                    {step.title}
                  </p>
                  <p className="text-sm text-muted">{step.body}</p>
                </div>
                {index === nextStep && (
                  <Link href={step.href} className="btn btn-sm btn-primary">
                    {step.cta}
                    <Icon name="arrowRight" className="h-3.5 w-3.5" />
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {cards.length === 0 && <InvitedParties items={invited.items} verified={invited.verified} email={email ?? null} />}

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold">Your cards</h2>
          {cards.length > 0 && (
            <Link href="/cards" className="text-sm font-semibold text-berry hover:underline">
              View all
            </Link>
          )}
        </div>
        {error ? (
          <p className="rounded-xl bg-berry/10 px-4 py-3 text-sm text-berry">
            Could not load your cards: {error.message}
          </p>
        ) : (
          <CardList cards={cards} />
        )}
      </section>

      <CohostedParties items={cohosted} />

      {cards.length > 0 && <InvitedParties items={invited.items} verified={invited.verified} email={email ?? null} />}

      {activity.items.length > 0 && (
        <section className="surface mt-10 p-5 sm:p-6" id="activity">
          <h2 className="font-display text-2xl font-semibold">Recent activity</h2>
          <p className="mt-1 text-sm text-muted">Emails, texts, RSVPs and invite-link visits across your cards.</p>
          <div className="mt-3">
            <ActivityFeed items={activity.items} showCard />
          </div>
        </section>
      )}
    </HostShell>
  );
}
