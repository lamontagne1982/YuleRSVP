"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import type { CardFormState, CardFormValues } from "@/lib/form-state";
import { defaultCardForm } from "@/lib/form-state";
import { inviteContacts } from "@/lib/invitations";
import type { CardDesign, DeliveryStyle } from "@/lib/types";
import { formString, isClockTime, isIsoDate, isUuid } from "@/lib/validation";

const DESIGNS: readonly CardDesign[] = ["snowman", "christmas_tree"];
const DELIVERY_STYLES: readonly DeliveryStyle[] = [
  "static_image",
  "animated_envelope",
];

export async function createCard(
  _prev: CardFormState,
  formData: FormData,
): Promise<CardFormState> {
  const { supabase, userId } = await requireUser();

  const design = DESIGNS.find((d) => d === formString(formData, "design"));
  const deliveryStyle = DELIVERY_STYLES.find(
    (d) => d === formString(formData, "delivery_style"),
  );
  const contactIds = [
    ...new Set(formData.getAll("contact_ids").filter(isUuid)),
  ];

  const values: CardFormValues = {
    title: formString(formData, "title").trim(),
    design: design ?? defaultCardForm.values.design,
    delivery_style: deliveryStyle ?? defaultCardForm.values.delivery_style,
    greeting: formString(formData, "greeting").trim(),
    party_address: formString(formData, "party_address").trim(),
    party_date: formString(formData, "party_date").trim(),
    party_time: formString(formData, "party_time").trim(),
    special_instructions: formString(formData, "special_instructions").trim(),
    contact_ids: contactIds,
  };

  const fail = (error: string): CardFormState => ({ error, values });

  if (!values.title) return fail("Please give the card a title.");
  if (values.title.length > 120) return fail("That title is too long.");
  if (!design) return fail("Choose a design.");
  if (!deliveryStyle) return fail("Choose how the card is delivered.");
  if (!values.greeting) return fail("Please write a greeting.");
  if (values.greeting.length > 500) return fail("That greeting is too long (500 characters max).");
  if (!values.party_address) return fail("Please enter the party address.");
  if (values.party_address.length > 300) return fail("That address is too long.");
  if (!isIsoDate(values.party_date)) return fail("Please choose a valid party date.");
  if (values.party_time && !isClockTime(values.party_time)) {
    return fail("Please choose a valid time, or leave it blank.");
  }
  if (values.special_instructions.length > 1000) {
    return fail("The special instructions are too long (1,000 characters max).");
  }

  const { data: card, error } = await supabase
    .from("cards")
    .insert({
      owner_id: userId,
      title: values.title,
      design,
      delivery_style: deliveryStyle,
      greeting: values.greeting,
      party_address: values.party_address,
      party_date: values.party_date,
      party_time: values.party_time || null,
      special_instructions: values.special_instructions || null,
    })
    .select("id")
    .single();

  if (error || !card) {
    console.error("createCard", error);
    return fail("Could not create the card. Please try again.");
  }

  // The card exists now, so never return an error after this point (a retry would
  // create a duplicate). If inviting fails, land on the card and say so.
  let notice = "?notice=created";
  if (contactIds.length > 0) {
    const result = await inviteContacts(supabase, card.id, contactIds);
    if (result.error) notice = "?notice=invites_failed";
  }

  revalidatePath("/cards");
  revalidatePath("/dashboard");
  redirect(`/cards/${card.id}${notice}`);
}
