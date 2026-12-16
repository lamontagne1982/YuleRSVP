import { listSharedItems } from "@/lib/shared-items-server";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Snowfall } from "@/components/snowfall";
import { createClient } from "@/lib/supabase/server";
import { normalizeInvite } from "@/lib/invite";
import type { InviteGiftV2, PublicInvite } from "@/lib/types";
import { after } from "next/server";
import { giftV2Enabled } from "@/lib/gift-v2";
import { runGiftSends } from "@/lib/messaging/gift-sends";
import { categoryOf, honoreeGiftsOn, honoreeFirstName, isEffect, isIntensity, isLightPage, occasionHeadline } from "@/lib/occasions";
import { EnvelopeReveal } from "./envelope-reveal";
import { StaticReveal } from "./static-reveal";
import { InviteCard } from "./invite-card";
import { AnimatedBackground, backgroundFor } from "@/components/animated-background";
import { loadInviteShop, siteAmazonTag } from "@/lib/amazon-server";
import { dialinFor } from "@/lib/dialin";
import { loadInviteExtras } from "@/lib/moments-server";

export const metadata: Metadata = {
  title: "You're invited",
  robots: { index: false, follow: false },
};

function Backdrop({ children, category = "christmas" }: { children: React.ReactNode; category?: string }) {
  const cat = categoryOf(category);
  const light = isLightPage(category);
  const christmas = cat.id === "christmas";
  return (
    <div
      className={`relative flex min-h-screen flex-col overflow-hidden ${christmas ? "bg-pine-950" : ""} ${light ? "text-pine" : "text-cream"}`}
      style={christmas ? undefined : { background: cat.theme.pageBg }}
      data-category={cat.id}
    >
      {christmas && (
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.55),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(122,31,31,0.3),transparent_60%)]" />
      )}
      {christmas && <Snowfall count={30} />}
      <main className="relative flex flex-1 flex-col items-center px-4 pt-8 pb-12">{children}</main>
      <footer className="relative flex justify-center pb-6">
        <Link href="/" className="opacity-70 transition hover:opacity-100" aria-label="Made with YuleRSVP">
          <span className={`flex items-center gap-2 text-xs ${light ? "text-pine/70" : "text-cream/70"}`}>
            Made with <Logo tone={light ? "dark" : "light"} size="sm" />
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

  // Shared during the party (v6.5). Quietly empty before migration 008.
  const shared = invite.live_room_enabled ? await listSharedItems(supabase, { token, cardId: null }) : null;
  // v6.6 gift exchange (GIFT_V2): draw on page load once the join-by date has passed
  // (the daily job is a backstop), then read this guest's extras.
  let giftV2: InviteGiftV2 | null = null;
  if (giftV2Enabled() && invite.gift.secret_santa) {
    const first = await supabase.rpc("get_invite_gift_v2", { p_token: token });
    const v2 = (first.error ? null : first.data) as InviteGiftV2 | null;
    if (v2?.join_by) {
      giftV2 = v2;
      if (v2.closed && !invite.gift.drawn && v2.auto_draw) {
        const drawn = await supabase.rpc("gift_auto_draw_for_token", { p_token: token });
        if ((drawn.data as { ok?: boolean } | null)?.ok) {
          after(() => runGiftSends().catch((e) => console.error("gift sends after auto draw", e)));
          const again = await supabase.rpc("get_public_invite", { p_token: token });
          if (again.data) Object.assign(invite, normalizeInvite(again.data as PublicInvite));
          const v2b = await supabase.rpc("get_invite_gift_v2", { p_token: token });
          if (v2b.data) giftV2 = v2b.data as InviteGiftV2;
        }
      }
    }
  }
  // v6.7 (migration 010): "Ask to join" status, ignored on an older database.
  if (giftV2 && giftV2.closed && !invite.gift.opt_in) {
    const asked = await supabase.rpc("gift_my_join_request", { p_token: token });
    giftV2 = { ...giftV2, join_request: asked.error ? undefined : ((asked.data as string | null) ?? null) };
  }
  // v6.8 Amazon gift ideas (migration 011; nothing changes on an older database).
  // v6.9 (migration 012): drop-in moments, grab bag status, dial-in code. Null on an older database.
  const [shop, extras] = await Promise.all([
    invite.gift.grab_bag || invite.gift.secret_santa ? loadInviteShop(supabase, token, invite.gift.wishlist.map((w) => w.url)) : Promise.resolve(null),
    loadInviteExtras(supabase, token),
  ]);
  const dialin = dialinFor(extras?.dialin_code);
  // v6.11 (migration 014): the reply-by date. Null on an older database.
  const v611Res = await supabase.rpc("get_invite_v611", { p_token: token });
  // v6.21: who's bringing what, and the optional animated background (null before migration 018).
  const bringRes = await supabase.rpc("bring_list_for_guest", { p_token: token });
  const bring = bringRes.error ? null : ((bringRes.data ?? null) as { enabled: boolean; items: { id: string; label: string; mine: boolean; name: string | null; by_host?: boolean }[] } | null);
  // v6.24 (021): how the note for guests is shown ('plain' before 021).
  const formatRes = await supabase.rpc("invite_message_format", { p_token: token });
  const messageFormat = !formatRes.error && formatRes.data === "basic" ? ("basic" as const) : ("plain" as const);
  const lookRes = await supabase.rpc("card_look_for_guest", { p_token: token });
  const look = lookRes.error ? null : ((lookRes.data ?? null) as { animated_background?: string | null; party_kind?: string | null } | null);
  // v6.22 (019): gifts for the guest of honor. Before 019 the setting reads as null (the kind's default).
  const honoreeRes = await supabase.rpc("honoree_gifts_for_guest", { p_token: token });
  const honoreeSetting = honoreeRes.error ? null : (((honoreeRes.data ?? null) as { setting?: boolean | null } | null)?.setting ?? null);
  const honoreeGifts = categoryOf(invite.category).giftSetup !== "none" && honoreeGiftsOn(invite.category, honoreeSetting)
    ? { firstName: honoreeFirstName(invite.honoree_name), tag: siteAmazonTag() }
    : null;
  const v611 = v611Res.error ? null : ((v611Res.data ?? null) as { reply_by: string | null; replies_closed: boolean; is_host: boolean } | null);
  const card = <InviteCard invite={invite} token={token} shared={shared?.ok ? shared.items : []} giftV2={giftV2} shop={shop} extras={extras} dialin={dialin} replyBy={v611?.reply_by ?? null} repliesClosed={v611?.replies_closed ?? false} isHost={v611?.is_host ?? false} bring={bring} partyKind={look?.party_kind === "online" ? "online" : "gathering"} honoreeGifts={honoreeGifts} messageFormat={messageFormat} />;
  const effect = isEffect(invite.effect) ? invite.effect : "none";
  const intensity = isIntensity(invite.effect_intensity) ? invite.effect_intensity : "medium";

  return (
    <Backdrop category={invite.category}>
      {look?.animated_background === "auto" && <AnimatedBackground kind={backgroundFor(invite.category)} />}
      {invite.delivery_style === "animated_envelope" ? (
        <EnvelopeReveal
          recipientName={invite.recipient_name}
          hostName={invite.host_name}
          category={invite.category}
          headline={occasionHeadline(invite.category, invite.honoree_name, invite.honoree_age)}
          effect={effect}
          intensity={intensity}
          sound={invite.effect_sound}
        >
          {card}
        </EnvelopeReveal>
      ) : (
        <StaticReveal effect={effect} intensity={intensity}>
          {card}
        </StaticReveal>
      )}
    </Backdrop>
  );
}
