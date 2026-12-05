import { HostShell } from "@/components/host-shell";

export function PageFallback({ label = "Loading…" }: { label?: string }) {
  return (
    <HostShell title="YuleRSVP">
      <p className="text-sm text-[#4a5748]">{label}</p>
    </HostShell>
  );
}
