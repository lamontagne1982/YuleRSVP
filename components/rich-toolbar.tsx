"use client";

import { useRef, useState } from "react";
import { RichText } from "@/lib/rich-text";

/**
 * v6.24: the note box with Bold, Italic, Bulleted list and Link. The buttons add the marks around the
 * selected words; the preview under the box shows how guests will see it.
 */
export function RichNoteField({
  name,
  defaultValue,
  format: initialFormat,
  placeholder,
  maxLength = 1000,
  rows = 3,
}: {
  name: string;
  defaultValue: string;
  format: "plain" | "basic";
  placeholder?: string;
  maxLength?: number;
  rows?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [format, setFormat] = useState(initialFormat);
  const wrap = (before: string, after: string, fallback: string) => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const picked = value.slice(s, e) || fallback;
    const next = value.slice(0, s) + before + picked + after + value.slice(e);
    if (next.length > maxLength) return;
    setValue(next);
    setFormat("basic");
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + picked.length);
    });
  };
  const list = () => {
    const el = ref.current;
    if (!el) return;
    const s = value.lastIndexOf("\n", el.selectionStart - 1) + 1;
    const e = value.indexOf("\n", el.selectionEnd);
    const end = e === -1 ? value.length : e;
    const block = value.slice(s, end) || "First thing";
    const lines = block.split("\n").map((l) => (/^\s*-\s/.test(l) ? l : "- " + l));
    const next = value.slice(0, s) + lines.join("\n") + value.slice(end);
    if (next.length > maxLength) return;
    setValue(next);
    setFormat("basic");
  };
  const link = () => {
    const url = window.prompt("Paste the link (it starts with https://)");
    if (!url) return;
    if (!/^https:\/\/\S+$/.test(url.trim())) {
      window.alert("Links need to start with https://");
      return;
    }
    wrap("[", "](" + url.trim() + ")", "link words");
  };
  const btn = "inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm text-pine hover:bg-parchment";
  return (
    <div data-testid="rich-note">
      <div className="mt-1 flex flex-wrap items-center gap-1 rounded-t-xl border border-b-0 border-line/70 bg-white/70 px-1.5 py-1" role="toolbar" aria-label="Formatting">
        <button type="button" className={btn + " font-bold"} onClick={() => wrap("**", "**", "bold words")} title="Make the selected words bold" data-testid="rich-bold">
          Bold
        </button>
        <button type="button" className={btn + " italic"} onClick={() => wrap("*", "*", "slanted words")} title="Make the selected words slanted (italic)" data-testid="rich-italic">
          Italic
        </button>
        <button type="button" className={btn} onClick={list} title="Start a bulleted list" data-testid="rich-list">
          Bulleted list
        </button>
        <button type="button" className={btn} onClick={link} title="Add a link to a web page" data-testid="rich-link">
          Add a link
        </button>
      </div>
      <textarea ref={ref} name={name} rows={rows} maxLength={maxLength} value={value} onChange={(e) => setValue(e.target.value)} className="input rounded-t-none" placeholder={placeholder} data-testid="rich-input" />
      <input type="hidden" name="message_format" value={format} />
      {format === "basic" && value.trim() && (
        <div className="mt-2 rounded-xl bg-parchment/50 px-3 py-2 text-sm font-normal text-ink" data-testid="rich-preview">
          <span className="block text-xs font-semibold text-muted">How guests see it</span>
          <RichText text={value} format="basic" />
        </div>
      )}
    </div>
  );
}
