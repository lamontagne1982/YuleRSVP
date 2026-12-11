import { partLength, tourLength } from "@/lib/tour/length";
import { TOURS, tourBySlug } from "@/lib/tour/tours";

/**
 * v6.17: the public demos. One shareable address each: /tour/full for the whole walkthrough
 * and /tour/<refresher id> for every refresher. Everything a gallery card, a link preview and
 * the preview picture need lives here, so they never drift apart.
 *
 * The warm one-liners say what the visitor will see. They are plain data, no sign-in and no
 * real data are needed to render any of it.
 */
export type DemoArt =
  | "globe"
  | "card"
  | "groups"
  | "envelope"
  | "gifts"
  | "bag"
  | "checklist"
  | "video"
  | "phone"
  | "pot"
  | "clock"
  | "plunger"
  | "venn"
  | "cookies"
  | "bunny";

export type PublicDemo = {
  /** The address: /tour/<slug>. "full" for the whole walkthrough, else the refresher id. */
  slug: string;
  tourSlug: string;
  /** The refresher id inside the tour; null for the whole walkthrough. */
  partId: string | null;
  /** The warm title on the card and in the preview ("Join the party by phone"). */
  title: string;
  /** One line, what you'll see. */
  line: string;
  art: DemoArt;
  seconds: number;
  /** "About 1 minute" style label for the card. */
  minutes: number;
};

type Row = { slug: string; part: string | null; title: string; line: string; art: DemoArt };

const MAIN = "send-an-invitation";

const ROWS: Row[] = [
  { slug: "full", part: null, title: "A whole YuleRSVP party, start to finish", line: "You make a card, send it, watch the replies roll in, swap gifts and gather on video, all in one cozy walk-through.", art: "globe" },
  { slug: "create-card", part: "create-card", title: "Make your party card", line: "Pick a design, add the date and address, and watch your invitation come together.", art: "card" },
  { slug: "guest-groups", part: "guest-groups", title: "Sort your guests into groups", line: "Family, friends and neighbors in tidy groups, and how to delete one safely.", art: "groups" },
  { slug: "invite", part: "invite", title: "Send your invitations", line: "Email them, or drop one link in the family group text, then see what your guest sees.", art: "envelope" },
  { slug: "find-invitation", part: "find-invitation", title: "Find your invitation without the link", line: "Lost the text? Type your email or phone on the home page and your invitation, and the number to call, are right there.", art: "envelope" },
  { slug: "moment-times", part: "moment-times", title: "Set times for each part of the party", line: "Dinner, gifts and games each get their own time, so guests can drop in for what they can make.", art: "clock" },
  { slug: "gift-groups", part: "gift-groups", title: "Choose who joins what", line: "Decide which groups join the gift exchange and which just drop in, and see how each invitation reads.", art: "venn" },
  { slug: "gift-exchange", part: "gift-exchange", title: "Join the gift exchange", line: "A guest says yes to Secret Santa, confirms an address and picks a few wishes.", art: "gifts" },
  { slug: "shop", part: "shop", title: "Find your person and shop", line: "Unwrap who you're shopping for, browse ideas by price and mark it bought.", art: "bag" },
  { slug: "grab-bag", part: "grab-bag", title: "Shop for a grab bag gift", line: "Find something silly within the budget, search for anything, and wrap it up.", art: "plunger" },
  { slug: "check-in", part: "check-in", title: "Check in on the shoppers", line: "See who still needs a gift and send one gentle reminder.", art: "checklist" },
  { slug: "video-party", part: "video-party", title: "Join the video party", line: "Party day: the countdown, the video room, and Where's Santa on the globe.", art: "video" },
  { slug: "join-by-phone", part: "join-by-phone", title: "Join the party by phone", line: "Grandma calls in from her landline and she's right there with everyone.", art: "phone" },
  { slug: "cook-together", part: "cook-together", title: "Cook together", line: "Bring in a recipe from a link, tidy it up and cook along one big step at a time.", art: "pot" },
  { slug: "online-cooking-party", part: "online-cooking-party", title: "Host an online cooking party", line: "A cookie night over video, from the invitation to cooking along together.", art: "cookies" },
  { slug: "easter-bunny", part: "easter-bunny", title: "Track the Easter Bunny", line: "An Easter party with a video call for far-away family, and a bunny on the map.", art: "bunny" },
];

function build(): PublicDemo[] {
  const tour = tourBySlug(MAIN) ?? TOURS[0];
  const out: PublicDemo[] = [];
  for (const r of ROWS) {
    const part = r.part ? tour.parts?.find((p) => p.id === r.part) : null;
    if (r.part && !part) continue; // a refresher that no longer exists simply isn't listed
    const seconds = part ? partLength(tour, part).seconds : tourLength(tour).seconds;
    out.push({
      slug: r.slug,
      tourSlug: tour.slug,
      partId: r.part,
      title: r.title,
      line: r.line,
      art: r.art,
      seconds,
      minutes: Math.max(1, Math.round(seconds / 60)),
    });
  }
  return out;
}

export const DEMOS: PublicDemo[] = build();

/**
 * The public origin the link previews point at: NEXT_PUBLIC_SITE_URL, else the live site.
 * Static on purpose, so the demo pages and their pictures are built ahead of time and need no request.
 */
export function previewOrigin(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "") || "https://www.yulersvp.com";
}

/** "1 min" / "8 min". */
export function demoMinutes(d: PublicDemo): string {
  return d.minutes + " min";
}

/** "A 1-minute walkthrough: Grandma calls in…". */
export function demoOgDescription(d: PublicDemo): string {
  return "A " + d.minutes + "-minute walkthrough: " + d.line;
}

/** "Join the party by phone · YuleRSVP". */
export function demoOgTitle(d: PublicDemo): string {
  return d.title + " · YuleRSVP";
}

/**
 * Which demo an address means. The old addresses keep working:
 * /tour/send-an-invitation is the whole walkthrough.
 */
export function demoBySlug(slug: string): PublicDemo | null {
  if (slug === MAIN) return DEMOS.find((d) => d.slug === "full") ?? null;
  return DEMOS.find((d) => d.slug === slug) ?? null;
}

/** Every address that should be built ahead of time. */
export const DEMO_SLUGS: string[] = [...DEMOS.map((d) => d.slug), MAIN];
