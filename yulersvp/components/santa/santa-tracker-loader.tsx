"use client";

import dynamic from "next/dynamic";
import { TrackerLoading } from "./tracker-loading";

/**
 * Client-only entry for the tracker. Everything in it depends on the viewer's
 * clock, screen and WebGL support, so it is never server-rendered, and its code
 * (plus three.js, loaded later by the globe) only ships on /santa.
 */
export const SantaTrackerLoader = dynamic(
  () => import("./santa-tracker").then((m) => m.SantaTracker),
  { ssr: false, loading: () => <TrackerLoading /> },
);
