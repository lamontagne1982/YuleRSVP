"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { addBreakout, removeBreakout, updateBreakout, type BreakoutDraft } from "@/app/cards/[id]/breakout-actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { BREAKOUT_MAX, BREAKOUT_SUGGESTIONS, type BreakoutRoom } from "@/lib/breakouts";

export type BreakoutGuest = { id: string; name: string };
/** "Branch rooms": a contact group with 3 or more guests on this card. */
export type BranchSuggestion = { name: string; invitationIds: string[] };

/**
 * v6.7 Virtual gathering → "Breakout rooms" (spec 12.2). The row explains the idea;
 * "Set up rooms" opens a sheet to add, rename, open or close rooms and pick who can join.
 */
export function BreakoutRoomsRow({
  cardId,
  rooms,
  guests,
  branches,
}: {
  cardId: string;
  rooms: BreakoutRoom[];
  guests: BreakoutGuest[];
  branches: BranchSuggestion[];
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const openCount = rooms.filter((r) => r.open).length;
  return (
    <div className="mt-4 border-t border-line/50 pt-4" data-testid="breakout-row">
      <p className="text-sm font-semibold">Breakout rooms</p>
      <p className="mt-0.5 text-xs leading-relaxed text-muted">
        Split a big gathering into smaller video rooms, like each branch of the family, a kids&rsquo; room or a cooking room. Anyone can hop back to the main room at any time.
      </p>
      {rooms.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {rooms.map((r) => (
            <li key={r.id} className={`chip ${r.open ? "border-pine/15 bg-pine/10 text-pine" : "text-muted"}`}>
              {r.emoji ? `${r.emoji} ` : ""}
              {r.name}
              {!r.open && " (closed)"}
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn btn-outline btn-sm mt-3" onClick={() => setOpen(true)} data-testid="breakout-setup-open">
        <Icon name="users" className="h-4 w-4" />
        {rooms.length > 0 ? `Change rooms (${openCount} open)` : "Set up rooms"}
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-pine-950/50 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Breakout rooms">
          <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-cream shadow-lift sm:rounded-3xl">
            <div className="flex items-center gap-2 border-b border-line/60 py-2 pr-2 pl-5">
              <h2 className="flex-1 font-display text-lg font-semibold">Breakout rooms</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-xl p-2 text-muted hover:bg-parchment hover:text-pine">
                <Icon name="x" className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <BreakoutSetup cardId={cardId} rooms={rooms} guests={guests} branches={branches} />
            </div>
            <div className="border-t border-line/60 p-4">
              <button type="button" className="btn btn-pine w-full" onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BreakoutSetup({ cardId, rooms, guests, branches }: { cardId: string; rooms: BreakoutRoom[]; guests: BreakoutGuest[]; branches: BranchSuggestion[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [newName, setNewName] = useState("");
  const names = new Set(rooms.map((r) => r.name.toLowerCase()));
  const full = rooms.length >= BREAKOUT_MAX;
  const run = (fn: () => Promise<{ ok: boolean; message: string | null; error: string | null }>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        if (r.message && r.message !== "Saved.") toast(r.message, "success");
        router.refresh();
      } else toast(r.error ?? "Something went wrong.", "error");
    });
  const suggestions = [
    ...BREAKOUT_SUGGESTIONS.map((s) => ({ name: s.name, emoji: s.emoji, grownUp: s.grownUp === true, only: null as string[] | null })),
    ...branches.map((b) => ({ name: b.name, emoji: "🌳", grownUp: false, only: b.invitationIds })),
  ].filter((s) => !names.has(s.name.toLowerCase()));

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Rooms only show inside the video room, and guests can&rsquo;t go in until the party room is open. Everyone starts in the main room and can come back with one tap.
      </p>

      {suggestions.length > 0 && !full && (
        <div>
          <p className="text-sm font-semibold">Suggested rooms</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s.name}
                type="button"
                disabled={pending}
                onClick={() => run(() => addBreakout(cardId, { name: s.name, emoji: s.emoji, grownUp: s.grownUp, only: s.only }))}
                className="flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold ring-1 ring-line/70 hover:ring-pine/40 disabled:opacity-60"
              >
                <Icon name="plus" className="h-3.5 w-3.5 text-berry" />
                {s.emoji} {s.name}
              </button>
            ))}
          </div>
          {branches.length > 0 && <p className="mt-1.5 text-xs text-muted">🌳 rooms come from your contact groups with 3 or more guests on this card.</p>}
        </div>
      )}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const name = newName.trim();
          if (!name) return;
          run(() => addBreakout(cardId, { name, grownUp: /kid/i.test(name) }));
          setNewName("");
        }}
      >
        <label className="sr-only" htmlFor="new-room-name">
          Room name
        </label>
        <input id="new-room-name" className="input flex-1" maxLength={40} placeholder="Add a room, like Smith family" value={newName} onChange={(e) => setNewName(e.target.value)} disabled={full} />
        <button type="submit" className="btn btn-outline" disabled={pending || full || !newName.trim()}>
          Add
        </button>
      </form>
      {full && <p className="text-xs text-muted">That&rsquo;s the most rooms ({BREAKOUT_MAX}) for one party.</p>}

      {rooms.length === 0 ? (
        <p className="rounded-xl bg-cream-50 px-4 py-3 text-sm text-muted">No rooms yet. Tap a suggestion or add your own.</p>
      ) : (
        <ul className="space-y-3">
          {rooms.map((r) => (
            <RoomEditor key={`${r.id}:${r.name}:${r.open}:${(r.only ?? []).length}:${r.grownUp}`} room={r} guests={guests} pending={pending} onSave={(d) => run(() => updateBreakout(cardId, r.id, d))} onRemove={() => run(() => removeBreakout(cardId, r.id))} />
          ))}
        </ul>
      )}
    </div>
  );
}

function RoomEditor({
  room,
  guests,
  pending,
  onSave,
  onRemove,
}: {
  room: BreakoutRoom;
  guests: BreakoutGuest[];
  pending: boolean;
  onSave: (d: BreakoutDraft) => void;
  onRemove: () => void;
}) {
  const [name, setName] = useState(room.name);
  const [only, setOnly] = useState<string[] | null>(room.only);
  const draft = (patch: Partial<BreakoutDraft>): BreakoutDraft => ({ name, emoji: room.emoji, grownUp: room.grownUp, only, open: room.open, ...patch });
  return (
    <li className="rounded-2xl bg-white p-4 ring-1 ring-line/60">
      <div className="flex items-center gap-2">
        <span className="text-xl" aria-hidden="true">
          {room.emoji || "🚪"}
        </span>
        <label className="sr-only" htmlFor={`room-${room.id}`}>
          Room name
        </label>
        <input
          id={`room-${room.id}`}
          className="input min-w-0 flex-1"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() && name.trim() !== room.name && onSave(draft({ name: name.trim() }))}
        />
      </div>
      <div className="mt-3 grid gap-2 text-sm">
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" className="h-5 w-5 accent-pine" checked={room.open} disabled={pending} onChange={(e) => onSave(draft({ open: e.target.checked }))} />
          <span>
            <span className="font-semibold">Open</span>
            <span className="block text-xs text-muted">{room.open ? "Guests can see and join it once the party room opens." : "Closed. Guests don't see it until you open it."}</span>
          </span>
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" className="h-5 w-5 accent-pine" checked={room.grownUp} disabled={pending} onChange={(e) => onSave(draft({ grownUp: e.target.checked }))} />
          <span>
            <span className="font-semibold">Grown-up recommended</span>
            <span className="block text-xs text-muted">Shows a reminder that a grown-up should be in the room. Rooms are never recorded.</span>
          </span>
        </label>
        <fieldset className="mt-1">
          <legend className="font-semibold">Who can join</legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {[
              { k: "anyone", label: "Anyone" },
              { k: "only", label: "Only these guests" },
            ].map((o) => (
              <label
                key={o.k}
                className="flex min-h-11 cursor-pointer items-center rounded-full bg-cream-50 px-4 text-sm ring-1 ring-line/70 has-[:checked]:bg-pine has-[:checked]:text-cream has-[:checked]:ring-pine"
              >
                <input
                  type="radio"
                  className="sr-only"
                  name={`who-${room.id}`}
                  checked={o.k === "anyone" ? only === null : only !== null}
                  onChange={() => {
                    if (o.k === "anyone") {
                      setOnly(null);
                      onSave(draft({ only: null }));
                    } else setOnly(only ?? []);
                  }}
                />
                <span className="font-semibold">{o.label}</span>
              </label>
            ))}
          </div>
          {only !== null && (
            <div className="mt-2 rounded-xl bg-cream-50 p-3">
              {guests.length === 0 ? (
                <p className="text-xs text-muted">Add guests to the card first.</p>
              ) : (
                <ul className="grid max-h-48 gap-1 overflow-y-auto sm:grid-cols-2">
                  {guests.map((g) => (
                    <li key={g.id}>
                      <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="h-4.5 w-4.5 accent-pine"
                          checked={only.includes(g.id)}
                          onChange={(e) => setOnly(e.target.checked ? [...only, g.id] : only.filter((x) => x !== g.id))}
                        />
                        {g.name}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" className="btn btn-sm btn-pine mt-2" disabled={pending} onClick={() => onSave(draft({ only }))}>
                Save who can join ({only.length})
              </button>
              <p className="mt-1 text-xs text-muted">Hosts can always join every room.</p>
            </div>
          )}
        </fieldset>
      </div>
      <button type="button" className="mt-3 text-sm font-semibold text-berry hover:underline" disabled={pending} onClick={onRemove}>
        Remove this room
      </button>
    </li>
  );
}
