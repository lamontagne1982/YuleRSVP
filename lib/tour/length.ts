import { narrationOf, type TourData, type TourDefinition, type TourPart, type TourStep } from "@/lib/tour/types";

/**
 * v6.12: how long a tour or refresher takes, from its narration (about 2.6 spoken words a
 * second) plus a few seconds per step for the visitor's click and the transition.
 * Used by /demo and the first-sign-in prompt, and checked against the walks in TOUR.md.
 */
export const WORDS_PER_SECOND = 2.6;
export const STEP_OVERHEAD_S = 4;

export function speechSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return words / WORDS_PER_SECOND;
}

function activeSteps(steps: TourStep[], data: TourData): TourStep[] {
  return steps.filter((s) => !s.when || s.when(data));
}

export function stepsSeconds(steps: TourStep[], data: TourData): number {
  return activeSteps(steps, data).reduce((t, s) => t + speechSeconds(narrationOf(s, data)) + STEP_OVERHEAD_S, 0);
}

export function partSteps(tour: TourDefinition, part: TourPart): TourStep[] {
  if (part.steps) return part.steps;
  const from = tour.steps.findIndex((s) => s.id === part.from);
  const to = tour.steps.findIndex((s) => s.id === part.to);
  return from >= 0 && to >= from ? tour.steps.slice(from, to + 1) : [];
}

/** "About 8 minutes", "About 1 minute", "Under a minute". */
export function lengthLabel(seconds: number): string {
  if (seconds < 50) return "Under a minute";
  const m = Math.max(1, Math.round(seconds / 60));
  return "About " + m + (m === 1 ? " minute" : " minutes");
}

/** A fixed day, so lengths render the same everywhere (the dates only change a word or two). */
const SAMPLE_DAY = new Date(Date.UTC(2026, 10, 2, 12));

export function tourLength(tour: TourDefinition, now = SAMPLE_DAY): { seconds: number; steps: number } {
  const data = tour.initialData(now);
  return { seconds: stepsSeconds(tour.steps, data), steps: activeSteps(tour.steps, data).length };
}

export function partLength(tour: TourDefinition, part: TourPart, now = SAMPLE_DAY): { seconds: number; steps: number } {
  const base = tour.initialData(now);
  const data = { ...base, ...part.data(base) };
  const steps = partSteps(tour, part);
  return { seconds: stepsSeconds(steps, data), steps: activeSteps(steps, data).length };
}
