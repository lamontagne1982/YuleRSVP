import type { Metadata } from "next";
import Link from "next/link";
import { HostShell } from "@/components/host-shell";
import { Icon } from "@/components/icons";
import { lengthLabel } from "@/lib/tour/length";
import { DEMOS, type PublicDemo } from "@/lib/tour/public-demos";

export const metadata: Metadata = {
  title: "Demos",
  description: "A full tour for each kind of party, and short demos taken from those tours. Nothing is sent or saved.",
};

function ShortList({ title, demos }: { title: string; demos: PublicDemo[] }) {
  if (!demos.length) return null;
  return (
    <section>
      <h2 className="font-display text-xl font-semibold text-pine">{title}</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {demos.map((d) => (
          <li key={d.slug}>
            <Link href={"/tour/" + d.slug} className="surface flex h-full items-start gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-lift" data-testid={"demo-" + d.slug}>
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pine text-gold-300">
                <Icon name="play" className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-pine">{d.title}</span>
                <span className="mt-0.5 block text-sm text-muted">{d.line}</span>
                <span className="mt-1 block text-xs font-semibold text-berry">{lengthLabel(d.seconds)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** v6.21: the signed-in Demo page lists the same tours as /tour, grouped by kind of party. */
export default function DemoPage() {
  const full = DEMOS.filter((d) => d.preset);
  const short = DEMOS.filter((d) => d.partId !== null);
  return (
    <HostShell eyebrow="Demo" title="See how it works" subtitle="Interactive walkthroughs with example people. Nothing is sent or saved.">
      <div className="space-y-8">
        <section className="grid gap-4 sm:grid-cols-2" data-testid="demo-full">
          {full.map((d) => (
            <div key={d.slug} className="surface flex flex-col gap-3 p-5 sm:p-6">
              <p className="text-xs font-semibold tracking-wide text-muted">Full tour · {lengthLabel(d.seconds)}</p>
              <h2 className="font-display text-2xl font-semibold text-pine">{d.title}</h2>
              <p className="text-sm text-muted">{d.line}</p>
              <Link href={"/tour/" + d.slug} className="btn btn-primary self-start">
                <Icon name="play" className="h-4 w-4" />
                Start this tour
              </Link>
            </div>
          ))}
        </section>
        <h2 className="font-display text-2xl font-semibold text-pine">Just show me how to…</h2>
        <div data-testid="demo-parts" className="space-y-8">
          <ShortList title="For both kinds of party" demos={short.filter((d) => d.group === "both")} />
          <ShortList title="For a Gathering" demos={short.filter((d) => d.group === "gathering")} />
          <ShortList title="For an Online Party" demos={short.filter((d) => d.group === "online")} />
        </div>
        <p className="text-sm text-muted">
          <Link href="/tour" className="font-semibold text-berry hover:underline">See all tours</Link>
        </p>
      </div>
    </HostShell>
  );
}
