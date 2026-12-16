"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { readCardForm, validateCard, validateGiftV2 } from "@/lib/card-input";
import { giftV2Enabled } from "@/lib/gift-v2";
import { joiningTypeId, saveJoiningNotes } from "@/lib/joining-server";
import { friendlyDbError } from "@/lib/db-error";
import type { CardFormState } from "@/lib/form-state";
import { inviteContacts } from "@/lib/invitations";
import { saveInviteTypes } from "@/lib/invite-types-server";
import { inviteWithGroupDefaults } from "@/lib/invitations";
import { quickStartOf } from "@/lib/quick-starts";
import { BREAKOUT_SUGGESTIONS } from "@/lib/breakouts";
import { cleanWelcomeText } from "@/lib/welcome";
import { saveV622Choices } from "@/lib/v622-server";

export async function createCard(_prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const { supabase, userId } = await requireUser();

  const values = readCardForm(formData);
  const checked = validateCard(values);
  if ("error" in checked) return { error: checked.error, values };
  let giftCols = {};
  if (values.gift_v2 === "1" && giftV2Enabled()) {
    const gift = validateGiftV2(values);
    if ("error" in gift) return { error: gift.error, values };
    giftCols = gift.cols;
  }

  const { data: card, error } = await supabase
    .from("cards")
    .insert({ owner_id: userId, ...checked.row, ...giftCols })
    .select("id")
    .single();

  if (error || !card) {
    console.error("createCard", error);
    return { error: friendlyDbError(error, "Could not create the card. Please try again."), values };
  }

  // The card exists now, so never return an error after this point (a retry would
  // create a duplicate). If inviting fails, land on the card and say so.
  let notice = "?notice=created";
  let guestTypeId: string | null = null;
  if (values.joining === "1") {
    // v6.6: the database gives every new card In person / Online / Either.
    if (values.join_in_person_note || values.join_online_note) {
      const noteError = await saveJoiningNotes(supabase, card.id, values);
      if (noteError) {
        console.error("createCard save_joining_notes", noteError);
        notice = "?notice=types_failed";
      }
    }
    guestTypeId = await joiningTypeId(supabase, card.id, values.new_guest_join);
  } else if (values.invite_types.length > 0) {
    const saved = await saveInviteTypes(supabase, card.id, values.invite_types);
    if (saved.error) {
      console.error("createCard save_invite_types", saved.error);
      notice = "?notice=types_failed";
    } else {
      guestTypeId = saved.types[Number(values.new_guest_type) || 0]?.id ?? null;
    }
  }
  if (values.contact_ids.length > 0) {
    const result = values.joining === "1"
      ? await inviteWithGroupDefaults(supabase, card.id, values.contact_ids, guestTypeId, formData.get("group_joining"))
      : await inviteContacts(supabase, card.id, values.contact_ids, guestTypeId);
    if (result.error) notice = "?notice=invites_failed";
  }
  // v6.7 (migration 010): saved separately so an older database still creates the card.
  if (values.morning_v67 === "1") {
    const { error: morningError } = await supabase.from("cards").update({ party_morning_email: values.party_morning_email === true }).eq("id", card.id);
    // v6.24 (021): the note's formatting (ignored on an older database).
    if (values.message_format === "basic") await supabase.from("cards").update({ message_format: "basic" }).eq("id", card.id);
    if (morningError) console.error("createCard party_morning_email", morningError);
  }
  // v6.21 (018): which kind of party. Saved separately so a database before 018 still creates the card.
  {
    const picked = String(formData.get("party_kind") ?? "");
    const kind = picked === "online" || picked === "gathering" ? picked : checked.row.in_person === false ? "online" : "gathering";
    const { error: kindError } = await supabase.from("cards").update({ party_kind: kind }).eq("id", card.id);
    if (kindError) console.error("createCard party_kind", kindError.message);
  }
  // v6.16 (016): the optional welcome line, saved separately so an older database still creates the card.
  if (values.welcome_v616 === "1" && values.welcome_on === true) {
    const { error: welcomeError } = await supabase.from("cards").update({ welcome_on: true, welcome_text: cleanWelcomeText(values.welcome_text) }).eq("id", card.id);
    if (welcomeError) console.error("createCard welcome", welcomeError.message);
  }
  // v6.22 (019): gifts for the guest of honor, and who's bringing what on kinds with no gifts by default.
  await saveV622Choices(supabase, card.id, values, true);
  if (quickStartOf(values.quick_start)?.breakouts && values.live_room_enabled) {
    const rooms = BREAKOUT_SUGGESTIONS.filter((r) => r.name !== "Santa watch").map((r, i) => ({ card_id: card.id, name: r.name, emoji: r.emoji, grown_up_recommended: r.grownUp === true, sort_order: i }));
    const { error: roomsError } = await supabase.from("live_breakouts").insert(rooms);
    if (roomsError) console.error("createCard live_breakouts", roomsError.message);
  }

  revalidatePath("/cards");
  revalidatePath("/dashboard");
  redirect(`/cards/${card.id}${notice}`);
}
