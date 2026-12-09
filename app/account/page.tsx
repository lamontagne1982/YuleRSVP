import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FlashToast } from "@/components/flash-toast";
import { HostShell } from "@/components/host-shell";
import { Icon } from "@/components/icons";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import type { Profile } from "@/lib/types";
import { DeleteAccountForm, EmailForm, ProfileForm, ReplayTourButton } from "./account-forms";
import { AmazonTagForm } from "@/components/amazon-tag-form";
import { AMAZON_CATEGORIES } from "@/lib/amazon";
import { amazonWishlistOn } from "@/lib/amazon-server";

export const metadata: Metadata = { title: "Account" };

type PageProps = { searchParams: Promise<{ notice?: string | string[] }> };

export default function AccountPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<PageFallback label="Loading your account…" />}>
      <Account searchParams={searchParams} />
    </Suspense>
  );
}

async function Account({ searchParams }: PageProps) {
  const { supabase, email } = await requireUser();
  const { notice } = await searchParams;
  const [{ data }, shopRes] = await Promise.all([
    supabase.from("profiles").select("*").maybeSingle<Profile>(),
    amazonWishlistOn() ? supabase.rpc("host_shop_get") : Promise.resolve({ data: null, error: { message: "off" } }),
  ]);
  // v6.8 (migration 011): hidden until the database update runs, or with AMAZON_WISHLIST=off.
  const shopReady = !shopRes.error;
  const amazonTag = shopReady ? ((shopRes.data as { amazon_tag: string | null } | null)?.amazon_tag ?? null) : null;
  const usernamesReady = data ? "username" in data : false;

  return (
    <HostShell eyebrow="Settings" title="Your account" subtitle="How you appear on invitations, and how you sign in.">
      {notice === "email_changed" && <FlashToast message="Email confirmed. If both addresses got a link, open the other one too." tone="success" />}
      {notice === "password_updated" && <FlashToast message="Your password was updated" tone="success" />}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <section className="surface p-6">
            <h2 className="font-display text-xl font-semibold">Profile</h2>
            <p className="mt-1 text-sm text-muted">Your name appears on every invitation as the host. Your username is only for signing in; guests never see it.</p>
            <div className="mt-5">
              <ProfileForm
                firstName={data?.first_name ?? (data && !("first_name" in data) ? (data.display_name ?? "").split(" ")[0] : "")}
                lastName={data?.last_name ?? (data && !("first_name" in data) ? (data.display_name ?? "").split(" ").slice(1).join(" ") : "")}
                username={data?.username ?? ""}
                usernamesReady={usernamesReady}
              />
            </div>
          </section>
          {shopReady && (
            <section id="amazon" className="surface scroll-mt-24 p-6" data-testid="amazon-settings">
              <h2 className="font-display text-xl font-semibold">Amazon gift links</h2>
              <p className="mt-1 text-sm text-muted">
                Gift ideas you add to a card, and Amazon links guests put on their wish lists, open the product on Amazon. If you
                have an Amazon Associates account, add your tracking ID here and those links carry it, so qualifying purchases can
                earn you a small commission. Guests pay the same price, and see one short line saying you may earn from it.
              </p>
              <div className="mt-5">
                <AmazonTagForm initial={amazonTag} />
              </div>
              <details className="group mt-5 rounded-2xl bg-cream-50 ring-1 ring-line/60 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-pine">
                  How to get a tracking ID
                  <Icon name="chevronRight" className="h-4 w-4 shrink-0 transition group-open:rotate-90" />
                </summary>
                <ol className="list-decimal space-y-1.5 px-4 pb-4 pl-8 text-sm text-muted">
                  <li>
                    Sign up free at{" "}
                    <a href="https://affiliate-program.amazon.com/" target="_blank" rel="noopener noreferrer" className="font-semibold text-berry hover:underline">
                      affiliate-program.amazon.com
                    </a>{" "}
                    (Amazon Associates).
                  </li>
                  <li>When it asks for your website, add https://www.yulersvp.com.</li>
                  <li>Copy your tracking ID (it looks like yourname-20) and paste it above.</li>
                  <li>Amazon reviews new accounts after your first few sales, so it may take a little while before commissions show up.</li>
                </ol>
              </details>
              <div className="mt-4 rounded-2xl bg-white/70 px-4 py-3 text-sm ring-1 ring-line/60">
                <p className="font-semibold text-pine">Holiday gifts that tend to pay a little more</p>
                <ul className="mt-1.5 grid gap-1 text-muted sm:grid-cols-2">
                  {AMAZON_CATEGORIES.map((c) => (
                    <li key={c.id}>
                      {c.label}: about {c.hostRate}
                    </li>
                  ))}
                </ul>
                <p className="mt-1.5 text-xs text-muted">Amazon sets these rates and can change them. Only you see them; guests never do. Any Amazon product works.</p>
              </div>
            </section>
          )}
          <section className="surface p-6">
            <h2 className="font-display text-xl font-semibold">Email</h2>
            <p className="mt-1 text-sm text-muted">Used to sign in and for password resets. Guests never see it.</p>
            <div className="mt-5">
              <EmailForm current={email ?? ""} />
            </div>
          </section>
        </div>
        <aside className="space-y-6">
          <section className="surface p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
              <Icon name="lock" className="h-5 w-5 text-berry" />
              Password
            </h2>
            <p className="mt-1 text-sm text-muted">Choose a new password for signing in.</p>
            <Link href="/account/password" className="btn btn-outline mt-4 w-full">
              Change password
            </Link>
          </section>
          <section className="surface p-6">
            <h2 className="font-display text-xl font-semibold">Signing in</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              <li className="flex gap-2">
                <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
                Email and password
              </li>
              <li className="flex gap-2">
                <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
                {data?.username ? <span>Username @{data.username} and password</span> : "Username, once you choose one"}
              </li>
              <li className="flex gap-2">
                <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
                A one-time link by email
              </li>
            </ul>
          </section>
          <section className="surface p-6">
            <h2 className="font-display text-xl font-semibold">Getting started</h2>
            <p className="mt-1 text-sm text-muted">A one-minute walkthrough of cards, guests and the virtual room.</p>
            <div className="mt-4">
              <ReplayTourButton />
            </div>
          </section>
          <section className="surface p-6">
            <h2 className="font-display text-xl font-semibold">Privacy</h2>
            <p className="mt-1 text-sm text-muted">
              <Link href="/privacy" className="font-semibold text-berry hover:underline">Privacy Policy</Link> ·{" "}
              <Link href="/terms" className="font-semibold text-berry hover:underline">Terms</Link>
            </p>
            <div className="mt-4">
              <DeleteAccountForm />
            </div>
          </section>
        </aside>
      </div>
    </HostShell>
  );
}
