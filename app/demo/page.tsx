import type { Metadata } from "next";
import Link from "next/link";
import { HostShell } from "@/components/host-shell";
import { Icon } from "@/components/icons";
import { lengthLabel, partLength, tourLength } from "@/lib/tour/length";
import { TOURS } from "@/lib/tour/tours";

export const metadata: Metadata = {
  title: "Demos",
  description: "The full YuleRSVP walkthrough and short refreshers. Nothing is sent or saved.",
};

/** One plain sentence per refresher (what you'll see). */
const SAY: Record<string, string> = {
  "create-card": "Pick a design, add the date and address, turn on Secret Santa and choose guests.",
  invite: "Send by email, or copy one link into the family group text, then see the guest's side.",
  "find-invitation": "A guest finds their invitation from the home page by email or phone, no link needed, and sees the phone line.",
  "gift-exchange": "A guest joins the Secret Santa, confirms an address and picks wishes with filters.",
  shop: "Unwrap who you're shopping for, filter gift ideas by price, check out and mark it bought.",
  "check-in": "See who still needs a gift, remind them once by email, or copy a message for your group text.",
  "video-party": "Party day: the countdown, the video room, joining by phone and Where's Santa on the globe.",
  "cook-together": "Load a recipe from a link, text or PDF, tidy it, then cook along one big step at a time.",
  "online-cooking-party": "An online-only cookie night from invite to cook-along.",
};

/** v6.12: "Demo" in the signed-in nav. The full tour and every refresher, with a sentence and a length. */
export default function DemoPage() {
  return (
    <HostShell eyebrow="Demo" title="See how it works" subtitle="Interactive walkthroughs with example people. Nothing is sent or saved.">
      {TOURS.map((t) => {
        const whole = tourLength(t);
        return (
          <div key={t.slug} className="space-y-8">
            <section className="surface flex flex-wrap items-center gap-4 p-5 sm:p-6" data-testid="demo-full">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold tracking-wide text-muted">Full tour · {lengthLabel(whole.seconds)}</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-pine">{t.title}</h2>
                <p className="mt-1 text-sm text-muted">{t.summary}</p>
              </div>
              <Link href={"/tour/" + t.slug} className="btn btn-primary">
                <Icon name="play" className="h-4 w-4" />
                Start the full tour
              </Link>
            </section>
            {t.parts && t.parts.length > 0 && (
              <section>
                <h2 className="font-display text-xl font-semibold text-pine">Just show me how to…</h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2" data-testid="demo-parts">
                  {t.parts.map((p) => (
                    <li key={p.id}>
                      <Link href={"/tour/" + t.slug + "?part=" + p.id} className="surface flex h-full items-start gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-lift">
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pine text-gold-300">
                          <Icon name="play" className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold text-pine">{p.title}</span>
                          <span className="mt-0.5 block text-sm text-muted">{SAY[p.id] ?? p.kind}</span>
                          <span className="mt-1 block text-xs font-semibold text-berry">{lengthLabel(partLength(t, p).seconds)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        );
      })}
    </HostShell>
  );
}
