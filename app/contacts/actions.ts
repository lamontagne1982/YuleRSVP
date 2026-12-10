"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import {
  emptyContactForm,
  type ContactFormState,
  type DeleteContactState,
} from "@/lib/form-state";
import { parseDeletedContact, type DeletedContact } from "@/lib/contact-people";
import { first } from "@/lib/rsvp";
import { EMAIL_RE, formString, isUuid } from "@/lib/validation";

export async function addContact(
  _prev: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  const { supabase, userId } = await requireUser();

  const values = {
    name: formString(formData, "name").trim(),
    phone: formString(formData, "phone").trim(),
    email: formString(formData, "email").trim(),
  };

  if (!values.name) {
    return { error: "Please enter a name.", ok: false, values };
  }
  if (values.name.includes("@")) {
    return { error: "Use the person's name here, like \u201cAunt Mabel\u201d. Their email goes in the Email field.", ok: false, values };
  }
  if (values.name.length > 120) {
    return { error: "That name is too long.", ok: false, values };
  }
  if (values.phone.length > 40) {
    return { error: "That phone number is too long.", ok: false, values };
  }
  if (values.email && !EMAIL_RE.test(values.email)) {
    return { error: "That email address doesn't look right.", ok: false, values };
  }

  const { error } = await supabase.from("contacts").insert({
    owner_id: userId,
    name: values.name,
    phone: values.phone || null,
    email: values.email || null,
  });

  if (error) {
    // 23505 = unique_violation: contacts_owner_email_unique (one saved email per host).
    if (error.code === "23505") {
      return {
        error: `You already have a contact with the email ${values.email}.`,
        ok: false,
        values,
      };
    }
    // 23514 = check_violation (blank name or malformed email).
    if (error.code === "23514") {
      return {
        error: "Please check the name and email and try again.",
        ok: false,
        values,
      };
    }
    console.error("addContact", error);
    return {
      error: "Could not save that contact. Please try again.",
      ok: false,
      values,
    };
  }

  // Contacts feed the contacts page and the card pickers, so refresh everything.
  revalidatePath("/", "layout");
  return { ...emptyContactForm, ok: true };
}

export async function deleteContact(
  _prev: DeleteContactState,
  formData: FormData,
): Promise<DeleteContactState> {
  const { supabase } = await requireUser();

  const contactId = formString(formData, "contact_id");
  if (!isUuid(contactId)) {
    return { error: "That contact could not be found." };
  }

  // v6.15: remember who they are and which groups they were in, so the Undo toast can put them back.
  // (A contact on a guest list can't be deleted at all, so an undo never has invitations to restore.)
  const { data: row } = await supabase.from("contacts").select("id, name, email, phone").eq("id", contactId).maybeSingle();
  const { data: memberships } = await supabase.from("contact_group_members").select("group_id").eq("contact_id", contactId);
  const undo: DeletedContact | null = row
    ? { id: row.id, name: row.name, email: row.email, phone: row.phone, groupIds: ((memberships ?? []) as { group_id: string }[]).map((m) => m.group_id) }
    : null;

  const { error } = await supabase.from("contacts").delete().eq("id", contactId);

  if (error) {
    // invitations.contact_id is ON DELETE RESTRICT, so a contact who is still on a
    // card's guest list cannot be deleted. Postgres reports a RESTRICT block as
    // 23001 (restrict_violation); 23503 (foreign_key_violation) is included in case
    // the constraint is ever changed to NO ACTION.
    if (error.code === "23001" || error.code === "23503") {
      const { data } = await supabase
        .from("invitations")
        .select("cards(title)")
        .eq("contact_id", contactId);

      const titles = [
        ...new Set(
          ((data ?? []) as { cards: { title: string } | { title: string }[] | null }[])
            .map((row) => first(row.cards)?.title)
            .filter((title): title is string => Boolean(title)),
        ),
      ];
      const shown = titles.slice(0, 3).map((title) => `"${title}"`);
      const extra = titles.length > shown.length ? ` and ${titles.length - shown.length} more` : "";
      const where = shown.length ? ` (${shown.join(", ")}${extra})` : "";

      return {
        error: `This contact is still invited to a card${where}. Remove them from the guest list there first, then delete them here.`,
      };
    }
    console.error("deleteContact", error);
    return { error: "Could not delete that contact. Please try again." };
  }

  revalidatePath("/", "layout");
  return { error: null, undo };
}

/** v6.15: the Undo toast after Delete. Puts the contact back (same id) and into the groups they were in. */
export async function undoDeleteContact(snapshot: unknown): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireUser();
  const c = parseDeletedContact(snapshot);
  if (!c) return { error: "That contact could not be restored." };
  const { error } = await supabase.from("contacts").insert({ id: c.id, owner_id: userId, name: c.name, email: c.email, phone: c.phone });
  if (error) {
    if (error.code === "23505") return { error: "That person is already back in your contacts." };
    console.error("undoDeleteContact", error);
    return { error: "Could not undo that. Please add them again." };
  }
  if (c.groupIds.length > 0) {
    // Only groups that still exist (and are yours: row security) come back.
    const { data: groups } = await supabase.from("contact_groups").select("id").in("id", c.groupIds);
    const ids = ((groups ?? []) as { id: string }[]).map((g) => g.id);
    if (ids.length > 0) {
      await supabase.from("contact_group_members").insert(ids.map((group_id) => ({ group_id, contact_id: c.id })));
    }
  }
  revalidatePath("/", "layout");
  return { error: null };
}
