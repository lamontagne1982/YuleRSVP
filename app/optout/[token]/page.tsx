import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { createClient } from "@/lib/supabase/server";
import { PreferencesForm, type GuestPreferences } from "./preferences-form";

export const metadata: Metadata = {
  title: "Email preferences & your data",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ token: string }> };

export default function OptOutPage({ params }: Props) {
  return (
    <div className="min-h-screen bg-cream px-4 py-10 text-pine">
      <div className="mx-auto max-w-lg">
        <Link href="/" aria-label="YuleRSVP home" className="inline-block">
          <Logo size="sm" />
        </Link>
        <Suspense fallback={<p className="mt-10 text-muted">Loading your preferences…</p>}>
          <Preferences params={params} />
        </Suspense>
        <nav aria-label="Legal" className="mt-8 flex gap-4 text-xs text-muted">
          <Link href="/privacy" className="hover:text-berry">Privacy</Link>
          <Link href="/terms" className="hover:text-berry">Terms</Link>
          <Link href="/sms-terms" className="hover:text-berry">Text message terms</Link>
        </nav>
      </div>
    </div>
  );
}

async function Preferences({ params }: Props) {
  const { token } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_guest_preferences", { p_token: token });
  if (error || !data) {
    return (
      <div className="surface mt-8 p-6">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-parchment text-berry">
          <Icon name="envelope" className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-semibold">Link not found</h1>
        <p className="mt-2 text-sm text-muted">
          This link may be mistyped or no longer active. You can also unsubscribe from any email using its unsubscribe link.
        </p>
      </div>
    );
  }
  return <PreferencesForm token={token} prefs={data as GuestPreferences} />;
}
