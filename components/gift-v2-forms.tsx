"use client";

import { useActionState, useMemo, useState } from "react";
import { giftAddPeople, giftFixAdd, giftFixRemove, giftSaveGroup } from "@/app/cards/[id]/gift-actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { idleAction, type ActionResult } from "@/lib/form-state";
import { drawFeasible } from "@/lib/gift-v2";

type Action = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

function useToastAction(action: Action, onOk?: () => void) {
  return useActionState(async (prev: ActionResult, formData: FormData) => {
    const result = await action(prev, formData);
    if (result.error) toast(result.error, "error");
    else {
      if (result.message) toast(result.message, "success");
      onOk?.();
    }
    return result;
  }, idleAction);
}

export type PickPerson = { id: string; name: string; note?: string };

/** Fast start: tick guests already on the card, or type names. */
export function GiftAddPeopleForm({ cardId, candidates }: { cardId: string; candidates: PickPerson[] }) {
  const [names, setNames] = useState("");
  const [, run, pending] = useToastAction(giftAddPeople, () => setNames(""));
  return (
    <form action={run} className="space-y-4">
      <input type="hidden" name="card_id" value={cardId} />
      {candidates.length > 0 && (
        <fieldset>
          <legend className="text-sm font-semibold">Guests already on this card</legend>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {candidates.map((p) => (
              <li key={p.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-line/60 has-[:checked]:ring-2 has-[:checked]:ring-pine">
                  <input type="checkbox" name="invitation_ids" value={p.id} className="h-5 w-5 shrink-0 accent-pine" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.name}</span>
                    {p.note && <span className="block text-xs text-muted">{p.note}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      <div>
        <label htmlFor="gift-names" className="text-sm font-semibold">
          Or type names, one per line
        </label>
        <p className="mt-0.5 text-xs text-muted">Add an email after a comma if you have one, so we can send their match: Sam Lee, sam@example.com</p>
        <textarea
          id="gift-names"
          name="names"
          rows={4}
          value={names}
          onChange={(e) => setNames(e.target.value)}
          className="input mt-2 w-full"
          placeholder={"Aunt May, may@example.com\nUncle Ben"}
        />
      </div>
      <button type="submit" className="btn btn-pine" disabled={pending} aria-busy={pending}>
        <Icon name="plus" className="h-4 w-4" />
        {pending ? "Adding…" : "Add to the gift exchange"}
      </button>
    </form>
  );
}

/** Households: people in a group never draw each other. */
export function GiftGroupForm({
  cardId,
  people,
  groupSizes,
}: {
  cardId: string;
  people: PickPerson[];
  groupSizes: number[];
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [, run, pending] = useToastAction(giftSaveGroup, () => {
    setPicked([]);
    setName("");
  });
  const preview = useMemo(() => {
    const sizes = picked.length >= 2 ? [...groupSizes, picked.length] : groupSizes;
    return drawFeasible(people.length, sizes);
  }, [picked, groupSizes, people.length]);

  return (
    <form action={run} className="space-y-3">
      <input type="hidden" name="card_id" value={cardId} />
      <div>
        <label htmlFor="group-name" className="text-sm font-semibold">
          Group name <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="group-name" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="input mt-1 w-full sm:w-72" placeholder="The Garcias" />
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">Who lives together, or shouldn&rsquo;t draw each other?</legend>
        <ul className="mt-2 flex flex-wrap gap-2">
          {people.map((p) => {
            const on = picked.includes(p.id);
            return (
              <li key={p.id}>
                <label className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm ring-1 ${on ? "bg-pine text-cream ring-pine" : "bg-white ring-line/70"} has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-gold/40`}>
                  <input
                    type="checkbox"
                    name="member_ids"
                    value={p.id}
                    checked={on}
                    onChange={() => setPicked((cur) => (on ? cur.filter((x) => x !== p.id) : [...cur, p.id]))}
                    className="sr-only"
                  />
                  {on && <Icon name="check" className="h-3.5 w-3.5" />}
                  {p.name}
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <p className={`text-sm ${preview ? "text-pine" : "text-berry"}`} role="status">
        {people.length < 3
          ? "Add at least 3 people first."
          : preview
            ? "This works. Names can still be drawn."
            : "This won't work: one group would be more than half the people. Make the group smaller or add more people."}
      </p>
      <button type="submit" className="btn btn-outline" disabled={pending || picked.length < 2} aria-busy={pending}>
        {pending ? "Saving…" : "Save group"}
      </button>
    </form>
  );
}

/** v6.7 "Fix a match": add someone late, or take someone out. */
export function GiftFixForm({
  cardId,
  mode,
  people,
  word,
}: {
  cardId: string;
  mode: "add" | "remove";
  people: PickPerson[];
  word: string;
}) {
  const [pick, setPick] = useState("");
  const [, run, pending] = useToastAction(mode === "add" ? giftFixAdd : giftFixRemove, () => setPick(""));
  const id = `gift-fix-${mode}`;
  if (people.length === 0) {
    return <p className="text-sm text-muted">{mode === "add" ? "Everyone on the card who can join is already in." : "Nobody to take out."}</p>;
  }
  return (
    <form
      action={run}
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        const who = people.find((p) => p.id === pick)?.name ?? "them";
        const msg =
          mode === "add"
            ? `Add ${who} to the ${word}? They get a match, and one other person gets a new one. Both are told by email.`
            : `Take ${who} out of the ${word}? Whoever was shopping for them gets a new match by email.`;
        if (!pick || !window.confirm(msg)) e.preventDefault();
      }}
    >
      <input type="hidden" name="card_id" value={cardId} />
      <label htmlFor={id} className="w-full text-sm font-semibold sm:w-auto sm:flex-1">
        {mode === "add" ? "Add someone late" : "Take someone out"}
        <select id={id} name="invitation_id" value={pick} onChange={(e) => setPick(e.target.value)} className="input mt-1 w-full font-normal">
          <option value="">Choose a guest…</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.note ? ` (${p.note})` : ""}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className={mode === "add" ? "btn btn-pine" : "btn btn-outline text-berry"} disabled={pending || !pick} aria-busy={pending}>
        <Icon name={mode === "add" ? "plus" : "x"} className="h-4 w-4" />
        {pending ? "Saving…" : mode === "add" ? "Add" : "Take out"}
      </button>
    </form>
  );
}
