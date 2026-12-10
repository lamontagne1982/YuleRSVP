import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageFallback } from "@/components/page-fallback";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { createClient } from "@/lib/supabase/server";
import { WhenText } from "@/components/when-text";

export const metadata: Metadata = { title: "Your invitations", robots: { index: false, follow: false } };

type Item = {
  token: string;
  title: string;
  party_date: string;
  party_time: string | null;
  timezone: string;
  host_name: string | null;
  status: string;
  attend_mode: string | null;
  online: boolean;
  today: boolean;
  past: boolean;
};

const STATUS: Record<string, string> = { accepted: "You're coming", tentative: "Maybe", declined: "Can't make it", pending: "Not replied yet" };

/**
 * v6.11 optional guest accounts: every invitation sent to your verified email, today's
 * party on top with Join. Signing up is never required; invitation links work as before.
 */
export default function YourInvitationsPage() {
  return (
    <Suspense fallback={<PageFallback label="Loading your invitations…" />}>
      <Invitations />
    </Suspense>
  );
}

async function Invitations() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/login?mode=signup&next=/invitations");
  const { data, error } = await supabase.rpc("my_invitations");
  const res = (error ? null : data) as { verified: boolean; items: Item[] } | null;
  const items = res?.items ?? [];
  const today = items.filter((i) => i.today);
  const upcoming = items.filter((i) => !i.today && !i.past);
  const past = items.filter((i) => i.past);

  const Row = ({ i }: { i: Item }) => (
    <li>
      <Link href={"/invite/" + encodeURIComponent(i.token)} className="flex items-center gap-4 rounded-2xl bg-white px-4 py-3.5 ring-1 ring-line/60 transition hover:ring-gold" data-testid="my-invitation">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-parchment text-berry">
          <Icon name="envelope" className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-pine">{i.title}</span>
          <span className="block text-xs text-muted">
            <WhenText date={i.party_date} time={i.party_time} />
            {i.host_name ? " · from " + i.host_name : ""}
          </span>
        </span>
        <span className="shrink-0 text-xs font-semibold text-muted">{STATUS[i.status] ?? ""}</span>
      </Link>
    </li>
  );

  return (
    <div className="min-h-screen bg-cream-50 px-4 py-8">
      <div className="mx-auto max-w-xl">
        <Link href="/" aria-label="YuleRSVP home"><Logo size="sm" /></Link>
        <h1 className="mt-6 font-display text-3xl font-semibold text-pine">Your invitations</h1>
        {res && !res.verified && (
          <p className="mt-3 rounded-xl bg-gold/10 px-4 py-3 text-sm text-gold-900">Confirm your email address (check your inbox) and your invitations appear here.</p>
        )}
        {today.length > 0 && (
          <section className="mt-6 space-y-3" aria-label="Today">
            {today.map((i) => (
              <div key={i.token} className="pd-panel rounded-3xl bg-pine p-5 pt-8 text-cream ring-1 ring-gold/40" data-testid="today-invitation">
                <p className="text-[11px] font-semibold tracking-[0.3em] text-gold-300 uppercase">It&apos;s party day!</p>
                <p className="mt-1 font-display text-2xl font-semibold">{i.title}</p>
                <p className="text-sm text-cream/80"><WhenText date={i.party_date} time={i.party_time} />{i.host_name ? " · from " + i.host_name : ""}</p>
                <Link href={"/invite/" + encodeURIComponent(i.token) + (i.online && i.status === "accepted" ? "/live" : "")} className="btn btn-gold btn-lg mt-4 w-full">
                  {i.online && i.status === "accepted" ? "Join the party" : "Open the invitation"}
                </Link>
              </div>
            ))}
          </section>
        )}
        {upcoming.length > 0 && (
          <section className="mt-6">
            <h2 className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Coming up</h2>
            <ul className="mt-2 grid gap-2">{upcoming.map((i) => <Row key={i.token} i={i} />)}</ul>
          </section>
        )}
        {past.length > 0 && (
          <section className="mt-6">
            <h2 className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Earlier</h2>
            <ul className="mt-2 grid gap-2">{past.map((i) => <Row key={i.token} i={i} />)}</ul>
          </section>
        )}
        {res?.verified && items.length === 0 && <p className="mt-6 text-sm text-muted">No invitations to this email yet. They&apos;ll show up here when a host invites you.</p>}
        {error && <p className="mt-6 text-sm text-muted">This page needs the site&apos;s latest update.</p>}
        <p className="mt-8 text-xs text-muted">Only invitations sent to your email appear here. Your invitation links keep working without an account.</p>
      </div>
    </div>
  );
}
