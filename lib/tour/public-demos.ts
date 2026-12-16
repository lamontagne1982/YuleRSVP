import { partLength, stepsSeconds, tourLength } from "@/lib/tour/length";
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
  | "bunny"
  | "honoree"
  | "game";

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
  /** v6.21: a full tour for one kind of party. */
  preset?: { partyKind: "gathering" | "online"; inPerson?: boolean; address?: string; title?: string };
  /** v6.21: gallery group. */
  group?: "gathering" | "online" | "both";
  /** v6.21: this is one of the full-length tours. */
  full?: boolean;
};

type Row = { slug: string; part: string | null; title: string; line: string; art: DemoArt; preset?: PublicDemo["preset"]; group?: PublicDemo["group"]; full?: boolean };

const MAIN = "send-an-invitation";

const ROWS: Row[] = [
  { slug: "full", part: null, title: "A whole YuleRSVP party, start to finish", line: "You make a card, send it, watch the replies roll in, swap gifts and gather on video, all in one cozy walk-through.", art: "globe" },
  // v6.21: one full-length tour for each kind of party. Both share the opening scenes (sign in, dashboard, making the card).
  { slug: "gathering", part: null, title: "A Gathering, start to finish", line: "An in-person party: make the card, invite everyone, follow the replies, mark someone as coming, and see family drop in by video or phone with the Santa tracker.", art: "card", preset: { partyKind: "gathering" }, group: "gathering", full: true },
  { slug: "online-party", part: null, title: "An Online Party, start to finish", line: "Everyone together on screen: the invite in the family group text, the reply, shopping on Amazon and tracking the gift, a co-host, the recipe, teams with their own video spaces, a game and the gift opening.", art: "video", preset: { partyKind: "online", inPerson: false, address: "", title: "Online cookie night" }, group: "online", full: true },
  { slug: "create-card", part: "create-card", title: "Make your party card", line: "Pick a design, add the date and address, and watch your invitation come together.", art: "card" , group: "both" },
  { slug: "guest-groups", part: "guest-groups", title: "Sort your guests into groups", line: "Family, friends and neighbors in tidy groups, and how to delete one safely.", art: "groups" , group: "both" },
  { slug: "invite", part: "invite", title: "Send your invitations", line: "Email them, or drop one link in the family group text, then see what your guest sees.", art: "envelope" , group: "both" },
  { slug: "find-invitation", part: "find-invitation", title: "Find your invitation without the link", line: "Lost the text? Type your email or phone on the home page and your invitation, and the number to call, are right there.", art: "envelope" , group: "both" },
  { slug: "moment-times", part: "moment-times", title: "Set times for each part of the party", line: "Dinner, gifts and games each get their own time, so guests can drop in for what they can make.", art: "clock" , group: "gathering" },
  { slug: "gift-groups", part: "gift-groups", title: "Choose who joins what", line: "Decide which groups join the gift exchange and which just drop in, and see how each invitation reads.", art: "venn" , group: "gathering" },
  { slug: "gift-exchange", part: "gift-exchange", title: "Join the gift exchange", line: "A guest says yes to Secret Santa, confirms an address and picks a few wishes.", art: "gifts" , group: "both" },
  { slug: "shop", part: "shop", title: "Find your person and shop", line: "Unwrap who you're shopping for, browse ideas by price and mark it bought.", art: "bag" , group: "both" },
  { slug: "grab-bag", part: "grab-bag", title: "Shop for a grab bag gift", line: "Find something silly within the budget, search for anything, and wrap it up.", art: "plunger" , group: "gathering" },
  { slug: "check-in", part: "check-in", title: "Check in on the shoppers", line: "See who still needs a gift and send one gentle reminder.", art: "checklist" , group: "both" },
  { slug: "video-party", part: "video-party", title: "Join the video party", line: "Party day: the countdown, the video room, and Where's Santa on the globe.", art: "video" , group: "gathering" },
  { slug: "join-by-phone", part: "join-by-phone", title: "Join the party by phone", line: "Grandma calls in from her landline and she's right there with everyone.", art: "phone" , group: "gathering" },
  { slug: "cook-together", part: "cook-together", title: "Cook together", line: "Bring in a recipe from a link, tidy it up and cook along one big step at a time.", art: "pot" , group: "online" },
  { slug: "online-cooking-party", part: "online-cooking-party", title: "Host an online cooking party", line: "A cookie night over video, from the invitation to cooking along together.", art: "cookies" , group: "online" },
  { slug: "gathering-replies", part: "gathering-replies", title: "See replies and mark someone as coming", line: "The replies in one sentence, Mark as coming for a guest who told you, the guest list filters, and Who's bringing what.", art: "checklist", group: "gathering" },
  { slug: "online-party-page", part: "online-party-page", title: "Get an Online Party ready", line: "The join link and start time, a recipe tidied into steps, the game plan, and who's joining.", art: "video", group: "online" },
  { slug: "online-invite", part: "online-invite", title: "Invite guests to an Online Party", line: "Paste the link in the family group text, and watch a guest open the invitation and reply.", art: "envelope", group: "online" },
  { slug: "online-gift-ideas", part: "online-gift-ideas", title: "Shop on Amazon for your person", line: "See who you're shopping for, open an idea on Amazon, copy the address at checkout, and mark it bought.", art: "bag", group: "online" },
  { slug: "track-a-gift", part: "track-a-gift", title: "Track a gift you sent", line: "Save the tracking link on your own invitation. The person getting the gift never sees it, or who sent it.", art: "gifts", group: "online" },
  { slug: "add-a-co-host", part: "add-a-co-host", title: "Add a co-host", line: "Add a helper by email. They get one button, add a name and a password, and land on the party.", art: "groups", group: "online" },
  { slug: "gifts-for-guest-of-honor", part: "gifts-for-guest-of-honor", title: "Gifts for the guest of honor", line: "Pick Graduation from the party picker, name the graduate, and see guests get gift ideas just for her, with no names drawn.", art: "honoree", group: "both" },
  { slug: "play-a-game", part: "play-a-game", title: "Play a game at your party", line: "Start Yule Know It with one tap, answer from every screen, watch the right answer glow gold and cheer the winner.", art: "game", group: "online" },
  { slug: "easter-bunny", part: "easter-bunny", title: "Track the Easter Bunny", line: "An Easter party with a video call for far-away family, and a bunny on the map.", art: "bunny" , group: "gathering" },
];

function build(): PublicDemo[] {
  const tour = tourBySlug(MAIN) ?? TOURS[0];
  const out: PublicDemo[] = [];
  for (const r of ROWS) {
    const part = r.part ? tour.parts?.find((p) => p.id === r.part) : null;
    if (r.part && !part) continue; // a refresher that no longer exists simply isn't listed
    const seconds = part ? partLength(tour, part).seconds : r.preset ? stepsSeconds(tour.steps, { ...tour.initialData(new Date(Date.UTC(2026, 10, 2, 12))), ...r.preset }) : tourLength(tour).seconds;
    out.push({
      slug: r.slug,
      tourSlug: tour.slug,
      partId: r.part,
      title: r.title,
      line: r.line,
      art: r.art,
      seconds,
      minutes: Math.max(1, Math.round(seconds / 60)),
      preset: r.preset,
      group: r.group,
      full: r.full ?? r.part === null,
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
