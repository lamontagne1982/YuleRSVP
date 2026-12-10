"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { cleanGroupName } from "@/lib/contact-groups";
import { cleanNewPeople } from "@/lib/contact-people";
import { friendlyDbError } from "@/lib/db-error";
import type { ActionResult } from "@/lib/form-state";
import { formString, isUuid } from "@/lib/validation";

/* v6.7 contact groups. RLS (migration 010) limits every row to the signed-in host. */

const ok = (message: string): ActionResult => ({ ok: true, message, error: null });
const fail = (error: string): ActionResult => ({ ok: false, message: null, error });
const JOIN = ["in_person", "online", "either", "drop_in"];

function refresh() {
  revalidatePath("/contacts");
  revalidatePath("/cards", "layout");
}

function groupFields(formData: FormData) {
  const name = cleanGroupName(formString(formData, "name"));
  const join = formString(formData, "default_joining");
  return { name, default_joining: JOIN.includes(join) ? join : null, is_household: formData.get("is_household") === "on" };
}

export async function createContactGroup(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await requireUser();
  const fields = groupFields(formData);
  if (!fields.name) return fail("Give the group a name, like Family or Work.");
  // v6.15: brand-new people typed right in the New group form become contacts first.
  const typed = cleanNewPeople(formData.getAll("new_name").map(String), formData.getAll("new_email").map(String), formData.getAll("new_phone").map(String));
  if (typed.error) return fail(typed.error);
  const { data, error } = await supabase.from("contact_groups").insert({ ...fields, owner_id: userId }).select("id").single();
  if (error) {
    if (error.code === "23505") return fail(`You already have a group called “${fields.name}”.`);
    return fail(friendlyDbError(error, "Could not save the group. Please try again."));
  }
  const ids = new Set(formData.getAll("contact_ids").filter(isUuid));
  for (const person of typed.people) {
    // Someone you already have (same email) is reused, not duplicated.
    if (person.email) {
      const { data: same } = await supabase.from("contacts").select("id").ilike("email", person.email.replace(/[\\%_]/g, "\\$&")).maybeSingle();
      if (same) {
        ids.add(same.id);
        continue;
      }
    }
    const { data: made } = await supabase.from("contacts").insert({ owner_id: userId, name: person.name, email: person.email || null, phone: person.phone || null }).select("id").single();
    if (made) ids.add(made.id);
  }
  if (ids.size > 0) {
    await supabase.from("contact_group_members").insert([...ids].map((contact_id) => ({ group_id: data.id, contact_id })));
  }
  refresh();
  revalidatePath("/", "layout");
  const n = ids.size;
  return ok(n > 0 ? "“" + fields.name + "” made with " + n + (n === 1 ? " person." : " people.") : "“" + fields.name + "” made. Add people to it from your list.");
}

export async function updateContactGroup(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const id = formString(formData, "group_id");
  if (!isUuid(id)) return fail("That group could not be found.");
  const fields = groupFields(formData);
  if (!fields.name) return fail("Give the group a name.");
  const { error } = await supabase.from("contact_groups").update(fields).eq("id", id);
  if (error) {
    if (error.code === "23505") return fail(`You already have a group called “${fields.name}”.`);
    return fail(friendlyDbError(error, "Could not save the group. Please try again."));
  }
  refresh();
  return ok("Group saved.");
}

export async function deleteContactGroup(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const id = formString(formData, "group_id");
  if (!isUuid(id)) return fail("That group could not be found.");
  const { error } = await supabase.from("contact_groups").delete().eq("id", id);
  if (error) return fail(friendlyDbError(error, "Could not delete the group. Please try again."));
  refresh();
  return ok("Group deleted. Everyone in it is still in your contacts.");
}

/** "Select several → Add to group" (and "Take out of this group"). */
export async function changeGroupMembers(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const groupId = formString(formData, "group_id");
  const remove = formString(formData, "mode") === "remove";
  const ids = formData.getAll("contact_ids").filter(isUuid);
  if (!isUuid(groupId)) return fail("Pick a group first.");
  if (ids.length === 0) return fail("Tick one or more people first.");
  const { error } = remove
    ? await supabase.from("contact_group_members").delete().eq("group_id", groupId).in("contact_id", ids)
    : await supabase.from("contact_group_members").upsert(ids.map((contact_id) => ({ group_id: groupId, contact_id })), { onConflict: "group_id,contact_id", ignoreDuplicates: true });
  if (error) return fail(friendlyDbError(error, "Could not update the group. Please try again."));
  refresh();
  const n = ids.length;
  return ok(remove ? `Took ${n} ${n === 1 ? "person" : "people"} out of the group.` : `Added ${n} ${n === 1 ? "person" : "people"} to the group.`);
}

/** One contact's Groups checklist. */
export async function setContactGroups(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const contactId = formString(formData, "contact_id");
  if (!isUuid(contactId)) return fail("That contact could not be found.");
  const want = new Set(formData.getAll("group_ids").filter(isUuid));
  const { data: current, error: readError } = await supabase.from("contact_group_members").select("group_id").eq("contact_id", contactId);
  if (readError) return fail(friendlyDbError(readError, "Could not load the groups. Please try again."));
  const have = new Set(((current ?? []) as { group_id: string }[]).map((r) => r.group_id));
  const add = [...want].filter((g) => !have.has(g));
  const drop = [...have].filter((g) => !want.has(g));
  if (add.length) {
    const { error } = await supabase.from("contact_group_members").insert(add.map((group_id) => ({ group_id, contact_id: contactId })));
    if (error) return fail(friendlyDbError(error, "Could not save the groups. Please try again."));
  }
  if (drop.length) {
    const { error } = await supabase.from("contact_group_members").delete().eq("contact_id", contactId).in("group_id", drop);
    if (error) return fail(friendlyDbError(error, "Could not save the groups. Please try again."));
  }
  refresh();
  return ok("Groups saved.");
}
