import { HostShell } from "@/components/host-shell";

/** Skeleton shown while a host page streams in. */
export function PageFallback({ label = "Loading…" }: { label?: string }) {
  return (
    <HostShell
      bare
      title={<span className="inline-block h-9 w-64 animate-pulse rounded-lg bg-line/40" />}
      subtitle={<span className="sr-only">{label}</span>}
    >
      <div className="space-y-4" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="surface flex gap-4 p-4">
            <div className="h-20 w-20 shrink-0 animate-pulse rounded-xl bg-line/30" />
            <div className="flex-1 space-y-3 py-1">
              <div className="h-4 w-1/3 animate-pulse rounded bg-line/40" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-line/30" />
              <div className="h-2 w-full animate-pulse rounded-full bg-line/25" />
            </div>
          </div>
        ))}
      </div>
    </HostShell>
  );
}
