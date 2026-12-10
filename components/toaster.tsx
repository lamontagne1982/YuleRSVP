"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";

type Tone = "success" | "error" | "info";
/** v6.15: an optional button ("Undo") and how long the toast stays. */
export type ToastOptions = { action?: { label: string; onClick: () => void | Promise<void> }; ms?: number };
type ToastItem = { id: number; message: string; tone: Tone; action?: ToastOptions["action"]; ms: number };

const EVENT = "yulersvp:toast";

/** Show a short confirmation. Call from client components only. */
export function toast(message: string, tone: Tone = "success", options: ToastOptions = {}) {
  window.dispatchEvent(
    new CustomEvent<{ message: string; tone: Tone } & ToastOptions>(EVENT, {
      detail: { message, tone, ...options },
    }),
  );
}

/** Mounted once in app/layout.tsx. */
export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    let next = 1;
    function onToast(event: Event) {
      const { message, tone, action, ms } = (event as CustomEvent<{ message: string; tone: Tone } & ToastOptions>).detail;
      const id = next++;
      const stay = ms ?? 3800;
      setItems((list) => [...list.slice(-2), { id, message, tone, action, ms: stay }]);
      window.setTimeout(() => {
        setItems((list) => list.filter((item) => item.id !== id));
      }, stay);
    }
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      data-toaster=""
      className="pointer-events-none fixed inset-x-0 bottom-5 z-[100] flex flex-col items-center gap-2 px-4"
    >
      {items.map((item) => (
        <div
          key={item.id}
          role="status"
          className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-pine-950/95 py-2.5 pr-5 pl-3 text-sm text-cream shadow-lift ring-1 ring-white/10 motion-safe:animate-toast-in"
        >
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
              item.tone === "error"
                ? "bg-berry"
                : item.tone === "info"
                  ? "bg-gold text-pine-950"
                  : "bg-pine-600"
            }`}
          >
            <Icon
              name={item.tone === "error" ? "x" : item.tone === "info" ? "sparkle" : "check"}
              className="h-3.5 w-3.5"
              strokeWidth={2.6}
            />
          </span>
          {item.message}
          {item.action && (
            <button
              type="button"
              data-testid="toast-action"
              className="ml-1 rounded-full bg-gold px-3 py-1 text-xs font-semibold text-pine-950 hover:bg-gold-300"
              onClick={async () => {
                setItems((list) => list.filter((x) => x.id !== item.id));
                await item.action?.onClick();
              }}
            >
              {item.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
