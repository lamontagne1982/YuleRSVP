import { demoImage, OG_SIZE } from "@/lib/tour/og-card";
import { DEMO_SLUGS, demoBySlug } from "@/lib/tour/public-demos";

/** v6.17: each demo's own preview picture (/tour/<slug>/opengraph-image). Public, no data. */
export const alt = "A YuleRSVP walkthrough";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return DEMO_SLUGS.map((slug) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const demo = demoBySlug(slug) ?? demoBySlug("full");
  if (!demo) throw new Error("No demos");
  return demoImage(demo);
}
