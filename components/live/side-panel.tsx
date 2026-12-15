"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";

export type ChatLine = { id: string; from: string; mine: boolean; text: string; at: number };
export type PersonRow = {
  identity: string;
  name: string;
  from: string | null;
  isHost: boolean;
  isLocal: boolean;
  partyCam: boolean;
  micMuted: boolean;
  hand: boolean;
  spotlit: boolean;
  /** v6.23: during Yule Know It, the place and points ("2 · 410"). */
  score?: string | null;
  /** v6.23: a phone guest's player key ("phone-…"), for naming them and answering for them. */
  phoneKey?: string | null;
};

/** v6.23: the host's phone guest tools in the People panel while a game is on. */
export type PhoneTools = { canAnswer: boolean; onAnswer: (key: string, choice: number) => void; onName: (key: string, name: string) => void };

/** Right-hand drawer (bottom sheet on phones): Chat and People. */
export function SidePanel({
  tab,
  onTab,
  onClose,
  messages,
  onSend,
  sending,
  people,
  isHost,
  onModerate,
  phoneTools = null,
}: {
  phoneTools?: PhoneTools | null;
  tab: "chat" | "people";
  onTab: (t: "chat" | "people") => void;
  onClose: () => void;
  messages: ChatLine[];
  onSend: (text: string) => void;
  sending: boolean;
  people: PersonRow[];
  isHost: boolean;
  onModerate: (identity: string, action: "mute" | "remove" | "spotlight" | "unspotlight" | "lower", name: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [naming, setNaming] = useState<{ key: string; name: string } | null>(null);
  const [answering, setAnswering] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tab === "chat") listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length, tab]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const q = query.trim().toLowerCase();
  const shown = q ? people.filter((p) => `${p.name} ${p.from ?? ""}`.toLowerCase().includes(q)) : people;

  return (
    <aside
      aria-label={tab === "chat" ? "Chat" : "People"}
      className="absolute inset-x-0 bottom-0 z-50 flex h-[56dvh] flex-col rounded-t-3xl bg-pine-950/95 text-cream shadow-[0_-20px_60px_-20px_rgb(0_0_0/0.9)] ring-1 ring-white/10 backdrop-blur-xl motion-safe:animate-toast-in sm:inset-y-3 sm:right-3 sm:left-auto sm:h-auto sm:w-[22rem] sm:rounded-3xl"
    >
      <div className="flex items-center gap-1 border-b border-white/10 p-2">
        {(["chat", "people"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onTab(t)}
            aria-pressed={tab === t}
            className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition ${tab === t ? "bg-white/10 text-cream" : "text-cream/60 hover:text-cream"}`}
          >
            {t === "chat" ? "Chat" : `People · ${people.length}`}
          </button>
        ))}
        <button type="button" onClick={onClose} aria-label="Close panel" className="rounded-xl p-2 text-cream/70 hover:bg-white/10 hover:text-cream">
          <Icon name="x" className="h-4 w-4" />
        </button>
      </div>

      {tab === "chat" ? (
        <>
          <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
            {messages.length === 0 ? (
              <p className="mt-10 text-center text-sm text-cream/55">
                Say hello! Messages are seen by everyone in the room right now and aren&apos;t saved.
              </p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className={`flex flex-col ${m.mine ? "items-end" : "items-start"}`}>
                  <span className="mb-0.5 text-[11px] text-cream/50">{m.mine ? "You" : m.from}</span>
                  <span
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm break-words ${m.mine ? "rounded-br-md bg-gold text-pine-950" : "rounded-bl-md bg-white/10"}`}
                  >
                    {m.text}
                  </span>
                </div>
              ))
            )}
          </div>
          <form
            className="flex gap-2 border-t border-white/10 p-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]"
            onSubmit={(e) => {
              e.preventDefault();
              const text = draft.trim();
              if (!text) return;
              onSend(text.slice(0, 500));
              setDraft("");
            }}
          >
            <label className="sr-only" htmlFor="room-chat">
              Message everyone
            </label>
            <input
              id="room-chat"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={500}
              placeholder="Message everyone"
              autoComplete="off"
              className="min-w-0 flex-1 rounded-full bg-white/10 px-4 py-2.5 text-sm text-cream placeholder:text-cream/40 focus:bg-white/15 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Send"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-gold text-pine-950 disabled:opacity-40"
            >
              <Icon name="send" className="h-4 w-4" />
            </button>
          </form>
        </>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          {people.length > 8 && (
            <div className="px-3 pt-3">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find someone"
                aria-label="Find someone"
                className="w-full rounded-full bg-white/10 px-4 py-2 text-sm text-cream placeholder:text-cream/40 focus:outline-none"
              />
            </div>
          )}
          <ul className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
            {shown.map((p) => (
              <li key={p.identity} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl px-2 py-2 hover:bg-white/[0.04]" data-testid="person-row">
                <Avatar name={p.name} className="h-9 w-9 shrink-0 text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    <span className="truncate">{p.name}{p.isLocal ? " (you)" : ""}</span>
                    {p.hand && (
                      <span className="shrink-0 text-gold-300">
                        <Icon name="hand" className="h-3.5 w-3.5" />
                        <span className="sr-only">Hand raised</span>
                      </span>
                    )}
                    {p.spotlit && (
                      <span className="shrink-0 text-gold-300">
                        <Icon name="pinPerson" className="h-3.5 w-3.5" />
                        <span className="sr-only">Spotlighted</span>
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-cream/55">
                    {p.partyCam ? "Party cam" : p.isHost ? "Host" : p.from || "Guest"}
                  </span>
                </span>
                {p.score && (
                  <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-xs font-bold text-gold-300" data-testid="person-score">
                    {p.score}
                  </span>
                )}
                <Icon name={p.micMuted ? "micOff" : "mic"} className={`h-4 w-4 shrink-0 ${p.micMuted ? "text-[#f2a7a7]" : "text-cream/60"}`} />
                {isHost && !p.isLocal && (
                  <span className="flex shrink-0 gap-1">
                    {p.hand && (
                      <button type="button" onClick={() => onModerate(p.identity, "lower", p.name)} className="room-mini-btn" aria-label={`Lower ${p.name}'s hand`}>
                        <Icon name="hand" className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {!p.micMuted && (
                      <button type="button" onClick={() => onModerate(p.identity, "mute", p.name)} className="room-mini-btn" aria-label={`Mute ${p.name}`}>
                        <Icon name="micOff" className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onModerate(p.identity, p.spotlit ? "unspotlight" : "spotlight", p.name)}
                      className="room-mini-btn"
                      aria-label={p.spotlit ? `Stop spotlighting ${p.name}` : `Spotlight ${p.name}`}
                    >
                      <Icon name="pinPerson" className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
                {isHost && phoneTools && p.phoneKey && (
                  <div className="flex w-full flex-wrap items-center gap-1.5 pl-12" data-testid="phone-tools">
                    {naming?.key === p.phoneKey ? (
                      <form
                        className="flex w-full gap-1.5"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const name = naming.name.trim().slice(0, 40);
                          if (name) phoneTools.onName(naming.key, name);
                          setNaming(null);
                        }}
                      >
                        <input
                          autoFocus
                          value={naming.name}
                          maxLength={40}
                          onChange={(e) => setNaming({ key: naming.key, name: e.target.value })}
                          aria-label={"Name for " + p.name}
                          placeholder="Their name for the scores"
                          className="min-w-0 flex-1 rounded-full bg-white/10 px-3 py-1.5 text-sm text-cream placeholder:text-cream/40 focus:outline-none"
                        />
                        <button type="submit" className="btn btn-sm btn-gold">Save the name</button>
                      </form>
                    ) : (
                      <button type="button" className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold hover:bg-white/15" onClick={() => setNaming({ key: p.phoneKey as string, name: "" })} data-testid="phone-name">
                        Name this phone guest
                      </button>
                    )}
                    {phoneTools.canAnswer && naming?.key !== p.phoneKey && (
                      answering === p.phoneKey ? (
                        <span className="flex items-center gap-1">
                          <span className="text-xs text-cream/75">Their answer</span>
                          {[0, 1, 2, 3].map((i) => (
                            <button
                              key={i}
                              type="button"
                              className="h-8 w-8 rounded-full bg-gold text-sm font-bold text-pine-950"
                              aria-label={"Answer " + (i + 1) + " for " + p.name}
                              onClick={() => {
                                phoneTools.onAnswer(p.phoneKey as string, i);
                                setAnswering(null);
                              }}
                              data-testid={"phone-answer-" + (i + 1)}
                            >
                              {i + 1}
                            </button>
                          ))}
                        </span>
                      ) : (
                        <button type="button" className="rounded-full bg-gold px-2.5 py-1 text-xs font-bold text-pine-950" onClick={() => setAnswering(p.phoneKey as string)} data-testid="phone-answer-for">
                          Answer for a phone guest
                        </button>
                      )
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
