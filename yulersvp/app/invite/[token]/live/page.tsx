import type { Metadata } from "next";
import { Suspense } from "react";
import { LiveParty, LiveUnavailable } from "@/components/live/live-party";
import { isLiveConfigured } from "@/lib/live-config";
import { LIVE_OPENS_MINUTES } from "@/lib/party-time";
import { createClient } from "@/lib/supabase/server";
import type { LiveAccess } from "@/lib/types";

export const metadata: Metadata = {
  title: "Live party",
  robots: { index: false, follow: false },
};

type PageProps = { params: Promise<{ token: string }> };

export default function GuestLivePage({ params }: PageProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-pine-950" />}>
      <GuestLive params={params} />
    </Suspense>
  );
}

async function GuestLive({ params }: PageProps) {
  const { token } = await params;
  const backHref = `/invite/${token}`;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_live_access", { p_token: token });
  const access = (data ?? null) as LiveAccess | null;

  if (error || !access) {
    return (
      <LiveUnavailable
        title="Live party"
        heading="Invitation not found"
        message="This link may be mistyped or no longer active. Ask your host to send it again."
        backHref="/"
        backLabel="Home"
      />
    );
  }

  const title = access.host_name ? `${access.host_name}'s Christmas party` : "Christmas party";

  if (!access.live_room_enabled) {
    return (
      <LiveUnavailable
        title={title}
        heading="No live room for this party"
        message="Your host hasn't set up a video room. See you there in person!"
        backHref={backHref}
        backLabel="Back to invitation"
      />
    );
  }
  if (!isLiveConfigured()) {
    return (
      <LiveUnavailable
        title={title}
        heading="The live room isn't ready yet"
        message="Video for this party is still being set up. Please check back closer to the party."
        backHref={backHref}
        backLabel="Back to invitation"
      />
    );
  }

  const startsAt = Date.parse(access.starts_at);
  return (
    <LiveParty
      mode="guest"
      inviteToken={token}
      displayName={access.recipient_name}
      title={title}
      subtitle="Check your camera and mic, then hop in to say hello to everyone at the party."
      opensAt={startsAt - LIVE_OPENS_MINUTES * 60_000}
      endsAt={Date.parse(access.ends_at)}
      locked={access.live_room_locked}
      backHref={backHref}
      backLabel="Back to invitation"
    />
  );
}
