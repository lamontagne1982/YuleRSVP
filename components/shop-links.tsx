"use client";

import { Icon } from "@/components/icons";
import { AMAZON_DISCLOSURE, SHOP_DISCLOSURE, type ShopLink } from "@/lib/affiliate-shared";

/* v6.7 shopping links (only rendered when the server built some: AFFILIATE_ENABLED=true). */

function countClick(link: ShopLink) {
  if (!link.beacon) return; // /go/ counts its own clicks
  try {
    navigator.sendBeacon?.("/api/aff/click", new Blob([JSON.stringify({ partner: link.partner, idea: link.ideaId })], { type: "text/plain" }));
  } catch {
    /* counting is best effort */
  }
}

/** Always-visible disclosure, shown above the first shopping link. */
export function ShopDisclosure() {
  return (
    <p className="rounded-xl bg-gold/10 px-3 py-2 text-left text-xs text-gold-900" data-testid="shop-disclosure">
      {SHOP_DISCLOSURE}
    </p>
  );
}

/** One shopping link with its "paid link" label beside it. */
export function ShopLinkButton({ link }: { link: ShopLink }) {
  return (
    <span className="mt-1 inline-flex flex-wrap items-center gap-1.5">
      <a
        href={link.href}
        target="_blank"
        rel={link.rel}
        onClick={() => countClick(link)}
        className="inline-flex items-center gap-1 rounded-full bg-pine px-2.5 py-1 text-[11px] font-semibold text-cream hover:bg-pine/90"
      >
        {link.label}
        <Icon name="external" className="h-3 w-3" />
      </a>
      <span className="text-[10px] text-muted">(paid link)</span>
    </span>
  );
}

/** Footer line when any Amazon link is on the page. */
export function AmazonNote({ links }: { links: (ShopLink | null | undefined)[] }) {
  if (!links.some((l) => l?.partner === "amazon")) return null;
  return <p className="mt-2 text-[11px] text-muted">{AMAZON_DISCLOSURE}</p>;
}
