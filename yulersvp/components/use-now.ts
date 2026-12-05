"use client";

import { useSyncExternalStore } from "react";

/* One shared 1-second clock. The server and hydration snapshot is null, so markup always matches. */
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(callback: () => void) {
  listeners.add(callback);
  if (timer === undefined) timer = setInterval(() => listeners.forEach((l) => l()), 1000);
  return () => {
    listeners.delete(callback);
    if (listeners.size === 0 && timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}
const getSnapshot = () => Math.floor(Date.now() / 1000) * 1000;
const getServerSnapshot = () => null;

/** Current time in ms, ticking each second; null during SSR and hydration. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
