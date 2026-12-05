import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import type { PublicInvite } from "@/lib/types";
import { EnvelopeReveal } from "./envelope-reveal";
import { InviteCard } from "./invite-card";

export const metadata: Metadata = {
  title: "You're invited",
  robots: { index: false, follow: false },
};

const PAGE_BG =
  "flex min-h-screen items-start justify-center bg-gradient-to-b from-[#12261c] to-[#1a3a2a] px-4 pb-12";

function InviteFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#1a3a2a] px-4">
      <p className="text-[#f7f1e3]">Opening your invitation…</p>
    </main>
  );
}

export default function PublicInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={<InviteFallback />}>
      <PublicInviteView params={params} />
    </Suspense>
  );
}

async function PublicInviteView({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_invite", {
    p_token: token,
  });

  const invite = (data ?? null) as PublicInvite | null;

  if (error || !invite) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#1a3a2a] px-4">
        <div className="max-w-md rounded-2xl bg-[#f7f1e3] p-8 text-center shadow-xl">
          <p className="text-4xl" aria-hidden="true">
            ✉️
          </p>
          <h1 className="mt-3 font-serif text-2xl text-[#1a3a2a]">
            Invite not found
          </h1>
          <p className="mt-2 text-sm text-[#4a5748]">
            This invitation link may be incorrect or no longer valid. Please ask
            your host to send it again.
          </p>
        </div>
      </main>
    );
  }

  const card = <InviteCard invite={invite} token={token} />;

  return (
    <main className={`${PAGE_BG} ${invite.delivery_style === "animated_envelope" ? "" : "pt-10"}`}>
      {invite.delivery_style === "animated_envelope" ? (
        <EnvelopeReveal
          recipientName={invite.recipient_name}
          hostName={invite.host_name}
        >
          {card}
        </EnvelopeReveal>
      ) : (
        card
      )}
    </main>
  );
}
