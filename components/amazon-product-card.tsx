"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { amazonImageSrc, PICK_CATEGORY_LABEL, type PickCategory } from "@/lib/amazon";

/* v6.8: one Amazon gift, shown like a small product card (never a bare link). */

function countClick(tagged: boolean, idea: string) {
  if (!tagged) return;
  try {
    navigator.sendBeacon?.("/api/aff/click", new Blob([JSON.stringify({ partner: "amazon", idea })], { type: "text/plain" }));
  } catch {
    /* counting is best effort */
  }
}

/** Amazon's product photo when the site turns photos on; a calm placeholder otherwise or if it fails. */
export function ProductThumb({ asin, images, category, size = "md" }: { asin: string; images: boolean; category?: PickCategory | null; size?: "sm" | "md" }) {
  const [failed, setFailed] = useState(false);
  const box = size === "sm" ? "h-12 w-12" : "h-16 w-16";
  if (images && !failed) {
    return (
      <span className={box + " flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-line/60"}>
        {/* eslint-disable-next-line @next/next/no-img-element -- remote product photo, sized by CSS; falls back to a placeholder */}
        <img
          src={amazonImageSrc(asin)}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain p-1"
          onError={() => setFailed(true)}
          onLoad={(e) => {
            // Amazon answers unknown products with a 1x1 pixel.
            if (e.currentTarget.naturalWidth < 10) setFailed(true);
          }}
        />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={box + " flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl bg-parchment text-berry ring-1 ring-gold/40"}
      title={category ? PICK_CATEGORY_LABEL[category] : undefined}
    >
      <Icon name="gift" className={size === "sm" ? "h-5 w-5" : "h-6 w-6"} />
    </span>
  );
}

export function AmazonProductCard({
  asin,
  title,
  price,
  href,
  tagged,
  images,
  category = null,
  note = null,
  compact = false,
  children,
}: {
  asin: string;
  title: string;
  /** A price someone typed when adding it ("$24"), or null. */
  price: string | null;
  href: string;
  tagged: boolean;
  images: boolean;
  category?: PickCategory | null;
  note?: string | null;
  compact?: boolean;
  /** Extra actions, e.g. "Add to my list" or "Remove". */
  children?: React.ReactNode;
}) {
  return (
    <div className={"flex items-start gap-3 rounded-2xl bg-white text-left ring-1 ring-line/60 " + (compact ? "p-2.5" : "p-3")} data-testid="amazon-card">
      <ProductThumb asin={asin} images={images} category={category} size={compact ? "sm" : "md"} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm leading-snug font-semibold text-pine">{title}</p>
        {note && <p className="text-xs text-muted">{note}</p>}
        <p className="mt-0.5 text-xs text-muted">
          {price ? (
            <>
              About <span className="font-semibold text-pine">{price}</span> when added. Amazon shows today&apos;s price.
            </>
          ) : (
            "See today's price on Amazon."
          )}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <a
            href={href}
            target="_blank"
            rel={tagged ? "sponsored noopener" : "noopener noreferrer"}
            onClick={() => countClick(tagged, "product")}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-pine px-3 py-1.5 text-xs font-semibold text-cream hover:bg-pine/90"
          >
            View on Amazon
            <Icon name="external" className="h-3 w-3" />
          </a>
          {children}
        </div>
      </div>
    </div>
  );
}

/** The one honest disclosure line, right above Amazon links that carry a commission tag. */
export function AmazonDisclosureLine({ text }: { text: string }) {
  return (
    <p className="flex items-start gap-1.5 text-[11px] leading-snug text-muted" data-testid="amazon-disclosure">
      <Icon name="shield" className="mt-px h-3 w-3 shrink-0" />
      {text}
    </p>
  );
}
