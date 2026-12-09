import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TourPlayer } from "@/components/tour/tour-player";
import { TOURS, tourBySlug } from "@/lib/tour/tours";

/**
 * A guided tour, e.g. /tour/send-an-invitation. Public, no sign-in, nothing saved.
 * The tour itself is data in lib/tour/tours/<slug>.ts.
 */
type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return TOURS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const tour = tourBySlug(slug);
  if (!tour) return { title: "Guided tour" };
  return {
    title: `Guided tour: ${tour.title}`,
    description: tour.summary,
    alternates: { canonical: `/tour/${tour.slug}` },
    openGraph: { title: `YuleRSVP guided tour: ${tour.title}`, description: tour.summary },
  };
}

async function Tour({ params }: Props) {
  const { slug } = await params;
  if (!tourBySlug(slug)) notFound();
  return <TourPlayer slug={slug} />;
}

export default function TourPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="h-[100dvh] bg-pine-950" />}>
      <Tour params={params} />
    </Suspense>
  );
}
