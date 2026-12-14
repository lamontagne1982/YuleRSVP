import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TourPlayer } from "@/components/tour/tour-player";
import { DEMO_SLUGS, demoBySlug, demoOgDescription, demoOgTitle, previewOrigin } from "@/lib/tour/public-demos";
import { tourBySlug } from "@/lib/tour/tours";

/**
 * v6.17: a public demo, e.g. /tour/full or /tour/join-by-phone. Anyone can open it, no
 * sign-in, nothing saved, no database. Each has its own link preview (og + twitter tags and
 * a picture from ./opengraph-image). /tour/send-an-invitation still opens the whole thing,
 * and the old /tour/send-an-invitation?part=<id> addresses redirect to /tour/<id>.
 */
type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return DEMO_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const demo = demoBySlug(slug);
  if (!demo) notFound();
  const origin = previewOrigin();
  const title = demoOgTitle(demo);
  const description = demoOgDescription(demo);
  return {
    metadataBase: new URL(origin),
    title: demo.title,
    description,
    alternates: { canonical: "/tour/" + demo.slug },
    openGraph: { title, description, siteName: "YuleRSVP", type: "website", url: "/tour/" + demo.slug, locale: "en_US" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function TourPage({ params }: Props) {
  // Checked before anything streams, so an unknown address is a real 404.
  const { slug } = await params;
  const demo = demoBySlug(slug);
  if (!demo || !tourBySlug(demo.tourSlug)) notFound();
  return (
    <Suspense fallback={<div className="h-[100dvh] bg-pine-950" />}>
      {/* A new key per demo, so moving between refreshers starts fresh. */}
      <TourPlayer key={demo.slug} slug={demo.tourSlug} part={demo.partId} demoSlug={demo.slug} demoTitle={demo.title} preset={demo.preset} />
    </Suspense>
  );
}
