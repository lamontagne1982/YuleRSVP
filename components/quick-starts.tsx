import Link from "next/link";
import { Icon } from "@/components/icons";
import { QUICK_STARTS } from "@/lib/quick-starts";

/**
 * v6.7 "Start from": six quick starts at the top of New card. Each is a link that
 * refills the form (nothing is saved until the host saves).
 */
export function QuickStartRow({ active, category = "christmas" }: { active: string | null; category?: string }) {
  // v6.22: the Christmas quick starts (Secret Santa) only show while Christmas is the selected kind.
  const starts = QUICK_STARTS.filter((q) => q.values.category !== "christmas" || category === "christmas");
  return (
    <section aria-labelledby="quick-start-heading" className="surface p-5 sm:p-6" data-testid="quick-starts">
      <h2 id="quick-start-heading" className="font-display text-xl font-semibold">
        Start from
      </h2>
      <p className="mt-1 text-sm text-muted">Pick the closest one and we&rsquo;ll fill in the form. You can change everything before you save.</p>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {starts.map((q) => {
          const on = active === q.id;
          return (
            <Link
              key={q.id}
              href={q.id === "scratch" ? "/cards/new?start=scratch" : `/cards/new?start=${q.id}`}
              scroll={false}
              aria-current={on ? "true" : undefined}
              className={`flex min-h-20 items-start gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
                on ? "border-berry bg-white shadow-card" : "border-line/60 bg-cream-50 hover:border-pine/40"
              }`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${on ? "bg-berry text-cream" : "bg-parchment text-berry"}`}>
                <Icon name={q.icon} className="h-4.5 w-4.5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-pine">{q.title}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted">{q.line}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
