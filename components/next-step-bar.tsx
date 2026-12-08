import Link from "next/link";
import type { NextStep } from "@/lib/next-step";

/** One cream bar under the card header: the single thing to do next (spec 0.5). */
export function NextStepBar({ step }: { step: NextStep }) {
  const external = step.href.startsWith("/");
  const cls = "btn btn-primary btn-sm shrink-0";
  return (
    <section
      aria-label="Next step"
      data-testid="next-step"
      className="mb-6 flex flex-col gap-3 rounded-2xl border border-gold/50 bg-parchment/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-berry uppercase">
          Next step{step.tag ? ` · ${step.tag}` : ""}
        </p>
        <p className="mt-1 font-semibold text-pine">{step.text}</p>
      </div>
      {external ? (
        <Link href={step.href} className={cls}>
          {step.button}
        </Link>
      ) : (
        <a href={step.href} className={cls}>
          {step.button}
        </a>
      )}
    </section>
  );
}
