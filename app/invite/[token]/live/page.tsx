import { publicHostName } from "@/lib/host-name";
import type { Metadata } from "next";
import { Suspense } from "react";
import { LiveParty, LiveUnavailable } from "@/components/live/live-party";
import { isLiveConfigured } from "@/lib/live-config";
import { opensMinutes } from "@/lib/party-time";
import { createClient } from "@/lib/supabase/server";
import type { LiveAccess } from "@/lib/types";

export const metadata: Metadata = {
  title: "Virtual gathering",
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
        title="Virtual gathering"
        heading="Invitation not found"
        message="This link may be mistyped or no longer active. Ask your host to send it again."
        backHref="/"
        backLabel="Home"
      />
    );
  }

  const title = access.title?.trim() || (publicHostName(access.host_name) ? `${publicHostName(access.host_name)}'s party` : "The party");

  if (!access.live_room_enabled && access.party_has_room) {
    return (
      <LiveUnavailable
        title={title}
        heading="See you in person!"
        message="Your invitation is for the in-person party, so the video room isn't included. Your invitation has the address and details."
        backHref={backHref}
        backLabel="Back to invitation"
      />
    );
  }
  if (!access.live_room_enabled) {
    return (
      <LiveUnavailable
        title={title}
        heading="No virtual gathering for this party"
        message="Your host hasn't added a video room. See you there in person!"
        backHref={backHref}
        backLabel="Back to invitation"
      />
    );
  }
  if (access.rsvp_status === "declined") {
    return (
      <LiveUnavailable
        title={title}
        heading="You said you can't make it"
        message="Changed your mind? Update your reply to Joining virtually and your seat will be waiting."
        backHref={backHref}
        backLabel="Update my reply"
      />
    );
  }
  if (access.rsvp_status === "pending" || access.rsvp_status === "tentative") {
    return (
      <LiveUnavailable
        title={title}
        heading="Save your seat first"
        message="Reply Joining virtually on your invitation, then come back here when the room opens."
        backHref={backHref}
        backLabel="Reply to the invitation"
      />
    );
  }
  if (!isLiveConfigured()) {
    return (
      <LiveUnavailable
        title={title}
        heading="The video room isn't ready yet"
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
      subtitle="Check your camera and mic, then step in and say hello to everyone."
      opensAt={startsAt - opensMinutes(access.virtual_opens_minutes) * 60_000}
      endsAt={Date.parse(access.ends_at)}
      locked={access.live_room_locked}
      backHref={backHref}
      backLabel="Back to invitation"
      category={access.category}
    />
  );
}
