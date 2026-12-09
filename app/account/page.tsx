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
  // v6.9: the per-host Amazon tracking ID setting is gone; the site's own tag is used everywhere.
  const { data } = await supabase.from("profiles").select("*").maybeSingle<Profile>();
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
