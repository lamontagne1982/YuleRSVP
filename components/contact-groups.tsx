"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { changeGroupMembers, createContactGroup, deleteContactGroup, setContactGroups, updateContactGroup } from "@/app/contacts/group-actions";
import { Avatar } from "@/components/avatar";
import { DeleteContactButton } from "@/components/delete-contact-button";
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

/** Name, default way to join, household switch (New group and Edit group). */
function GroupFields({ group, idPrefix }: { group?: ContactGroup; idPrefix: string }) {
  const [name, setName] = useState(group?.name ?? "");
  return (
    <div className="space-y-4">
      <label className="field-label" htmlFor={`${idPrefix}-name`}>
        Group name
        <input id={`${idPrefix}-name`} name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required className="input" placeholder="Family" />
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
      <label className="field-label" htmlFor={`${idPrefix}-join`}>
        Default way to join
        <select id={`${idPrefix}-join`} name="default_joining" defaultValue={group?.defaultJoining ?? ""} className="input">
          <option value="">Not set</option>
          <option value="in_person">In person</option>
          <option value="online">Online only</option>
          <option value="either">In person, online as backup</option>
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
}

export function NewGroupForm({ onDone }: { onDone?: () => void }) {
  const [key, setKey] = useState(0);
  const [, run, pending] = useToastAction(createContactGroup, () => {
    setKey((k) => k + 1);
    onDone?.();
  });
  return (
    <form key={key} action={run} className="space-y-4" data-testid="new-group-form">
      <GroupFields idPrefix="new-group" />
      <button type="submit" className="btn btn-pine" disabled={pending} aria-busy={pending}>
        <Icon name="plus" className="h-4 w-4" />
        {pending ? "Saving…" : "Make the group"}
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
        <GroupFields group={group} idPrefix={`edit-${group.id}`} />
        <button type="submit" className="btn btn-pine" disabled={pending}>
          {pending ? "Saving…" : "Save group"}
        </button>
      </form>
      <form
        action={remove}
        onSubmit={(e) => {
          if (!window.confirm(`Delete the “${group.name}” group? Nobody is deleted from your contacts.`)) e.preventDefault();
        }}
      >
        <input type="hidden" name="group_id" value={group.id} />
        <button type="submit" className="btn btn-outline btn-sm text-berry" disabled={removing}>
          <Icon name="trash" className="h-3.5 w-3.5" />
          {removing ? "Deleting…" : "Delete group"}
        </button>
      </form>
    </div>
  );
}

/** Chips row: All (24) · Family (11) · … · + New group. Links, so the filter survives a reload. */
export function GroupChips({ groups, total, active }: { groups: ContactGroup[]; total: number; active: string | null }) {
  const [open, setOpen] = useState(false);
  const chip = (on: boolean) =>
    `inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition ${
      on ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-pine"
    }`;
  return (
    <div data-testid="group-chips">
      <div className="flex flex-wrap gap-2">
        <Link href="/contacts" className={chip(active === null)} aria-current={active === null ? "page" : undefined}>
          All <span className="text-xs opacity-75">({total})</span>
        </Link>
        {groups.map((g) => (
          <Link key={g.id} href={`/contacts?group=${g.id}`} className={chip(active === g.id)} aria-current={active === g.id ? "page" : undefined}>
            {g.name} <span className="text-xs opacity-75">({g.memberIds.length})</span>
          </Link>
        ))}
        <button type="button" onClick={() => setOpen((o) => !o)} className={chip(open)} aria-expanded={open}>
          <Icon name="plus" className="h-3.5 w-3.5" /> New group
        </button>
      </div>
      <p className="mt-2 text-sm text-muted">Groups make inviting quick. Put someone in as many groups as you like.</p>
      {open && (
        <div className="surface mt-3 p-5">
          <h2 className="font-display text-lg font-semibold">New group</h2>
          <div className="mt-3">
            <NewGroupForm onDone={() => setOpen(false)} />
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
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">Groups</p>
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

/** The contact list with group chips per row, tick boxes and the "Add to group" bar. */
export function ContactList({ contacts, groups, activeGroup, groupsReady }: { contacts: Contact[]; groups: ContactGroup[]; activeGroup: ContactGroup | null; groupsReady: boolean }) {
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [target, setTarget] = useState("");
  const [, run, pending] = useToastAction(changeGroupMembers, () => setTicked(new Set()));
  const groupsOf = (id: string) => groups.filter((g) => g.memberIds.includes(id));
  const toggle = (id: string) =>
    setTicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const hidden = [...ticked].map((id) => <input key={id} type="hidden" name="contact_ids" value={id} />);
  return (
    <div className="surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/50 bg-cream-50 px-5 py-3">
        <p className="text-sm font-semibold">
          {activeGroup ? `${activeGroup.name}: ` : ""}
          {contacts.length} {contacts.length === 1 ? "contact" : "contacts"}
          {activeGroup?.defaultJoining && <span className="font-normal text-muted"> · joins {JOINING_DEFAULT_LABEL[activeGroup.defaultJoining].toLowerCase()}</span>}
          {activeGroup?.isHousehold && <span className="font-normal text-muted"> · household</span>}
        </p>
        {groupsReady && groups.length > 0 && contacts.length > 0 && <p className="text-xs text-muted">Tick people to add them to a group.</p>}
      </div>
      {groupsReady && ticked.size > 0 && (
        <div className="sticky top-16 z-10 flex flex-wrap items-center gap-2 border-b border-line/50 bg-gold/15 px-5 py-3" data-testid="group-bar">
          <span className="text-sm font-semibold">{ticked.size} chosen</span>
          {groups.length > 0 ? (
            <form action={run} className="flex flex-wrap items-center gap-2">
              {hidden}
              <label className="sr-only" htmlFor="add-to-group">Group</label>
              <select id="add-to-group" name="group_id" value={target} onChange={(e) => setTarget(e.target.value)} className="input py-1.5 text-sm">
                <option value="">Choose a group…</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn btn-pine btn-sm" disabled={!target || pending}>
                Add to group
              </button>
            </form>
          ) : (
            <span className="text-sm text-muted">Make a group first with + New group.</span>
          )}
          {activeGroup && (
            <form action={run}>
              {hidden}
              <input type="hidden" name="group_id" value={activeGroup.id} />
              <input type="hidden" name="mode" value="remove" />
              <button type="submit" className="btn btn-outline btn-sm" disabled={pending}>
                Take out of {activeGroup.name}
              </button>
            </form>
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
            <li key={contact.id} className="px-5 py-3.5 hover:bg-cream-50/70">
              <div className="flex items-center gap-4">
                {groupsReady && (
                  <input
                    type="checkbox"
                    checked={ticked.has(contact.id)}
                    onChange={() => toggle(contact.id)}
                    aria-label={`Choose ${contact.name}`}
                    className="h-5 w-5 shrink-0 accent-pine"
                  />
                )}
                <Avatar name={contact.name} />
                <div className="min-w-0 flex-1">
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
                <DeleteContactButton contactId={contact.id} name={contact.name} />
              </div>
              {openRow === contact.id && <RowGroups contact={contact} groups={groups} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
