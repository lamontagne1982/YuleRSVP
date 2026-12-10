"use client";

import { useSyncExternalStore } from "react";

/**
 * v6.17: is this visitor signed in? The public demos never call Supabase, so this only looks
 * for the Auth session cookie (sb-<project>-auth-token, possibly chunked) that the app itself
 * sets. It is a hint for wording only (which button the ending shows); nothing is read from it.
 */
const COOKIE = /(?:^|;\s*)sb-[^=;]*-auth-token(?:\.\d+)?=/;

export function hasSessionCookie(): boolean {
  return typeof document !== "undefined" && COOKIE.test(document.cookie);
}

const subscribe = () => () => {};

export function useSignedIn(): boolean {
  return useSyncExternalStore(subscribe, hasSessionCookie, () => false);
}
