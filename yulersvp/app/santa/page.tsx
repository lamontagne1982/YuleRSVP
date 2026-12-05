import type { Metadata } from "next";
import { Suspense } from "react";
import { SantaTrackerLoader } from "@/components/santa/santa-tracker-loader";
import { TrackerLoading } from "@/components/santa/tracker-loading";
import { backLinkFor } from "@/lib/santa/return-path";
import "./santa.css";

export const metadata: Metadata = {
  title: "Santa Tracker",
  description:
    "Follow Santa's sleigh and all nine reindeer around a 3D globe on Christmas Eve, with a live countdown the rest of the year.",
};

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function SantaPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense
      fallback={
        <div className="santa-root fixed inset-0 overflow-hidden text-cream">
          <TrackerLoading />
        </div>
      }
    >
      <Tracker searchParams={searchParams} />
    </Suspense>
  );
}

async function Tracker({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const back = backLinkFor(first(sp.from));
  return (
    <div className="santa-root fixed inset-0 overflow-hidden text-cream">
      <SantaTrackerLoader
        backHref={back.href}
        backLabel={back.label}
        params={{
          mode: first(sp.mode),
          t: first(sp.t),
          speed: first(sp.speed),
          demoAt: first(sp.demoAt),
          view: first(sp.view),
          cam: first(sp.cam),
          motion: first(sp.motion),
        }}
      />
    </div>
  );
}
