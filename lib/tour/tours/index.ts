import type { TourDefinition } from "@/lib/tour/types";
import { sendAnInvitation } from "@/lib/tour/tours/send-an-invitation";

/**
 * Every tour, in the order the /tour page lists them.
 * To add one: create lib/tour/tours/<slug>.ts and add it here. Its page,
 * /tour/<slug>, appears automatically.
 */
export const TOURS: TourDefinition[] = [sendAnInvitation];

export function tourBySlug(slug: string): TourDefinition | null {
  return TOURS.find((t) => t.slug === slug) ?? null;
}
