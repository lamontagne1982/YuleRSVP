"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { changeGroupMembers, createContactGroup, deleteContactGroup, setContactGroups, updateContactGroup } from "@/app/contacts/group-actions";
import { Avatar } from "@/components/avatar";
import { DeleteConfirmPanel } from "@/components/delete-contact-button";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { GROUP_SUGGESTIONS, JOINING_DEFAULT_LABEL, type ContactGroup } from "@/lib/contact-groups";
import { idleAction, type ActionResult } from "@/lib/form-state";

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

type Contact = { id: string; name: string; email: string | null; phone: string | null };

/** Name, default way to join, household switch. A new group tucks the last two under "More options". */
function GroupFields({ group, idPrefix }: { group?: ContactGroup; idPrefix: string }) {
  const [name, setName] = useState(group?.name ?? "");
  const extras = (
    <div className="space-y-4">
      <label className="field-label" htmlFor={idPrefix + "-join"}>
        Default way to join
        <select id={idPrefix + "-join"} name="default_joining" defaultValue={group?.defaultJoining ?? ""} className="input">
          <option value="">Not set</option>
          <option value="in_person">In person</option>
          <option value="online">Drop in by video or phone</option>
          <option value="either">In person, and can drop in</option>
          <option value="drop_in">Drop in by video or phone, no pressure</option>
        </select>
        <span className="mt-1 block text-xs font-normal text-muted">
          When you add this group to a card that&rsquo;s both in person and online, everyone starts with this choice.
        </span>
      </label>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="is_household" defaultChecked={group?.isHousehold ?? false} className="mt-1 h-5 w-5 shrink-0 accent-pine" />
        <span>
          <span className="block text-sm font-semibold">This is a household</span>
          <span className="block text-xs text-muted">A family that shares a home. In a gift exchange, people in the same household never draw each other.</span>
        </span>
      </label>
    </div>
  );
  return (
    <div className="space-y-4">
      <label className="field-label" htmlFor={idPrefix + "-name"}>
        Group name
        <input id={idPrefix + "-name"} name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required className="input" placeholder="Family" />
      </label>
      {!group && (
        <div className="-mt-2 flex flex-wrap gap-1.5">
          {GROUP_SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => setName(s)} className="rounded-full bg-parchment px-3 py-1.5 text-xs font-semibold text-pine hover:bg-gold/20">
              {s}
            </button>
          ))}
        </div>
      )}
      {group ? (
        extras
      ) : (
        <details className="group/more rounded-xl bg-cream-50 ring-1 ring-line/50">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 text-sm font-semibold">
            More options
            <span className="text-xs font-normal text-muted">way to join, household</span>
          </summary>
          <div className="border-t border-line/50 p-4">{extras}</div>
        </details>
      )}
    </div>
  );
}

type NewPersonRow = { name: string; email: string; phone: string };

/** Make a group: name, tick the people already in your list, or type brand-new people right here. */
export function NewGroupForm({ contacts, onDone }: { contacts: Contact[]; onDone?: () => void }) {
  const [key, setKey] = useState(0);
  const [, run, pending] = useToastAction(createContactGroup, () => {
    setKey((k) => k + 1);
    onDone?.();
  });
  return <NewGroupFormInner key={key} contacts={contacts} run={run} pending={pending} />;
}

function NewGroupFormInner({ contacts, run, pending }: { contacts: Contact[]; run: (fd: FormData) => void; pending: boolean }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [typed, setTyped] = useState<NewPersonRow[]>([]);
  const [draft, setDraft] = useState<NewPersonRow>({ name: "", email: "", phone: "" });
  const [find, setFind] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const shown = useMemo(() => {
    const q = find.trim().toLowerCase();
    return q ? contacts.filter((c) => (c.name + " " + (c.email ?? "")).toLowerCase().includes(q)) : contacts;
  }, [contacts, find]);
  const total = picked.size + typed.length;
  const toggle = (id: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  function addDraft() {
    const name = draft.name.trim();
    if (!name) return setDraftError("Type their name first.");
    if (draft.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(draft.email.trim())) return setDraftError("That email doesn't look right.");
    setTyped((l) => [...l, { name, email: draft.email.trim(), phone: draft.phone.trim() }]);
    setDraft({ name: "", email: "", phone: "" });
    setDraftError(null);
  }
  return (
    <form action={run} className="space-y-5" data-testid="new-group-form">
      <GroupFields idPrefix="new-group" />

      <fieldset>
        <legend className="field-label">Who&rsquo;s in it?</legend>
        {contacts.length > 0 ? (
          <div className="mt-1 rounded-xl ring-1 ring-line/60">
            <div className="flex flex-wrap items-center gap-2 border-b border-line/50 px-3 py-2">
              {contacts.length > 6 && (
                <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find someone" aria-label="Find someone" className="input min-h-9 max-w-[12rem] py-1 text-sm" />
              )}
              <button type="button" className="text-sm font-semibold text-pine hover:underline" onClick={() => setPicked(new Set(shown.map((c) => c.id)))}>
                Pick everyone{find ? " shown" : ""}
              </button>
              <button type="button" className="text-sm font-semibold text-muted hover:underline" onClick={() => setPicked(new Set())}>
                None
              </button>
              <span className="ml-auto text-xs text-muted">{picked.size} picked</span>
            </div>
            <ul className="max-h-56 divide-y divide-line/30 overflow-y-auto" data-testid="member-picker">
              {shown.map((c) => (
                <li key={c.id}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-1.5 hover:bg-cream-50">
                    <input type="checkbox" name="contact_ids" value={c.id} checked={picked.has(c.id)} onChange={() => toggle(c.id)} className="h-5 w-5 accent-pine" />
                    <span className="min-w-0 truncate text-sm font-semibold">{c.name}</span>
                    {c.email && <span className="min-w-0 truncate text-xs text-muted">{c.email}</span>}
                  </label>
                </li>
              ))}
              {shown.length === 0 && <li className="px-3 py-3 text-sm text-muted">No one matches “{find}”.</li>}
            </ul>
          </div>
        ) : (
          <p className="mt-1 text-sm text-muted">You have no contacts yet. Add the first people below.</p>
        )}
      </fieldset>

      <fieldset data-testid="new-people">
        <legend className="field-label">Someone not in your list yet?</legend>
        <div className="mt-1 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Name" aria-label="New person's name" className="input" maxLength={120} data-testid="new-person-name" />
          <input value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} placeholder="Email (optional)" aria-label="New person's email" type="email" className="input" data-testid="new-person-email" />
          <button type="button" className="btn btn-outline" onClick={addDraft} data-testid="new-person-add">
            <Icon name="plus" className="h-4 w-4" /> Add them
          </button>
        </div>
        {draftError && <p role="alert" className="mt-1 text-sm text-berry">{draftError}</p>}
        {typed.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {typed.map((p, i) => (
              <li key={i} className="flex items-center gap-2 rounded-full bg-gold/20 py-1 pr-1 pl-3 text-sm font-semibold">
                {p.name}
                <span className="text-xs font-normal text-muted">new</span>
                <input type="hidden" name="new_name" value={p.name} />
                <input type="hidden" name="new_email" value={p.email} />
                <input type="hidden" name="new_phone" value={p.phone} />
                <button type="button" aria-label={"Don't add " + p.name} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white" onClick={() => setTyped((l) => l.filter((_, j) => j !== i))}>
                  <Icon name="x" className="h-3 w-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1 text-xs text-muted">They&rsquo;re saved to your contacts too.</p>
      </fieldset>

      <button type="submit" className="btn btn-pine" disabled={pending} aria-busy={pending} data-testid="make-group">
        <Icon name="plus" className="h-4 w-4" />
        {pending ? "Saving…" : total > 0 ? "Make the group with " + total + (total === 1 ? " person" : " people") : "Make the group"}
      </button>
    </form>
  );
}

export function EditGroupForm({ group }: { group: ContactGroup }) {
  const [, run, pending] = useToastAction(updateContactGroup);
  const [, remove, removing] = useToastAction(deleteContactGroup);
  return (
    <div className="space-y-4">
      <form action={run} className="space-y-4">
        <input type="hidden" name="group_id" value={group.id} />
        <GroupFields group={group} idPrefix={"edit-" + group.id} />
        <button type="submit" className="btn btn-pine" disabled={pending}>
          {pending ? "Saving…" : "Save group"}
        </button>
      </form>
      <form
        action={remove}
        onSubmit={(e) => {
          if (!window.confirm("Delete the “" + group.name + "” group? Nobody is deleted from your contacts.")) e.preventDefault();
        }}
      >
        <input type="hidden" name="group_id" value={group.id} />
        <button type="submit" className="btn btn-outline btn-sm text-berry" disabled={removing}>
          <Icon name="trash" className="h-3.5 w-3.5" />
          {removing ? "Deleting…" : "Delete this group (keeps everyone)"}
        </button>
      </form>
    </div>
  );
}

/** Chips row: All (24) · Family (11) · … · + New group. Links, so the filter survives a reload. */
export function GroupChips({ groups, total, active, contacts }: { groups: ContactGroup[]; total: number; active: string | null; contacts: Contact[] }) {
  const [open, setOpen] = useState(false);
  const chip = (on: boolean) =>
    "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition " +
    (on ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-pine");
  return (
    <div data-testid="group-chips">
      <div className="flex flex-wrap gap-2">
        <Link href="/contacts" className={chip(active === null)} aria-current={active === null ? "page" : undefined}>
          All <span className="text-xs opacity-75">({total})</span>
        </Link>
        {groups.map((g) => (
          <Link key={g.id} href={"/contacts?group=" + g.id} className={chip(active === g.id)} aria-current={active === g.id ? "page" : undefined}>
            {g.name} <span className="text-xs opacity-75">({g.memberIds.length})</span>
          </Link>
        ))}
        <button type="button" onClick={() => setOpen((o) => !o)} className={chip(open)} aria-expanded={open} data-testid="new-group-button">
          <Icon name="plus" className="h-3.5 w-3.5" /> New group
        </button>
      </div>
      <p className="mt-2 text-sm text-muted">Groups make inviting quick. Put someone in as many groups as you like.</p>
      {open && (
        <div className="surface mt-3 p-5">
          <h2 className="font-display text-lg font-semibold">New group</h2>
          <div className="mt-3">
            <NewGroupForm contacts={contacts} onDone={() => setOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

/** One contact's groups checklist (opened from the row). */
function RowGroups({ contact, groups }: { contact: Contact; groups: ContactGroup[] }) {
  const [, run, pending] = useToastAction(setContactGroups);
  return (
    <form action={run} className="mt-3 rounded-xl bg-cream-50 p-3 ring-1 ring-line/50">
      <input type="hidden" name="contact_id" value={contact.id} />
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">Which groups is {contact.name} in?</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {groups.map((g) => (
          <label key={g.id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-line/60 has-[:checked]:ring-2 has-[:checked]:ring-pine">
            <input type="checkbox" name="group_ids" value={g.id} defaultChecked={g.memberIds.includes(contact.id)} className="h-4 w-4 accent-pine" />
            {g.name}
          </label>
        ))}
      </div>
      <button type="submit" className="btn btn-pine btn-sm mt-3" disabled={pending}>
        {pending ? "Saving…" : "Save groups"}
      </button>
    </form>
  );
}

function memberForm(mode: "add" | "remove", groupId: string, ids: string[]) {
  const fd = new FormData();
  fd.set("group_id", groupId);
  fd.set("mode", mode);
  for (const id of ids) fd.append("contact_ids", id);
  return fd;
}

/**
 * The contact list. Two views, two different row actions so they can't be confused:
 * - All: "Groups" (which groups) and "Delete" (red, asks first, can be undone for 10 seconds).
 * - Inside a group: "Remove from <group>" only. The person stays in your list.
 * Ticking people opens the bar: "Add to group…" (a group, or "New group…") and, inside a group, "Remove from <group>".
 */
export function ContactList({
  contacts,
  groups,
  activeGroup,
  groupsReady,
  guestLists = {},
}: {
  contacts: Contact[];
  groups: ContactGroup[];
  activeGroup: ContactGroup | null;
  groupsReady: boolean;
  /** contact id -> titles of the cards whose guest list they are on (they can't be deleted until taken off). */
  guestLists?: Record<string, string[]>;
}) {
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [confirmRow, setConfirmRow] = useState<string | null>(null);
  const [target, setTarget] = useState("");
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const groupsOf = (id: string) => groups.filter((g) => g.memberIds.includes(id));
  const toggle = (id: string) =>
    setTicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allTicked = contacts.length > 0 && contacts.every((c) => ticked.has(c.id));
  const others = groups.filter((g) => g.id !== activeGroup?.id);
  const picked = [...ticked];
  const who = (ids: string[]) => (ids.length === 1 ? (contacts.find((c) => c.id === ids[0])?.name ?? "1 person") : ids.length + " people");

  async function add(groupId: string, ids: string[], groupName: string) {
    setBusy(true);
    const r = await changeGroupMembers(idleAction, memberForm("add", groupId, ids));
    setBusy(false);
    if (r.error) return toast(r.error, "error");
    toast("Added " + who(ids) + " to " + groupName + ".", "success");
    setTicked(new Set());
    setTarget("");
  }
  async function makeGroup(ids: string[]) {
    setBusy(true);
    const fd = new FormData();
    fd.set("name", newName);
    for (const id of ids) fd.append("contact_ids", id);
    const r = await createContactGroup(idleAction, fd);
    setBusy(false);
    if (r.error) return toast(r.error, "error");
    toast(r.message ?? "Group made.", "success");
    setTicked(new Set());
    setTarget("");
    setNewName("");
  }
  async function takeOut(ids: string[]) {
    if (!activeGroup) return;
    const g = activeGroup;
    setBusy(true);
    const r = await changeGroupMembers(idleAction, memberForm("remove", g.id, ids));
    setBusy(false);
    if (r.error) return toast(r.error, "error");
    setTicked(new Set());
    toast("Removed " + who(ids) + " from " + g.name + ". " + (ids.length === 1 ? "They're" : "They're") + " still in your contacts.", "success", {
      ms: 8000,
      action: {
        label: "Undo",
        onClick: async () => {
          const back = await changeGroupMembers(idleAction, memberForm("add", g.id, ids));
          toast(back.error ?? "Put back in " + g.name + ".", back.error ? "error" : "success");
        },
      },
    });
  }

  return (
    <div className="surface overflow-hidden" data-testid="contact-list">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/50 bg-cream-50 px-5 py-3">
        <div className="flex items-center gap-3">
          {groupsReady && (
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-semibold" data-testid="select-all">
              <input
                type="checkbox"
                checked={allTicked}
                onChange={() => setTicked(allTicked ? new Set() : new Set(contacts.map((c) => c.id)))}
                aria-label={allTicked ? "Clear all" : "Select all " + contacts.length}
                className="h-5 w-5 shrink-0 accent-pine"
              />
              <span>
                {activeGroup ? activeGroup.name + ": " : ""}
                {contacts.length} {contacts.length === 1 ? "contact" : "contacts"}
              </span>
            </label>
          )}
          {activeGroup?.defaultJoining && <span className="text-sm text-muted">· joins {JOINING_DEFAULT_LABEL[activeGroup.defaultJoining].toLowerCase()}</span>}
          {activeGroup?.isHousehold && <span className="text-sm text-muted">· household</span>}
        </div>
        {groupsReady && ticked.size === 0 && (
          <p className="text-xs text-muted">
            {activeGroup
              ? "Remove from " + activeGroup.name + " keeps the person in your contacts. To delete someone for good, go to All."
              : "Tick people to add them to a group, or use Delete on a row to remove someone for good."}
          </p>
        )}
      </div>
      {groupsReady && ticked.size > 0 && (
        <div className="sticky top-16 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line/50 bg-gold/15 px-5 py-3" data-testid="group-bar">
          <span className="text-sm font-semibold" data-testid="chosen-count">
            {ticked.size} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="add-to-group">
              Add to group
            </label>
            <select id="add-to-group" value={target} onChange={(e) => setTarget(e.target.value)} className="input py-1.5 text-sm" data-testid="add-to-group">
              <option value="">Add to group…</option>
              {others.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
              <option value="__new">＋ New group…</option>
            </select>
            {target === "__new" ? (
              <>
                <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} placeholder="Group name, like Family" aria-label="New group name" className="input py-1.5 text-sm" data-testid="bar-new-group-name" />
                <button type="button" className="btn btn-pine btn-sm" disabled={busy || !newName.trim()} onClick={() => makeGroup(picked)} data-testid="bar-make-group">
                  Make group with {ticked.size}
                </button>
              </>
            ) : (
              target && (
                <button type="button" className="btn btn-pine btn-sm" disabled={busy} onClick={() => add(target, picked, groups.find((g) => g.id === target)?.name ?? "the group")} data-testid="bar-add">
                  Add {ticked.size} to {groups.find((g) => g.id === target)?.name}
                </button>
              )
            )}
          </div>
          {activeGroup && (
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => takeOut(picked)} data-testid="bar-remove">
              <Icon name="minus" className="h-3.5 w-3.5" />
              Remove {ticked.size} from {activeGroup.name}
            </button>
          )}
          <button type="button" className="ml-auto text-sm font-semibold text-muted hover:text-pine" onClick={() => setTicked(new Set())}>
            Clear
          </button>
        </div>
      )}
      <ul className="divide-y divide-line/40">
        {contacts.map((contact) => {
          const mine = groupsOf(contact.id);
          return (
            <li key={contact.id} className="px-5 py-3.5 hover:bg-cream-50/70" data-testid="contact-row">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {groupsReady && (
                  <input
                    type="checkbox"
                    checked={ticked.has(contact.id)}
                    onChange={() => toggle(contact.id)}
                    aria-label={"Select " + contact.name}
                    className="h-5 w-5 shrink-0 accent-pine"
                  />
                )}
                <Avatar name={contact.name} />
                <div className="min-w-0 flex-1 basis-48">
                  <p className="truncate font-semibold">{contact.name}</p>
                  <p className="flex flex-wrap gap-x-4 text-sm text-muted">
                    {contact.email && (
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <Icon name="mail" className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{contact.email}</span>
                      </span>
                    )}
                    {contact.phone && (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <Icon name="message" className="h-3.5 w-3.5 shrink-0" />
                        {contact.phone}
                      </span>
                    )}
                    {!contact.email && !contact.phone && <span>No email or phone</span>}
                  </p>
                  {mine.length > 0 && (
                    <p className="mt-1 flex flex-wrap gap-1">
                      {mine.map((g) => (
                        <span key={g.id} className="rounded-full bg-parchment px-2 py-0.5 text-[11px] font-semibold text-pine">
                          {g.name}
                        </span>
                      ))}
                    </p>
                  )}
                </div>
                <div className="ml-auto flex items-center gap-2">
                  {activeGroup ? (
                    <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => takeOut([contact.id])} data-testid="row-remove-from-group">
                      <Icon name="minus" className="h-3.5 w-3.5" />
                      Remove from {activeGroup.name}
                    </button>
                  ) : (
                    <>
                      {groupsReady && groups.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setOpenRow((r) => (r === contact.id ? null : contact.id))}
                          className="btn btn-outline btn-sm"
                          aria-expanded={openRow === contact.id}
                        >
                          Groups
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmRow((r) => (r === contact.id ? null : contact.id))}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-berry ring-1 ring-berry/30 hover:bg-berry/10"
                        aria-expanded={confirmRow === contact.id}
                        data-testid="row-delete"
                      >
                        <Icon name="trash" className="h-3.5 w-3.5" />
                        Delete
                        <span className="sr-only"> {contact.name}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
              {openRow === contact.id && !activeGroup && <RowGroups contact={contact} groups={groups} />}
              {confirmRow === contact.id && !activeGroup && (
                <DeleteConfirmPanel contactId={contact.id} name={contact.name} groupNames={mine.map((g) => g.name)} guestLists={guestLists[contact.id] ?? []} onClose={() => setConfirmRow(null)} />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
