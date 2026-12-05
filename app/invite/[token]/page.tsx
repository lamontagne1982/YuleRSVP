import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Snowfall } from "@/components/snowfall";
import { createClient } from "@/lib/supabase/server";
import { normalizeInvite } from "@/lib/invite";
import type { PublicInvite } from "@/lib/types";
import { EnvelopeReveal } from "./envelope-reveal";
import { InviteCard } from "./invite-card";

export const metadata: Metadata = {
  title: "You're invited",
  robots: { index: false, follow: false },
};

function Backdrop({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-pine-950 text-cream">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.55),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(122,31,31,0.3),transparent_60%)]" />
      <Snowfall count={30} />
      <main className="relative flex flex-1 flex-col items-center px-4 pt-8 pb-12">{children}</main>
      <footer className="relative flex justify-center pb-6">
        <Link href="/" className="opacity-70 transition hover:opacity-100" aria-label="Made with YuleRSVP">
          <span className="flex items-center gap-2 text-xs text-cream/70">
            Made with <Logo tone="light" size="sm" />
          </span>
        </Link>
      </footer>
    </div>
  );
}

function InviteFallback() {
  return (
    <Backdrop>
      <p className="mt-40 text-cream/80">Opening your invitation…</p>
    </Backdrop>
  );
}

export default function PublicInvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<InviteFallback />}>
      <PublicInviteView params={params} />
    </Suspense>
  );
}

async function PublicInviteView({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_invite", { p_token: token });
  const invite = data ? normalizeInvite(data as PublicInvite) : null;

  if (error || !invite) {
    return (
      <Backdrop>
        <div className="mt-24 w-full max-w-md rounded-3xl bg-cream p-8 text-center text-pine shadow-lift">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-parchment text-berry">
            <Icon name="envelope" className="h-6 w-6" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-semibold">Invitation not found</h1>
          <p className="mt-2 text-sm text-muted">
            This link may be mistyped or no longer active. Please ask your host to send it again.
          </p>
        </div>
      </Backdrop>
    );
  }

  const card = <InviteCard invite={invite} token={token} />;

  return (
    <Backdrop>
      {invite.delivery_style === "animated_envelope" ? (
        <EnvelopeReveal recipientName={invite.recipient_name} hostName={invite.host_name}>
          {card}
        </EnvelopeReveal>
      ) : (
        <div className="mt-4 w-full max-w-[32rem] motion-safe:animate-rise-in">{card}</div>
      )}
    </Backdrop>
  );
}
