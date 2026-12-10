"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";

export function CopyButton({
  text,
  label = "Copy link",
  className = "",
  iconClassName = "h-3.5 w-3.5",
  toastMessage = "Invite link copied",
  onCopied,
}: {
  /** v6.12: called after a copy (e.g. to note a group-text reminder). */
  onCopied?: () => void;
  text: string;
  label?: string;
  className?: string;
  iconClassName?: string;
  toastMessage?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    toast(toastMessage);
    onCopied?.();
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button type="button" onClick={copy} title={text} className={className}>
      <Icon name={copied ? "check" : "copy"} className={iconClassName} />
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
