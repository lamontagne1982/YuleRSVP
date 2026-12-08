"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { formatBudget, normalizeWishUrl } from "@/lib/gift";
import { IDEA_CATEGORIES, ideasFor, MAX_WISHES, type IdeaCategory } from "@/lib/gift-ideas";
import type { WishlistItem } from "@/lib/types";
import { saveWishlist } from "./actions";

type Status = "idle" | "saving" | "saved" | "error";

/**
 * v6.6 wish list (spec 8.1): tap idea chips grouped by budget, or add "Something
 * else" with an optional link and size/color. Autosaves after a short pause.
 * Only the guest's own Secret Santa can read it (enforced in the database).
 */
export function WishChips({
  token,
  initial,
  budget,
  currency,
  category,
  giftWord,
}: {
  token: string;
  initial: WishlistItem[];
  budget: number | string | null;
  currency: string;
  category: string;
  giftWord: string;
}) {
  const [picks, setPicks] = useState<WishlistItem[]>(initial);
  const [status, setStatus] = useState<Status>("idle");
  const [filter, setFilter] = useState<IdeaCategory | "all">("all");
  const [other, setOther] = useState("");
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [showLink, setShowLink] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(picks);
  const first = useRef(true);

  const ideas = ideasFor(budget, category);
  const shown = filter === "all" ? ideas : ideas.filter((i) => i.category === filter);
  const cats = IDEA_CATEGORIES.filter((c) => ideas.some((i) => i.category === c.id));
  const limit = formatBudget(budget, currency);
  const pickedIds = new Set(picks.map((p) => p.idea_id).filter(Boolean));

  async function save(list: WishlistItem[]) {
    setStatus("saving");
    const result = await saveWishlist(token, list);
    if (result.error) {
      setStatus("error");
      setSaveError(result.error);
      return;
    }
    setSaveError(null);
    if (latest.current === list) setStatus("saved");
  }

  useEffect(() => {
    latest.current = picks;
    if (first.current) {
      first.current = false;
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(picks), 600);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save is stable enough; picks drives autosave
  }, [picks]);

  function toggleIdea(id: string, label: string) {
    setError(null);
    setPicks((list) => {
      if (list.some((p) => p.idea_id === id)) return list.filter((p) => p.idea_id !== id);
      if (list.length >= MAX_WISHES) {
        setError(`Your list holds ${MAX_WISHES} items.`);
        return list;
      }
      return [...list, { label, url: null, kind: "idea", idea_id: id }];
    });
  }

  function addOther(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    let label = other.trim();
    let url = link.trim();
    // Pasting a link into the main field moves it to the link field.
    if (!url && /^(https?:\/\/|www\.)\S+$/i.test(label)) {
      setLink(label);
      setOther("");
      setShowLink(true);
      setError("What is it? Add a few words, like “blue scarf”.");
      return;
    }
    if (!label) return;
    if (label.length > 200) label = label.slice(0, 200);
    let clean: string | null = null;
    if (url) {
      clean = normalizeWishUrl(url);
      if (!clean) {
        setError("That link doesn't look right.");
        return;
      }
      url = clean;
    }
    if (picks.length >= MAX_WISHES) {
      setError(`Your list holds ${MAX_WISHES} items.`);
      return;
    }
    setPicks((list) => [...list, { label, url: clean, kind: "custom", note: note.trim() || null }]);
    setOther("");
    setLink("");
    setNote("");
  }

  return (
    <div className="mt-5" data-testid="wish-chips">
      <p className="font-display text-lg font-semibold text-pine">Help your {giftWord} shop</p>
      <p className="text-sm text-muted">Tap a few ideas you&apos;d love, or add your own. Only your {giftWord} will see this.</p>

      <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 text-xs" role="group" aria-label="Idea categories">
        <span className="shrink-0 font-semibold text-muted">{limit ? `Ideas up to ${limit}` : "Ideas"}</span>
        {[{ id: "all" as const, label: "All" }, ...cats].map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={filter === c.id}
            onClick={() => setFilter(c.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 font-semibold ring-1 transition ${filter === c.id ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-pine/40"}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <ul className="mt-3 flex flex-wrap gap-2">
        {shown.map((idea) => {
          const on = pickedIds.has(idea.id);
          return (
            <li key={idea.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggleIdea(idea.id, idea.label)}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${on ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-gold"}`}
              >
                <Icon name={on ? "check" : "plus"} className="h-3.5 w-3.5" strokeWidth={2.6} />
                {idea.label}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-5">
        <p className="text-sm font-semibold text-pine">Your picks ({picks.length})</p>
        {picks.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Nothing yet. Tap an idea above.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line/50 rounded-2xl bg-white ring-1 ring-line/60">
            {picks.map((p, i) => (
              <li key={`${p.idea_id ?? "c"}-${i}`} className="flex items-center gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1 text-sm">
                  <span className="text-pine">{p.kind === "custom" ? <>Something else: &ldquo;{p.label}&rdquo;</> : p.label}</span>
                  {p.note && <span className="block text-xs text-muted">{p.note}</span>}
                  {p.url && <span className="block truncate text-xs text-muted">{p.url}</span>}
                </span>
                <button
                  type="button"
                  onClick={() => setPicks((list) => list.filter((_, j) => j !== i))}
                  className="icon-btn h-9 w-9 text-muted hover:bg-berry/10 hover:text-berry"
                  aria-label={`Remove ${p.label}`}
                >
                  <Icon name="x" className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {picks.length >= 8 && <p className="mt-1.5 text-xs text-muted">A handful of ideas is plenty.</p>}
      </div>

      <form onSubmit={addOther} className="mt-4">
        <div className="flex gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Something else</span>
            <input value={other} onChange={(e) => setOther(e.target.value)} maxLength={200} placeholder="Something else" className="input" />
          </label>
          <button type="submit" className="btn btn-outline" disabled={!other.trim()}>
            Add
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {!showLink && (
            <button type="button" className="font-semibold text-berry hover:underline" onClick={() => setShowLink(true)}>
              Add a link
            </button>
          )}
          {!showNote && (
            <button type="button" className="font-semibold text-berry hover:underline" onClick={() => setShowNote(true)}>
              Add a size or color
            </button>
          )}
        </div>
        {showLink && (
          <label className="field-label mt-2">
            Link <span className="font-normal text-muted">(optional)</span>
            <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" maxLength={500} placeholder="https://" className="input" />
          </label>
        )}
        {showNote && (
          <label className="field-label mt-2">
            Size or color <span className="font-normal text-muted">(optional)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="Size M, dark green" className="input" />
          </label>
        )}
      </form>

      <p className="mt-3 min-h-5 text-xs" role="status" aria-live="polite">
        {error ? (
          <span className="text-berry">{error}</span>
        ) : status === "saving" ? (
          <span className="text-muted">Saving…</span>
        ) : status === "saved" ? (
          <span className="inline-flex items-center gap-1 font-semibold text-pine"><Icon name="check" className="h-3.5 w-3.5" /> Saved</span>
        ) : status === "error" ? (
          <span className="text-berry">
            Couldn&apos;t save{saveError ? `: ${saveError}` : "."}{" "}
            <button type="button" className="font-semibold underline" onClick={() => void save(picks)}>Try again</button>
          </span>
        ) : null}
      </p>
    </div>
  );
}
