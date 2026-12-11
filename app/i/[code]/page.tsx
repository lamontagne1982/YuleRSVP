import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { after } from "next/server";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { categoryOf } from "@/lib/occasions";
import { hostFirst, hostLabel, isPreviewBot, SHARE_CODE_RE, shareHostName, shareJoinSentence, sharePreviewDescription, shareTitle, shareWhen } from "@/lib/share-link";
import { dialinConfig } from "@/lib/dialin";
import { shareOrigin, visitorHash, type SharePreview } from "@/lib/share-link-server";
import { createJobClient } from "@/lib/supabase/job";
import { ConfirmForm } from "./confirm-form";
import { giftName } from "@/lib/gift-v2";
import { loadShareGift, shareGiftSentence } from "@/lib/share-gift";

/**
 * v6.4 shared invite link: https://www.yulersvp.com/i/<code>.
 * Public (no sign-in; proxy.ts only refreshes sessions on host routes).
 * Shows no guest data. The guest confirms a phone or email; the server
 * matches it against this card's guest list and opens their own invitation.
 */

async function loadPreview(code: string): Promise<SharePreview | null> {
  if (!SHARE_CODE_RE.test(code)) return null;
  try {
    const { data, error } = await createJobClient().rpc("get_share_preview", { p_code: code });
    if (error) return null;
    return (data as SharePreview | null) ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const [p, origin, gift] = await Promise.all([loadPreview(code), shareOrigin(), loadShareGift(code)]);
  const base: Metadata = {
    metadataBase: origin ? new URL(origin) : undefined,
    robots: { index: false, follow: false },
  };
  if (!p || !p.enabled) {
    return { ...base, title: "Invitation", openGraph: { title: "You're invited", siteName: "YuleRSVP", type: "website" } };
  }
  // v6.20: the host's full name, and the ways to join right in the title (Messages shows the
  // title, not the description, under the image). Phone only when dial-in is on. Never the address.
  const host = shareHostName(p);
  const phone = dialinConfig() !== null;
  const title = shareTitle(host, p, phone);
  const description = sharePreviewDescription({
    title: p.title,
    when: shareWhen(p.party_date, p.party_time),
    join: shareJoinSentence(p, phone),
    giftSentence: gift ? shareGiftSentence(gift, giftName(p.category)) : null,
  });
  return {
    ...base,
    title: { absolute: `${title} · ${p.title}` },
    description,
    openGraph: { title, description, siteName: "YuleRSVP", type: "website", url: `/i/${code}`, locale: "en_US" },
    twitter: { card: "summary_large_image", title, description },
  };
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-cream text-pine">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-10 pb-10 sm:pt-16">{children}</main>
      <footer className="flex justify-center pb-6">
        <Link href="/" className="opacity-70 transition hover:opacity-100" aria-label="YuleRSVP home">
          <Logo tone="dark" size="sm" />
        </Link>
      </footer>
    </div>
  );
}

export default function SharedLinkPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={<Shell><p className="mt-24 text-center text-muted">Opening…</p></Shell>}>
      <SharedLink params={params} />
    </Suspense>
  );
}

async function SharedLink({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [p, gift] = await Promise.all([loadPreview(code), loadShareGift(code)]);

  if (!p || !p.enabled) {
    return (
      <Shell>
        <h1 className="font-display text-3xl leading-tight font-semibold">This invite link isn&apos;t working</h1>
        <p className="mt-3 text-muted">
          {p ? "The host turned this link off." : "The link may be mistyped or replaced by a new one."} Ask the host for the latest link.
        </p>
      </Shell>
    );
  }

  // Count real visits (not link-preview bots) once per visitor per hour.
  const ua = (await headers()).get("user-agent");
  const secret = process.env.CRON_SECRET;
  if (!isPreviewBot(ua) && secret) {
    const ip = await visitorHash();
    after(async () => {
      await createJobClient().rpc("share_log", { p_secret: secret, p_kind: "open", p_code: code, p_token: null, p_ip_hash: ip });
    });
  }

  const cat = categoryOf(p.category);
  const hostName = shareHostName(p);
  const host = hostLabel(hostName);
  const join = shareJoinSentence(p, dialinConfig() !== null);
  return (
    <Shell>
      <p className="text-xs font-semibold tracking-[0.2em] uppercase" style={{ color: cat.theme.accent }}>
        {cat.eyebrow}
      </p>
      <p className="mt-2 font-display text-lg text-pine/80">
        {p.title} · {shareWhen(p.party_date, p.party_time)}
      </p>
      {gift && (
        <p className="mt-2 inline-flex self-start rounded-full bg-gold/20 px-3 py-1 text-sm font-semibold text-pine">
          {shareGiftSentence(gift, giftName(p.category))}
        </p>
      )}
      {join && (
        <p className="mt-2 inline-flex self-start items-center gap-2 rounded-full bg-pine px-3.5 py-1.5 text-sm font-semibold text-cream" data-testid="share-join-ways">
          {join}
        </p>
      )}
      <ConfirmForm code={code} host={host} hostFirst={hostFirst(hostName)} />
    </Shell>
  );
}
