import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/auth-layout";
import { hashCohostToken, isCohostToken } from "@/lib/cohost-invite";
import { cohostWhen } from "@/lib/email/cohost-email";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/dashboard/actions";
import { CohostForm } from "./cohost-form";

export const metadata: Metadata = { title: "Help host a party", robots: { index: false } };

type Preview = { ok: boolean; code?: "open" | "expired" | "accepted" | "not_found"; email?: string; card_id?: string; title?: string; party_date?: string | null; host_name?: string; has_account?: boolean };

/** v6.24: where the co-host invitation email's button lands. Dynamic (it reads the session), inside Suspense like the invite page. */
export default function CohostInvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense
      fallback={
        <AuthLayout tourLink={false}>
          <p className="text-sm text-muted">Opening the invitation…</p>
        </AuthLayout>
      }
    >
      <CohostInviteBody params={params} />
    </Suspense>
  );
}

async function CohostInviteBody({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const res = isCohostToken(token) ? await supabase.rpc("cohost_invite_preview", { p_token_hash: hashCohostToken(token) }) : null;
  const p = (res && !res.error ? res.data : null) as Preview | null;
  const { data: claims } = await supabase.auth.getClaims();
  const signedInEmail = typeof claims?.claims?.email === "string" ? claims.claims.email.toLowerCase() : null;

  if (!p?.ok || !p.email) {
    return (
      <AuthLayout tourLink={false}>
        <Message title="This link isn't working" body="Ask your host to send the co-host invitation again from their party page." />
      </AuthLayout>
    );
  }
  if (signedInEmail) {
    if (signedInEmail === p.email) {
      const { data } = await supabase.rpc("cohost_invite_accept", { p_token_hash: hashCohostToken(token) });
      const r = data as { ok?: boolean; card_id?: string } | null;
      if (r?.ok && r.card_id) redirect("/cards/" + r.card_id + "?notice=cohost_welcome");
      return (
        <AuthLayout tourLink={false}>
          <Message title="Confirm your email first" body={"Open the email we sent to " + p.email + " and tap the link in it. Then this party opens."} />
        </AuthLayout>
      );
    }
    return (
      <AuthLayout tourLink={false}>
        <Message
          title="This invitation is for a different email"
          body={"You're signed in as " + signedInEmail + ", but " + (p.host_name ?? "your host") + " invited " + p.email + ". Sign out, then open the link again."}
          signOutButton
        />
      </AuthLayout>
    );
  }
  if (p.code === "expired") {
    return (
      <AuthLayout tourLink={false}>
        <Message title="This link has expired" body={"Ask " + (p.host_name ?? "your host") + " to send the co-host invitation again."} />
      </AuthLayout>
    );
  }
  const when = cohostWhen(p.party_date ?? null);
  return (
    <AuthLayout tourLink={false}>
      <CohostForm token={token} email={p.email} hasAccount={Boolean(p.has_account)} hostName={p.host_name ?? "Your host"} title={p.title ?? "a party"} when={when} />
    </AuthLayout>
  );
}

function Message({ title, body, action, signOutButton = false }: { title: string; body: string; action?: { href: string; label: string }; signOutButton?: boolean }) {
  return (
    <div className="surface w-full max-w-md p-6 sm:p-8" data-testid="cohost-message">
      <h1 className="font-display text-2xl font-semibold text-pine">{title}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-ink/80">{body}</p>
      {signOutButton && (
        <form action={signOut}>
          <button type="submit" className="btn btn-pine mt-4">
            Sign out
          </button>
        </form>
      )}
      {action && (
        <Link href={action.href} className="btn btn-pine mt-4">
          {action.label}
        </Link>
      )}
    </div>
  );
}
