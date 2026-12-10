import { trackerOf, type TrackerKind } from "@/lib/occasions";

export type PanelTab = "cook" | "tracker";

/**
 * v6.15 which tabs the video room's one side panel has. The holiday tracker belongs to the OCCASION
 * (Christmas: Santa, Easter: the Easter Bunny), never to the recipe: a Christmas card with no recipe
 * has a Santa-only panel (no tabs, no empty recipe tab). Recipe-only cards have the recipe alone.
 * Two tabs only when there is both a recipe and a tracker.
 */
export function roomPanels(category: string | null | undefined, hasRecipe: boolean): { tracker: TrackerKind | null; tabs: PanelTab[] } {
  const tracker = trackerOf(category);
  const tabs: PanelTab[] = [];
  if (hasRecipe) tabs.push("cook");
  if (tracker) tabs.push("tracker");
  return { tracker, tabs };
}

/** Show the tab strip only when there is something to switch between. */
export const showPanelTabs = (tabs: PanelTab[]) => tabs.length > 1;
