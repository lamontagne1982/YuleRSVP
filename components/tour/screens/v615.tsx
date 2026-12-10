"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { TourHostShell, TourToast, WalkHint } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { deleteConfirm } from "@/lib/contact-people";

/*
 * v6.15 Guest groups: a copy of the Contacts page (app/contacts/page.tsx with components/contact-groups.tsx),
 * driven by the tour. props.stage picks where it starts (so Back and Skip ahead land in the right place);
 * the visitor's clicks change it for real: pick a group name, tick people, add someone new, make the group,
 * tick rows and add them, open a group, remove someone from it, go back to All, Delete (with the confirm).
 */

type C = { id: string; name: string; email: string };
type G = { id: string; name: string; members: string[] };
type Stage = "list" | "name" | "people" | "make" | "bulk" | "open" | "group" | "all" | "delete";

const BEN: C = { id: "ben", name: "Cousin Ben", email: "ben@example.com" };
const FAMILY = "family";

function startState(stage: Stage) {
  const withBen = !["list", "name", "people", "make"].includes(stage);
  const members: Record<string, string[]> = {
    bulk: ["linda", "rose", "joe", "ben"],
    open: ["linda", "rose", "joe", "ben", "chris", "maya"],
    group: ["linda", "rose", "joe", "ben", "chris", "maya"],
    all: ["linda", "rose", "joe", "ben", "maya"],
    delete: ["linda", "rose", "joe", "ben", "maya"],
  };
  const m = members[stage];
  return {
    withBen,
    groups: m ? [{ id: FAMILY, name: "Family", members: m }] : ([] as G[]),
    view: stage === "group" ? FAMILY : "all",
    panel: ["name", "people", "make"].includes(stage),
    name: stage === "people" || stage === "make" ? "Family" : "",
    picked: stage === "make" ? ["linda", "rose", "joe"] : ([] as string[]),
    typed: stage === "make" ? [BEN] : ([] as C[]),
  };
}

export function GroupsScreen({ data, act, beat, props }: ScreenProps) {
  const stage = ((props.stage as Stage) ?? "list") as Stage;
  const [init] = useState(() => startState(stage));
  const base: C[] = data.contacts.map((c) => ({ id: c.id, name: c.name, email: c.email }));
  const [withBen, setWithBen] = useState(init.withBen);
  const contacts = (withBen ? [...base, BEN] : base).sort((a, b) => a.name.localeCompare(b.name));
  const [groups, setGroups] = useState<G[]>(init.groups);
  const [view, setView] = useState(init.view);
  const [panel, setPanel] = useState(init.panel);
  const [name, setName] = useState(init.name);
  const [picked, setPicked] = useState<string[]>(init.picked);
  const [typed, setTyped] = useState<C[]>(init.typed);
  const [draft, setDraft] = useState({ name: "", email: "" });
  const [ticked, setTicked] = useState<string[]>([]);
  const [target, setTarget] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
  const [toast, setToast] = useState<{ n: number; text: string; undo?: () => void; ms?: number } | null>(null);
  const said = useRef<Record<string, boolean>>({});
  const once = (k: string, fn: () => void) => {
    if (!said.current[k]) {
      said.current[k] = true;
      fn();
    }
  };
  const tell = (text: string, undo?: () => void, ms?: number) => setToast((t) => ({ n: (t?.n ?? 0) + 1, text, undo, ms }));

  const active = groups.find((g) => g.id === view) ?? null;
  const shown = active ? contacts.filter((c) => active.members.includes(c.id)) : contacts;
  const groupsOf = (id: string) => groups.filter((g) => g.members.includes(id));
  const guestListed = new Set(data.guestIds);

  // The tour is waiting for these.
  useEffect(() => {
    if (stage === "people" && picked.length >= 3) once("picked3", () => act({ on: "event", target: "picked3" }));
  }, [picked.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (stage === "bulk" && ticked.length >= 2) once("ticked2", () => act({ on: "event", target: "ticked2" }));
  }, [ticked.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // On the "add someone new" beat the form fills in by itself, so the visitor only presses Add them.
  useEffect(() => {
    if (stage !== "people" || beat < 1) return;
    const full = BEN.name;
    let i = 0;
    const id = window.setInterval(() => {
      i++;
      setDraft({ name: full.slice(0, i), email: i >= full.length ? BEN.email : "" });
      if (i >= full.length) window.clearInterval(id);
    }, 70);
    return () => window.clearInterval(id);
  }, [beat, stage]);

  function makeGroup() {
    const members = [...picked, ...typed.map((t) => t.id)];
    if (typed.length) setWithBen(true);
    setGroups([{ id: FAMILY, name: name || "Family", members }]);
    setPanel(false);
    setPicked([]);
    setTyped([]);
    tell("“" + (name || "Family") + "” made with " + members.length + " people.", undefined, 7000);
    act({ on: "click", target: "make-group" });
  }
  function bulkAdd() {
    const t = groups.find((g) => g.id === target);
    if (!t) return;
    setGroups(groups.map((g) => (g.id === t.id ? { ...g, members: [...new Set([...g.members, ...ticked])] } : g)));
    tell("Added " + ticked.length + " people to " + t.name + ".", undefined, 6000);
    setTicked([]);
    setTarget("");
    act({ on: "click", target: "bar-add" });
  }
  function takeOut(c: C) {
    if (!active) return;
    const g = active;
    setGroups(groups.map((x) => (x.id === g.id ? { ...x, members: x.members.filter((m) => m !== c.id) } : x)));
    tell("Removed " + c.name + " from " + g.name + ". They're still in your contacts.", () => setGroups((gs) => gs.map((x) => (x.id === g.id ? { ...x, members: [...x.members, c.id] } : x))), 5500);
    act({ on: "click", target: "row-remove-" + c.id });
  }
  function remove(c: C) {
    const was = groupsOf(c.id);
    setGroups(groups.map((g) => ({ ...g, members: g.members.filter((m) => m !== c.id) })));
    if (c.id === "ben") setWithBen(false);
    setConfirm(null);
    tell(c.name + " deleted", () => {
      if (c.id === "ben") setWithBen(true);
      setGroups((gs) => gs.map((g) => (was.some((w) => w.id === g.id) ? { ...g, members: [...g.members, c.id] } : g)));
    }, 60000);
    act({ on: "click", target: "delete-yes" });
  }

  const chip = (on: boolean) =>
    "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition " +
    (on ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-pine");
  const total = picked.length + typed.length;

  return (
    <TourHostShell hostName={data.hostName} active="Contacts" eyebrow="Contacts" title="Your guest list" subtitle="Add people once, then pick them for any card.">
      <div className="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-24">
          <div className="surface p-6">
            <h2 className="font-display text-xl font-semibold">Add a contact</h2>
            <p className="mt-1 text-sm text-muted">Add an email or phone so you can share their invite in one tap.</p>
            <div className="mt-5 space-y-4">
              {["Name *", "Email", "Mobile phone"].map((l) => (
                <p key={l} className="field-label">
                  {l}
                  <span className="input mt-1 block text-muted/60">{l === "Name *" ? "Aunt Mabel" : l === "Email" ? "mabel@example.com" : "+1 555 123 4567"}</span>
                </p>
              ))}
            </div>
            <span className="btn btn-primary mt-5 w-full">
              <Icon name="plus" className="h-4 w-4" />
              Add contact
            </span>
          </div>
        </div>

        <section>
          <div className="surface mb-4 p-5" data-testid="groups-panel" data-tour="groups-panel">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
              <Icon name="users" className="h-5 w-5 text-berry" />
              Your groups
            </h2>
            <p className="mt-1 mb-3 text-sm text-muted">Make a group once, like Family or Work, and invite everyone in it to any card with one tap.</p>
            <div className="flex flex-wrap gap-2" data-testid="group-chips">
              <button type="button" className={chip(view === "all")} data-tour="chip-all" onClick={() => { setView("all"); setTicked([]); setToast(null); act({ on: "click", target: "chip-all" }); }}>
                All <span className="text-xs opacity-75">({contacts.length})</span>
              </button>
              {groups.map((g) => (
                <button key={g.id} type="button" className={chip(view === g.id)} data-tour={"chip-" + g.id} onClick={() => { setView(g.id); setTicked([]); act({ on: "click", target: "chip-" + g.id }); }}>
                  {g.name} <span className="text-xs opacity-75">({g.members.length})</span>
                </button>
              ))}
              <button type="button" className={chip(panel)} data-tour="new-group-button" aria-expanded={panel} onClick={() => { setPanel((o) => !o); act({ on: "click", target: "new-group-button" }); }}>
                <Icon name="plus" className="h-3.5 w-3.5" /> New group
              </button>
            </div>
            <p className="mt-2 text-sm text-muted">Groups make inviting quick. Put someone in as many groups as you like.</p>
            {active && (
              <span className="btn btn-pine mt-4">
                <Icon name="send" className="h-4 w-4" />
                Start a card for {active.name} ({active.members.length})
              </span>
            )}

            {panel && (
              <div className="surface mt-3 p-5" data-testid="new-group-panel">
                <h3 className="font-display text-lg font-semibold">New group</h3>
                <WalkHint button="Make the group" className="mt-3" />
                <div className="mt-3 space-y-5">
                  <div className="space-y-3">
                    <label className="field-label">
                      Group name
                      <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Family" data-tour="group-name" />
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {["Family", "Work", "Friends", "Neighbors", "Reunion crew"].map((s) => (
                        <button key={s} type="button" data-tour={"name-chip-" + s.toLowerCase()} className="rounded-full bg-parchment px-3 py-1.5 text-xs font-semibold text-pine hover:bg-gold/20" onClick={() => { setName(s); act({ on: "click", target: "name-chip-" + s.toLowerCase() }); }}>
                          {s}
                        </button>
                      ))}
                    </div>
                    <p className="flex min-h-11 items-center justify-between rounded-xl bg-cream-50 px-4 text-sm font-semibold ring-1 ring-line/50">
                      More options <span className="text-xs font-normal text-muted">way to join, household</span>
                    </p>
                  </div>
                  <div data-tour="member-picker">
                    <p className="field-label">Who&rsquo;s in it?</p>
                    <div className="mt-1 rounded-xl ring-1 ring-line/60">
                      <div className="flex items-center gap-3 border-b border-line/50 px-3 py-2 text-sm">
                        <span className="font-semibold text-pine">Pick everyone</span>
                        <span className="font-semibold text-muted">None</span>
                        <span className="ml-auto text-xs text-muted">{picked.length} picked</span>
                      </div>
                      <ul className="max-h-56 divide-y divide-line/30 overflow-y-auto">
                        {contacts.map((c) => (
                          <li key={c.id}>
                            <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-1.5 hover:bg-cream-50">
                              <input type="checkbox" checked={picked.includes(c.id)} onChange={() => setPicked((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id]))} data-tour={"pick-" + c.id} className="h-5 w-5 accent-pine" />
                              <span className="min-w-0 truncate text-sm font-semibold">{c.name}</span>
                              <span className="min-w-0 truncate text-xs text-muted">{c.email}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div data-tour="new-person">
                    <p className="field-label">Someone not in your list yet?</p>
                    <div className="mt-1 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                      <input className="input" placeholder="Name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-label="New person's name" />
                      <input className="input" placeholder="Email (optional)" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} aria-label="New person's email" />
                      <button
                        type="button"
                        className="btn btn-outline"
                        data-tour="new-person-add"
                        onClick={() => {
                          if (!draft.name.trim()) return;
                          setTyped((l) => [...l, { id: "ben", name: draft.name.trim(), email: draft.email.trim() }]);
                          setDraft({ name: "", email: "" });
                          act({ on: "click", target: "new-person-add" });
                        }}
                      >
                        <Icon name="plus" className="h-4 w-4" /> Add them
                      </button>
                    </div>
                    {typed.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-2" data-testid="typed-people">
                        {typed.map((p) => (
                          <li key={p.id} className="flex items-center gap-2 rounded-full bg-gold/20 py-1 pr-3 pl-3 text-sm font-semibold">
                            {p.name}
                            <span className="text-xs font-normal text-muted">new</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-1 text-xs text-muted">They&rsquo;re saved to your contacts too.</p>
                  </div>
                  <button type="button" className="btn btn-pine" data-tour="make-group" onClick={makeGroup}>
                    <Icon name="plus" className="h-4 w-4" />
                    {total > 0 ? "Make the group with " + total + (total === 1 ? " person" : " people") : "Make the group"}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="surface overflow-hidden" data-testid="contact-list" data-tour="contact-list">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/50 bg-cream-50 px-5 py-3">
              <label className="flex min-h-9 items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-pine"
                  checked={shown.length > 0 && shown.every((c) => ticked.includes(c.id))}
                  onChange={() => setTicked(shown.every((c) => ticked.includes(c.id)) ? [] : shown.map((c) => c.id))}
                  aria-label="Select all"
                />
                {active ? active.name + ": " : ""}
                {shown.length} contacts
              </label>
              {ticked.length === 0 && (
                <p className="text-xs text-muted">
                  {active
                    ? "Remove from " + active.name + " keeps the person in your contacts. To delete someone for good, go to All."
                    : "Tick people to add them to a group, or use Delete on a row to remove someone for good."}
                </p>
              )}
            </div>
            {ticked.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line/50 bg-gold/15 px-5 py-3" data-testid="group-bar">
                <span className="text-sm font-semibold">{ticked.length} selected</span>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    className="input py-1.5 text-sm"
                    value={target}
                    data-tour="bar-select"
                    aria-label="Add to group"
                    onChange={(e) => {
                      setTarget(e.target.value);
                      if (e.target.value === FAMILY) act({ on: "event", target: "bar-chosen" });
                    }}
                  >
                    <option value="">Add to group…</option>
                    {groups.filter((g) => g.id !== view).map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                    <option value="__new">＋ New group…</option>
                  </select>
                  {target && target !== "__new" && (
                    <button type="button" className="btn btn-pine btn-sm" data-tour="bar-add" onClick={bulkAdd}>
                      Add {ticked.length} to {groups.find((g) => g.id === target)?.name}
                    </button>
                  )}
                </div>
                <button type="button" className="ml-auto text-sm font-semibold text-muted hover:text-pine" onClick={() => setTicked([])}>Clear</button>
              </div>
            )}
            <ul className="divide-y divide-line/40">
              {shown.map((c) => {
                const mine = groupsOf(c.id);
                return (
                  <li key={c.id} className="px-5 py-3.5" data-testid="contact-row">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <input type="checkbox" className="h-5 w-5 shrink-0 accent-pine" checked={ticked.includes(c.id)} onChange={() => setTicked((t) => (t.includes(c.id) ? t.filter((x) => x !== c.id) : [...t, c.id]))} aria-label={"Select " + c.name} data-tour={"row-check-" + c.id} />
                      <Avatar name={c.name} />
                      <div className="min-w-0 flex-1 basis-48">
                        <p className="truncate font-semibold">{c.name}</p>
                        <p className="flex items-center gap-1.5 text-sm text-muted">
                          <Icon name="mail" className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{c.email}</span>
                        </p>
                        {mine.length > 0 && (
                          <p className="mt-1 flex flex-wrap gap-1">
                            {mine.map((g) => (
                              <span key={g.id} className="rounded-full bg-parchment px-2 py-0.5 text-[11px] font-semibold text-pine">{g.name}</span>
                            ))}
                          </p>
                        )}
                      </div>
                      <div className="ml-auto flex items-center gap-2">
                        {active ? (
                          <button type="button" className="btn btn-outline btn-sm" data-tour={"row-remove-" + c.id} onClick={() => takeOut(c)}>
                            <Icon name="minus" className="h-3.5 w-3.5" />
                            Remove from {active.name}
                          </button>
                        ) : (
                          <>
                            {groups.length > 0 && <span className="btn btn-outline btn-sm">Groups</span>}
                            <button
                              type="button"
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-berry ring-1 ring-berry/30 hover:bg-berry/10"
                              data-tour={"row-delete-" + c.id}
                              onClick={() => { setConfirm(c.id); setToast(null); act({ on: "click", target: "row-delete-" + c.id }); }}
                            >
                              <Icon name="trash" className="h-3.5 w-3.5" />
                              Delete
                              <span className="sr-only"> {c.name}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {confirm === c.id && !active && (() => {
                      const text = deleteConfirm(c.name, mine.map((g) => g.name), guestListed.has(c.id) ? [data.title] : []);
                      return (
                        <div role="alertdialog" aria-label={text.title} data-tour="delete-confirm" data-testid="delete-confirm" className="mt-3 rounded-xl border border-berry/30 bg-berry/5 p-4">
                          <p className="font-semibold text-berry">{text.title}</p>
                          <p className="mt-1 text-sm text-pine/90">{text.body}</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {!text.blocked && (
                              <button type="button" className="btn btn-sm bg-berry text-white" data-tour="delete-yes" onClick={() => remove(c)}>
                                <Icon name="trash" className="h-3.5 w-3.5" />
                                Yes, delete {c.name}
                              </button>
                            )}
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirm(null)}>
                              {text.blocked ? "OK" : "Keep " + c.name}
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
      {toast && <TourToast key={toast.n} message={toast.text} ms={toast.ms ?? (toast.undo ? 9000 : 3200)} action={toast.undo ? { label: "Undo", onClick: toast.undo } : undefined} />}
    </TourHostShell>
  );
}
