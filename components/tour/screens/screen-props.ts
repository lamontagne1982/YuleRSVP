import type { TourAction, TourData } from "@/lib/tour/types";

/** What every mock screen receives from the tour player. */
export type ScreenProps = {
  data: TourData;
  /** Save what the visitor typed so later screens can show it. */
  update: (patch: Partial<TourData>) => void;
  /** Report an action (click on a data-tour control, a form submit, or a named event). */
  act: (action: TourAction) => void;
  /** Which beat of the step is showing (0 = the step's first highlight). */
  beat: number;
  /** The `props` from the step's TourScreen. */
  props: Record<string, unknown>;
  /** Start the tour over (finish and epilogue screens use this). */
  restart: () => void;
  /** v6.12: the transition into this step is over (timed things on the screen start now). */
  settled?: boolean;
};
