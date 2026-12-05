"use client";

import { useEffect } from "react";
import { toast } from "@/components/toaster";

/**
 * Shows a toast for a server-action redirect (e.g. ?notice=removed) once,
 * then strips `notice` from the address bar so a refresh doesn't repeat it.
 */
export function FlashToast({
  message,
  tone = "success",
}: {
  message: string;
  tone?: "success" | "error" | "info";
}) {
  useEffect(() => {
    toast(message, tone);
    const url = new URL(window.location.href);
    if (url.searchParams.has("notice")) {
      url.searchParams.delete("notice");
      window.history.replaceState(window.history.state, "", url.toString());
    }
  }, [message, tone]);
  return null;
}
