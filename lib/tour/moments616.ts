import { clockMinutes, effectiveOpens, minutesLabel, type Moment } from "@/lib/moments";

/**
 * v6.16 demo: the parts of the party, timed from the party's own start time (so they always make sense):
 * the toast half an hour in, the gift exchange an hour and a half in, carols at two hours.
 */
export function demoStart(time: string | null | undefined): string {
  return clockMinutes(time) === null ? "18:00" : (time as string).slice(0, 5);
}

const hhmm = (mins: number) => String(Math.floor(((mins % 1440) + 1440) % 1440 / 60)).padStart(2, "0") + ":" + String((((mins % 1440) + 1440) % 1440) % 60).padStart(2, "0");

export function demoTimes(time: string | null | undefined): { toast: string; gifts: string; carols: string } {
  const s = clockMinutes(demoStart(time)) as number;
  return { toast: hhmm(s + 30), gifts: hhmm(s + 90), carols: hhmm(s + 120) };
}

/** The demo card's moments. `giftsTimed`: the host has given the gift exchange its time yet. */
export function demoMoments(time: string | null | undefined, giftsTimed = true): Moment[] {
  const t = demoTimes(time);
  return [
    { key: "toast", label: "The toast", at: t.toast, custom: false, approx: true },
    { key: "gifts", label: "Gift exchange", at: giftsTimed ? t.gifts : null, custom: false, approx: true },
    { key: "kids", label: "Time with the kids", at: null, custom: false, approx: true },
    { key: "hi", label: "Just to say hi", at: null, custom: false, approx: true },
    { key: "c1", label: "Carols by the piano", at: t.carols, custom: true, approx: true },
  ];
}

/** "19:00": when the room opens if it opens 30 minutes before the gift exchange. */
export function demoRoomOpens(time: string | null | undefined): string {
  const start = demoStart(time);
  const mins = effectiveOpens(30, demoTimes(time).gifts, start);
  return hhmm((clockMinutes(start) as number) - mins);
}

/** "7:00 PM" */
export const clockLabel = (hh: string) => minutesLabel(clockMinutes(hh) as number);

/** How the narration says a time: "seven" for 19:00, "seven thirty" for 19:30. */
export function spokenClock(hh: string): string {
  const total = clockMinutes(hh) as number;
  const words = ["twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven"];
  const h = Math.floor(total / 60) % 12;
  const m = total % 60;
  const mins: Record<number, string> = { 15: " fifteen", 30: " thirty", 45: " forty-five" };
  return words[h] + (m === 0 ? "" : (mins[m] ?? " " + m));
}
