"use client";

import { Icon } from "@/components/icons";

/**
 * v6.21: a simple "Get text reminders" button for guests who haven't asked for texts.
 * It takes them to the existing text sign-up (the same registered wording and checkbox).
 */
export function TextRemindersButton() {
  return (
    <div className="mt-4 flex justify-center" data-testid="get-text-reminders">
      <a
        href="#texts-signup"
        className="btn btn-outline"
        onClick={(e) => {
          const box = document.getElementById("texts-signup");
          if (!box) return;
          e.preventDefault();
          box.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
          const phone = box.querySelector<HTMLInputElement>('input[type="tel"]');
          window.setTimeout(() => phone?.focus({ preventScroll: true }), 400);
        }}
      >
        <Icon name="message" className="h-4 w-4" />
        Get text reminders
      </a>
    </div>
  );
}
