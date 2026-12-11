import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageFallback } from "@/components/page-fallback";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { FoundCard } from "@/components/find-invitation";
import { createClient } from "@/lib/supabase/server";
import { loadMyInvitations } from "@/lib/my-invitations-server";

export const metadata: Metadata = { title: "Your invitations", robots: { index: false, follow: false } };

/**
 * v6.11 optional guest accounts: every invitation sent to your verified email, today's
 * party on top with Join. Signing up is never required; invitation links work as before.
 * v6.20: the host's full name, the phone line and code, and a confirmed phone number matches too.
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
  const res = await loadMyInvitations(supabase);
  const items = res.items;
  const today = items.filter((i) => i.today);
  const upcoming = items.filter((i) => !i.today && !i.past);
  const past = items.filter((i) => i.past);

  return (
    <div className="min-h-screen bg-cream-50 px-4 py-8">
      <div className="mx-auto max-w-2xl">
        <Link href="/" aria-label="YuleRSVP home"><Logo size="sm" /></Link>
        <h1 className="mt-6 font-display text-3xl font-semibold text-pine">Your invitations</h1>
        {res.ok && !res.verified && (
          <p className="mt-3 rounded-xl bg-gold/10 px-4 py-3 text-sm text-gold-900">Confirm your email address (check your inbox) and your invitations appear here.</p>
        )}
        {today.length > 0 && (
          <section className="mt-6 space-y-3" aria-label="Today" data-testid="today-invitation">
            <h2 className="text-[11px] font-semibold tracking-[0.3em] text-berry uppercase">It&apos;s party day!</h2>
            {today.map((i) => <FoundCard key={i.inviteUrl} item={i} big />)}
          </section>
        )}
        {upcoming.length > 0 && (
          <section className="mt-6">
            <h2 className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Coming up</h2>
            <ul className="mt-2 grid gap-3">{upcoming.map((i) => <li key={i.inviteUrl} data-testid="my-invitation"><FoundCard item={i} /></li>)}</ul>
          </section>
        )}
        {past.length > 0 && (
          <section className="mt-6">
            <h2 className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Earlier</h2>
            <ul className="mt-2 grid gap-2">
              {past.map((i) => (
                <li key={i.inviteUrl} data-testid="my-invitation">
                  <Link href={i.inviteUrl} className="flex items-center justify-between gap-4 rounded-2xl bg-white px-4 py-3.5 ring-1 ring-line/60 transition hover:ring-gold">
                    <span className="min-w-0">
                      <span className="block font-semibold text-pine">{i.title}</span>
                      <span className="block text-xs text-muted">{i.date}{i.host ? " · from " + i.host : ""}</span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-muted">{i.statusLabel}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {res.verified && items.length === 0 && <p className="mt-6 text-sm text-muted">No invitations to this email yet. They&apos;ll show up here when a host invites you.</p>}
        {!res.ok && <p className="mt-6 text-sm text-muted">This page needs the site&apos;s latest update.</p>}
        <p className="mt-8 text-xs text-muted">Only invitations sent to your email (or your confirmed phone number) appear here. Your invitation links keep working without an account.</p>
      </div>
    </div>
  );
}
