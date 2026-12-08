"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import {
  emptyContactForm,
  type ContactFormState,
  type DeleteContactState,
} from "@/lib/form-state";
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
  return { error: null };
}
