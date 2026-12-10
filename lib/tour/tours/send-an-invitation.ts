import { designLabel } from "@/lib/occasions";
import {
  chosenGuests,
  featuredGuest,
  giftRecipient,
  nextPartyDate,
  shortName,
} from "@/lib/tour/helpers";
import { spokenClock } from "@/lib/tour/moments616";
import type { TourData, TourDefinition, TourPart, TourStep } from "@/lib/tour/types";

/** "Uncle Joe" (or whoever we follow to the guest's side). */
const guest = (d: TourData) => {
  const g = featuredGuest(d);
  return g ? shortName(g.name) : "Your guest";
};

/** "her" / "his" for the example contacts. */
const their = (d: TourData) =>
  ["joe", "chris", "sam"].includes(featuredGuest(d)?.id ?? "") ? "his" : "her";
const he = (d: TourData) => (their(d) === "his" ? "he" : "she");
const recipient = (d: TourData) => {
  const r = giftRecipient(d);
  return r ? shortName(r.name) : "Maya";
};

const INVITE = { id: "guestInvite", side: "guest" as const, place: "yulersvp.com/invite/…" };
const CARD = "yulersvp.com/cards/christmas-party";

/**
 * Tour: "Plan a party, start to finish" (/tour/send-an-invitation; the address is kept so
 * old links work).
 *
 * v6.11 one main story: an in-person Christmas party where Uncle Joe joins online. Two
 * labelled forks that rejoin right away: email vs group chat, and Joe online (default) vs in
 * person. Chapters: Make the card, Invite, Secret Santa, Shopping, Check in, Party day.
 * Refreshers (parts, ?part=<id>) reuse these steps from a ready-made state; the online
 * cooking party has its own steps. See TOUR.md for the segment list and step counts.
 *
 * v6.12: each fork button goes straight into its path (email opens the confirm dialog, the
 * link is copied), each option says what's different, a "Your path" pill shows the branch,
 * and the rejoin is said out loud. The guest's text opt-in, the wider wish catalog, the one
 * reminder action (email once + copy for the group text), a recipe loaded from a link, and the
 * real Santa globe are all shown. Steps after a time jump say how you got there.
 */
const INVITE_PATH = (d: TourData) => (d.path === "link" ? "Group-chat link" : "Email");
const JOE_PATH = (d: TourData) => (d.joeOnline ? "Joe joins online" : "Joe comes in person");
const JOIN_PATH = (d: TourData) => (d.joinWay === "phone" ? "By phone" : d.joinWay === "text" ? "Text link" : "Email link");
/** v6.13: we watch the party on Joe's screen only when he joined with a link (on the phone, there's no screen). */
const joeScreen = (d: TourData) => d.joeOnline && d.joinWay !== "phone";

/** The guest's invitation, reached by email (a new window) or the group-chat link (same tab). */
const guestView = (via: "email" | "link"): TourStep => ({
  id: "guest-view-" + via,
  title: "What your guest sees",
  when: (d: TourData) => (via === "link" ? d.path === "link" : d.path !== "link"),
  screen: INVITE,
  transition:
    via === "link"
      ? { kind: "page" as const }
      : { kind: "window" as const, title: "YuleRSVP · Your invitation" },
  prompt: "Tap the envelope to open it.",
  narration: (d: TourData) =>
    via === "link"
      ? "Both ways end up here. " + guest(d) + " lands on " + their(d) + " own invitation. One tap opens it."
      : "Both ways end up here. The email opens " + guest(d) + "'s own invitation. One tap opens it.",
  pathLabel: via === "link" ? "Group-chat link (rejoins here)" : "Email (rejoins here)",
  advanceOn: { on: "event" as const, target: "envelope-opened" },
  arrivedVia: (d: TourData) =>
    via === "link" ? guest(d) + " confirmed " + their(d) + " email" : guest(d) + " clicked Open your invitation",
});

const STEPS: TourStep[] = [
  /* ---------------- Make the card ---------------- */
  {
    id: "start",
    chapter: "Make the card",
    title: "Start",
    screen: { id: "home", place: "yulersvp.com" },
    highlight: { targets: ["sign-in"], pointer: true },
    prompt: "Click Sign in.",
    narration: "Welcome to Yule R.S.V.P. Click sign in to get started.",
    advanceOn: { on: "click", target: "sign-in" },
    arrivedVia: "You opened YuleRSVP",
  },
  {
    id: "sign-in",
    title: "Sign in",
    screen: { id: "signIn", place: "yulersvp.com/login" },
    transition: { kind: "page" },
    highlight: { targets: ["identifier", "#tour-password", "sign-in-submit"], sequence: true, sequenceMs: 1300 },
    prompt: "Your email and password are filled in. Click Sign in.",
    narration: "Type your email and password, then click sign in.",
    advanceOn: { on: "submit", target: "sign-in" },
    arrivedVia: "You clicked Sign in",
  },
  {
    id: "dashboard",
    title: "Your dashboard",
    screen: { id: "dashboard", place: "yulersvp.com/dashboard", props: { variant: "new" } },
    transition: { kind: "page" },
    highlight: { targets: ["new-card"], pointer: true },
    prompt: "Click New card.",
    narration: "Here is your dashboard. Click new card to make your invitation.",
    advanceOn: { on: "click", target: "new-card" },
    arrivedVia: "You signed in",
  },
  {
    id: "design",
    title: "Pick a design",
    screen: { id: "newCard", place: "yulersvp.com/cards/new" },
    transition: { kind: "page" },
    highlight: {
      targets: ["label:has(> input[name=design][value=snowman])", "label:has(> input[name=design][value=christmas_tree])"],
    },
    prompt: "Click a design you like.",
    narration: "Pick a design. Click the one you like.",
    advanceOn: { on: "event", target: "design-picked" },
    arrivedVia: "You clicked New card",
  },
  {
    id: "details",
    title: "When, where and how",
    screen: { id: "newCard", place: "yulersvp.com/cards/new" },
    transition: { kind: "stay" },
    highlight: {
      targets: [
        "textarea[name=greeting]",
        "input[name=party_date]",
        "[data-testid=party-format]",
        "textarea[name=party_address]",
        "[data-testid=reply-by]",
      ],
      sequence: true,
      sequenceMs: 1700,
    },
    prompt: "Change anything you like, then click Next.",
    narration:
      "Add a greeting, the date and the address. Pick how people come: in person, with a video call for family far away. Then a reply-by date. It starts as the party day, and it closes replies and the gift exchange.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: (d) => "You picked the " + designLabel(d.design),
  },
  {
    id: "gift",
    title: "Secret Santa",
    when: (d) => d.secretSanta,
    screen: { id: "newCard", place: "yulersvp.com/cards/new" },
    transition: { kind: "stay" },
    highlight: {
      targets: ["label:has(input[name=gift_secret_santa])", "input[name=gift_budget]", "#gift-settings"],
      sequence: true,
      sequenceMs: 1600,
    },
    prompt: "Secret Santa is on with a $30 limit. Click Next.",
    narration:
      "Turn on Secret Santa and set a spending limit. You're in it too. As soon as three people join, everyone sees their person. There's no drawing day to wait for.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "You added the details",
  },
  {
    id: "guests",
    title: "Choose guests",
    screen: { id: "newCard", place: "yulersvp.com/cards/new" },
    transition: { kind: "stay" },
    highlight: { targets: ["[data-testid=quick-add] button"], pointer: true },
    prompt: "Click Family to add everyone in it.",
    narration: "Choose who gets this card. Check the names you want, then click create card.",
    beats: [
      {
        after: { on: "click", target: "quick-add" },
        highlight: { targets: ["div:has(> ul input[name=contact_ids])", "form button[type=submit]"] },
        prompt: "Check anyone else you want, then click Create card.",
      },
    ],
    advanceOn: { on: "submit", target: "create-card" },
    arrivedVia: "You filled in the details",
  },

  /* ---------------- Invite (fork 1: email or group chat) ---------------- */
  {
    id: "choose",
    chapter: "Invite",
    title: "Two ways to invite",
    screen: { id: "cardPage", place: CARD, props: { variant: "created" } },
    transition: { kind: "page" },
    highlight: { targets: ["next-step-send", "copy-link"], sequence: true, sequenceMs: 1800 },
    prompt: "Fork 1 of 2: how do you want to invite people?",
    narration: "Your card is ready. Two ways to invite. Pick one; they meet again at the invitation.",
    advanceOn: {
      on: "choice",
      options: [
        { label: "Share a link in a group chat", detail: "One link for everyone. You paste it in your family group text.", icon: "link", set: { path: "link", linkCopied: true } },
        { label: "Send by email", detail: "Each guest gets their own private link by email.", icon: "mail", set: { path: "email" } },
      ],
    },
    arrivedVia: (d) => {
      const n = chosenGuests(d).length;
      return "You created the card with " + n + " " + (n === 1 ? "guest" : "guests");
    },
  },
  {
    id: "send",
    title: "Send the invitations",
    when: (d) => d.path === "email",
    screen: { id: "cardPage", place: CARD, props: { variant: "created", confirmOpen: true } },
    transition: { kind: "stay" },
    highlight: { targets: ["confirm-send"], pointer: true },
    prompt: "Check who gets it, then confirm.",
    narration: "Here's who gets it. Confirm, and each guest gets their own private link.",
    pathLabel: INVITE_PATH,
    beats: [{ after: { on: "click", target: "confirm-send" }, prompt: "Sent. Each guest gets their own private link." }],
    advanceOn: { on: "event", target: "sent" },
    arrivedVia: "You chose Send by email",
  },
  {
    id: "guest-email",
    title: "Uncle Joe's inbox",
    when: (d) => d.path === "email",
    screen: { id: "mail", side: "guest", place: "mail" },
    transition: { kind: "person", caption: (d) => "Meanwhile, " + guest(d) + " checks " + their(d) + " email…" },
    highlight: { targets: ["mail-new"], pointer: true },
    prompt: "Open the new email.",
    narration: (d) => "Meanwhile, " + guest(d) + " gets your invitation and opens the email.",
    beats: [
      {
        after: { on: "click", target: "mail-new" },
        highlight: { targets: ["email-frame >> [data-tour=open-invitation]"], pointer: true },
        prompt: "Click Open your invitation.",
      },
    ],
    advanceOn: { on: "click", target: "open-invitation" },
    pathLabel: INVITE_PATH,
    arrivedVia: (d) => "Now you're seeing " + guest(d) + "'s screen",
  },
  {
    id: "copy-link",
    title: "Copy the invite link",
    when: (d) => d.path !== "email" && !d.linkCopied,
    screen: { id: "cardPage", place: CARD, props: { variant: "created" } },
    transition: { kind: "stay" },
    highlight: { targets: ["copy-link"], pointer: true },
    prompt: "Click Copy invite link.",
    narration: "One link works for the whole family. Copy it, and your phone opens.",
    advanceOn: { on: "click", target: "copy-link" },
    arrivedVia: "You chose Share a link in a group chat",
  },
  {
    id: "host-chat",
    title: "Paste it in the group chat",
    when: (d) => d.path !== "email",
    screen: { id: "messages", place: "Messages", props: { as: "host" } },
    transition: { kind: "window", title: (d) => "Messages · " + d.chatName },
    highlight: { targets: ["chat-input"], pointer: true },
    prompt: "Tap the message box.",
    narration: (d) => "The link is copied, and Messages opens on the " + d.chatName.toLowerCase() + " group text. Paste it and send.",
    pathLabel: INVITE_PATH,
    beats: [
      { after: { on: "click", target: "chat-input" }, highlight: { targets: ["paste"], pointer: true }, prompt: "Tap Paste." },
      { after: { on: "click", target: "paste" }, highlight: { targets: ["chat-send"], pointer: true }, prompt: "Send it." },
      { after: { on: "click", target: "chat-send" }, prompt: "Sent to the whole family." },
    ],
    advanceOn: { on: "event", target: "chat-sent" },
    arrivedVia: (d) => (d.linkCopied ? "You chose Share a link: it's copied" : "You copied the invite link"),
  },
  {
    id: "friend-chat",
    title: "Uncle Joe taps the link",
    when: (d) => d.path !== "email",
    screen: { id: "messages", side: "guest", place: "Messages", props: { as: "friend" } },
    transition: { kind: "person", caption: (d) => "Meanwhile, " + guest(d) + " sees it in the " + d.chatName.toLowerCase() + " group text…" },
    highlight: { targets: ["open-link"], pointer: true },
    prompt: "Tap the invitation.",
    narration: (d) => "Meanwhile, " + guest(d) + " sees it in the group text, and taps it.",
    pathLabel: INVITE_PATH,
    advanceOn: { on: "click", target: "open-link" },
    arrivedVia: (d) => "Now you're seeing " + guest(d) + "'s phone",
  },
  {
    id: "share-confirm",
    title: "One quick check",
    when: (d) => d.path !== "email",
    screen: { id: "shareConfirm", side: "guest", place: "yulersvp.com/i/Hx7Kq2Pm" },
    transition: { kind: "window", title: (d) => d.hostName + " invited you" },
    highlight: { targets: ["share-value", "share-continue"], sequence: true, sequenceMs: 1400 },
    prompt: "The email is filled in. Click Continue.",
    narration: "He confirms his email or phone, so only people on your list get in.",
    pathLabel: INVITE_PATH,
    advanceOn: { on: "submit", target: "share-confirm" },
    arrivedVia: (d) => guest(d) + " tapped the link",
  },
  guestView("email"),
  guestView("link"),
  {
    id: "joe-reply",
    title: "How is Uncle Joe coming?",
    screen: INVITE,
    transition: { kind: "stay" },
    highlight: { targets: ["rsvp-choices"] },
    prompt: "Fork 2 of 2: how is Uncle Joe coming? Your pick sends his reply.",
    narration: (d) =>
      guest(d) + " can come in person, join on the video call, or say " + he(d) + " can't make it. Pick how " + he(d) + " comes.",
    advanceOn: {
      on: "choice",
      options: [
        { label: "Uncle Joe joins online", detail: "He's far away. Later you'll see the video party from his side.", icon: "video", set: { reply: "virtual", joeOnline: true } },
        { label: "Uncle Joe comes in person", detail: "He's at the party. Later you'll see it from the living room.", icon: "users", set: { reply: "in_person", joeOnline: false } },
      ],
    },
    arrivedVia: (d) => guest(d) + " opened " + their(d) + " invitation",
  },
  {
    id: "texts",
    title: "Texts, if he wants them",
    screen: { ...INVITE, props: { optIn: true } },
    transition: { kind: "stay" },
    highlight: { targets: ["sms-optin"] },
    prompt: "Tick the box, then Join texts.",
    narration: "Reply sent. Below it, an optional box: tick it, and next time the host can text him the invitation and a party-day reminder.",
    pathLabel: JOE_PATH,
    beats: [
      { after: { on: "click", target: "sms-box" }, highlight: { targets: ["sms-join"], pointer: true }, prompt: "Tap Join texts." },
      { after: { on: "click", target: "sms-join" }, highlight: { targets: ["sms-optin"] }, prompt: "Texts are on. Reply STOP any time." },
    ],
    advanceOn: { on: "event", target: "sms-opted-in" },
    arrivedVia: (d) => (d.joeOnline ? guest(d) + " replied: joining online" : guest(d) + " replied: coming in person"),
  },

  /* ---------------- Secret Santa ---------------- */
  {
    id: "gift-join",
    chapter: "Secret Santa",
    title: "Join the gift exchange",
    when: (d) => d.secretSanta,
    screen: { id: "joeGift", side: "guest", place: "yulersvp.com/invite/…", props: { mode: "join" } },
    transition: { kind: "stay" },
    highlight: { targets: ["gift-join"], pointer: true },
    prompt: "Tap Join the gift exchange.",
    narration: (d) =>
      "Online or in person, the next part is the same. " + guest(d) + " joins the Secret Santa with one tap. He makes three, so his person is ready.",
    advanceOn: { on: "event", target: "gift-joined" },
    pathLabel: (d) => JOE_PATH(d) + " (rejoins here)",
    arrivedVia: (d) => guest(d) + " joined texts",
  },
  {
    id: "address",
    title: "Confirm the address",
    when: (d) => d.secretSanta,
    screen: { id: "joeGift", side: "guest", place: "yulersvp.com/invite/…", props: { mode: "join" } },
    transition: { kind: "stay" },
    highlight: { targets: ["[data-testid=address-card]", "[data-testid=address-yes]"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap Yes, this is right.",
    narration:
      "His address is filled in from last year's party. One tap on yes, this is right, and it's confirmed. If he's moved, change my address is one tap too. Only his Secret Santa ever sees it.",
    advanceOn: { on: "event", target: "address-confirmed" },
    arrivedVia: (d) => guest(d) + " joined the gift exchange",
  },
  {
    id: "wish",
    title: "Three wishes",
    when: (d) => d.secretSanta,
    screen: { id: "joeGift", side: "guest", place: "yulersvp.com/invite/…", props: { mode: "wish" } },
    transition: { kind: "stay" },
    highlight: { targets: ["catalog-filters", "catalog-more", "catalog-list", "wish-summary"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap Add on three ideas (filters are optional).",
    narration:
      "Then a wish list, from over a hundred ideas. Filter by price, kind, who it's for or age, six at a time. Three saves gives his Secret Santa a nice choice.",
    advanceOn: { on: "event", target: "wishes-done" },
    arrivedVia: (d) => guest(d) + " confirmed " + their(d) + " address",
  },

  /* ---------------- Shopping ---------------- */
  {
    id: "reveal",
    chapter: "Shopping",
    title: "Who am I shopping for?",
    when: (d) => d.secretSanta,
    screen: { id: "shop", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "person", caption: (d) => "Two days later, " + guest(d) + " opens " + their(d) + " invitation again…" },
    highlight: { targets: ["unwrap"], pointer: true },
    prompt: "Tap the gift to unwrap it.",
    narration: (d) => "Two days later, " + guest(d) + " is ready to shop. He unwraps who he's shopping for.",
    advanceOn: { on: "event", target: "revealed" },
    arrivedVia: (d) => guest(d) + " saved three wishes",
  },
  {
    id: "shop-list",
    title: "Their list, and more ideas",
    when: (d) => d.secretSanta,
    screen: { id: "shop", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "stay" },
    highlight: { targets: ["[data-testid=shop-list]", "gift-catalog"], sequence: true, sequenceMs: 2200 },
    prompt: "Tap the book light, or any idea below, to open the store.",
    narration: (d) =>
      recipient(d) + "'s wishes come first, in budget. Below, more ideas with the same filters. He picks one, and the store opens.",
    advanceOn: { on: "event", target: "open-store" },
    arrivedVia: (d) => guest(d) + " unwrapped " + recipient(d),
  },
  {
    id: "store",
    title: "Checkout (an example store)",
    when: (d) => d.secretSanta,
    screen: { id: "store", side: "guest", place: "example-store.test/checkout" },
    transition: { kind: "window", title: "Example store · checkout" },
    highlight: { targets: ["store-label", "[data-testid=copy-full_name]", "store-fields"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap each Copy (or Copy all) to fill the address, then Place order.",
    narration: (d) =>
      "This is a made-up store, just to show how it works. Copy each line of " + recipient(d) + "'s address into the checkout, so it arrives at the right door. Then place the order.",
    beats: [
      { after: { on: "event", target: "filled" }, highlight: { targets: ["place-order"], pointer: true }, prompt: "Tap Place order." },
      { after: { on: "click", target: "place-order" }, prompt: "Ordered." },
    ],
    advanceOn: { on: "event", target: "ordered" },
    arrivedVia: (d) => (d.pickedIdea && d.pickedIdea !== "book-light" ? guest(d) + " picked an idea from More ideas" : guest(d) + " picked the book light from " + recipient(d) + "'s list"),
  },
  {
    id: "bought",
    title: "Shopping done",
    when: (d) => d.secretSanta,
    screen: { id: "shop", side: "guest", place: "yulersvp.com/invite/…", props: { back: true } },
    transition: { kind: "window", title: "YuleRSVP · Your invitation" },
    highlight: { targets: ["[data-testid=bought-gift]"], pointer: true },
    prompt: "Tap I bought the gift.",
    narration:
      "Back on his invitation, he taps I bought the gift. Shopping done. His match is now locked, and he can undo it if plans change.",
    advanceOn: { on: "event", target: "bought" },
    arrivedVia: (d) => guest(d) + " placed the order and came back",
  },

  /* ---------------- Check in ---------------- */
  {
    id: "check-dash",
    chapter: "Check in",
    title: "A week later",
    when: (d) => d.secretSanta,
    screen: { id: "dashboard", place: "yulersvp.com/dashboard", props: { variant: "week" } },
    transition: { kind: "person", caption: (d) => "A week before the party, " + d.hostName + " signs in…" },
    highlight: { targets: ["card-gift-badge", "card-link"], sequence: true, sequenceMs: 1800, pointer: true },
    prompt: "Click the Christmas party card.",
    narration: (d) => d.hostName + " signs in to the dashboard. The card says four people still need a gift. Open it.",
    advanceOn: { on: "click", target: "card-link" },
    arrivedVia: (d) => d.hostName + " signed in",
  },
  {
    id: "check-in",
    title: "Remind the ones still shopping",
    when: (d) => d.secretSanta,
    screen: { id: "hostCheck", place: CARD },
    transition: { kind: "page" },
    highlight: { targets: ["page-title", "gift-status-line", "remind-shop"], sequence: true, sequenceMs: 1600, pointer: true },
    prompt: "Click Remind the 4 still shopping.",
    narration:
      "On the card page, one button reminds just the four still shopping: one email each, never more. Then copy a message for the family group text, free.",
    beats: [
      { after: { on: "click", target: "remind-shop" }, highlight: { targets: ["copy-group"], pointer: true }, prompt: "Click Copy a message for your group text." },
    ],
    advanceOn: { on: "event", target: "group-copied" },
    arrivedVia: "You opened the card from the dashboard",
  },
  {
    id: "group-text",
    title: "Paste it in the group text",
    when: (d) => d.secretSanta,
    screen: { id: "messages", place: "Messages", props: { as: "host", kind: "shop" } },
    transition: { kind: "window", title: (d) => "Messages · " + d.chatName },
    highlight: { targets: ["chat-input"], pointer: true },
    prompt: "Tap the message box, then Paste and send.",
    narration: "Messages opens on the same group text as the invite. Paste and send. It comes from your phone, so it's free.",
    beats: [
      { after: { on: "click", target: "chat-input" }, highlight: { targets: ["paste"], pointer: true }, prompt: "Tap Paste." },
      { after: { on: "click", target: "paste" }, highlight: { targets: ["chat-send"], pointer: true }, prompt: "Send it." },
    ],
    advanceOn: { on: "event", target: "chat-sent" },
    arrivedVia: "You copied the reminder message",
  },
  {
    id: "recipe-site",
    title: "Find the recipe online",
    screen: { id: "recipeSite", place: "hearthandcrumb.example (an example recipe site)" },
    transition: { kind: "window", title: "Browser · an example recipe site" },
    highlight: { targets: ["address-bar"], pointer: true },
    prompt: "Click the address bar, then Copy.",
    narration: (d) => d.hostName + " wants Grandma's gingerbread on the card. It's on a favorite recipe site. Copy the web address from the address bar.",
    beats: [{ after: { on: "click", target: "address-bar" }, highlight: { targets: ["copy-url"], pointer: true }, prompt: "Click Copy." }],
    advanceOn: { on: "click", target: "copy-url" },
    arrivedVia: (d) => (d.secretSanta ? "You sent the group text" : "You opened your browser"),
  },
  {
    id: "recipe",
    title: "Paste it on the card",
    screen: { id: "recipeAdd", place: CARD },
    transition: { kind: "window", title: (d) => "YuleRSVP · " + d.title },
    highlight: { targets: ["recipe-how", "link-input"], sequence: true, sequenceMs: 1800, pointer: true },
    prompt: "Click the link box, then Paste.",
    narration:
      "Back on the card, three ways to add a recipe. Turn a link into steps is picked. Paste the address, and load it.",
    beats: [
      { after: { on: "click", target: "link-input" }, highlight: { targets: ["link-paste"], pointer: true }, prompt: "Tap Paste." },
      { after: { on: "click", target: "link-paste" }, highlight: { targets: ["recipe-link-load"], pointer: true }, prompt: "Click Load recipe." },
      { after: { on: "event", target: "recipe-loaded" }, highlight: { targets: ["recipe-why", "recipe-preview", "recipe-share"], sequence: true, sequenceMs: 1700 }, prompt: "Check it, then Share the recipe." },
    ],
    advanceOn: { on: "event", target: "recipe-shared" },
    arrivedVia: "You copied the recipe's web address",
  },

  {
    id: "moment-times",
    title: "Say when each part happens",
    screen: { id: "momentTimes", place: CARD },
    transition: { kind: "page" },
    highlight: { targets: ["moments-link"], pointer: true },
    prompt: "Click Parts of the party.",
    narration: (d) =>
      d.hostName + " wants the family far away to know when to join. Back on the card, she jumps to the parts of the party, and gives the gift exchange a time. About is the friendly default; At means exactly. Then she picks when the video room opens: thirty minutes before the gift exchange.",
    beats: [
      { after: { on: "click", target: "moments-link" }, highlight: { targets: ["time-gifts"], pointer: true }, prompt: "Click Add a time for the gift exchange." },
      { after: { on: "click", target: "time-gifts" }, highlight: { targets: ["mode-gifts", "room-opens-row"], sequence: true, sequenceMs: 1900 }, prompt: "About is picked. Now choose Gift exchange in the room-opens box." },
      { after: { on: "event", target: "opens-picked" }, highlight: { targets: ["save-moments"], pointer: true }, prompt: "The room opens at 7:00 PM. Click Save moments." },
    ],
    advanceOn: { on: "event", target: "saved" },
    arrivedVia: "You added the recipe to the card",
  },
  {
    id: "moment-picks",
    title: "Guests see the times",
    when: (d) => d.joeOnline,
    screen: { id: "momentPicks", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "person", caption: (d) => "Meanwhile, " + guest(d) + " opens his invitation…" },
    highlight: { targets: ["pick-gifts"], pointer: true },
    prompt: "Tap Gift exchange.",
    narration: (d) =>
      guest(d) + " sees the parts of the party in time order, each with its time, in his own time zone. He can only stay for the gift exchange, so he picks it. The invitation tells him just when to come: around five minutes before.",
    beats: [{ after: { on: "click", target: "pick-gifts" }, highlight: { targets: ["pick-status"] }, prompt: "He knows when to join." }],
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: (d) => d.hostName + " saved the times",
  },

  /* ---------------- Party day ---------------- */
  {
    id: "party-dash",
    chapter: "Party day",
    title: "It's party day",
    screen: { id: "dashboard", place: "yulersvp.com/dashboard", props: { variant: "party" } },
    transition: { kind: "person", caption: (d) => "Party day. " + d.hostName + " signs in…" },
    highlight: { targets: ["card-today-badge", "card-link"], sequence: true, sequenceMs: 1800, pointer: true },
    prompt: "Click the Christmas party card.",
    narration: (d) => d.hostName + "'s dashboard says the party is today. Open the card.",
    advanceOn: { on: "click", target: "card-link" },
    arrivedVia: (d) => d.hostName + " signed in",
    music: "lift",
  },
  {
    id: "party-host",
    title: "The card turns festive",
    screen: { id: "partyDay", place: CARD, props: { host: true } },
    transition: { kind: "page" },
    highlight: { targets: ["page-title", "host-party-now", "party-day-text"], sequence: true, sequenceMs: 1900 },
    narration:
      "The same card page turns festive: a countdown, who's in, the phone number and party code, and one click texts the party-day reminder to everyone who opted in.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "You opened the card from the dashboard",
  },
  {
    id: "join-way",
    title: "How does Uncle Joe join?",
    when: (d) => d.joeOnline,
    screen: { id: "joinWays", side: "guest", place: "Uncle Joe's phone" },
    transition: { kind: "person", caption: (d) => "Meanwhile, " + guest(d) + "'s phone buzzes…" },
    highlight: { targets: ["notif-email", "notif-text", "notif-phone"], sequence: true, sequenceMs: 1600 },
    prompt: "Fork: pick how Uncle Joe gets into the party.",
    narration: (d) =>
      guest(d) + " has three ways in: the link in this morning's email, the link in the reminder text, or his landline, with a number and a party code. Pick one.",
    advanceOn: {
      on: "choice",
      options: [
        { label: "The email link", detail: "He opens the party-day email and taps Join the room.", icon: "mail", set: { joinWay: "email" } },
        { label: "The text link", detail: "He taps the link in the reminder text.", icon: "phone", set: { joinWay: "text" } },
        { label: "His landline", detail: "No internet needed. He dials the number and the party code.", icon: "phone", set: { joinWay: "phone" } },
      ],
    },
    arrivedVia: "It's party day",
  },
  {
    id: "join-email",
    title: "The party-day email",
    when: (d) => d.joeOnline && d.joinWay === "email",
    screen: { id: "partyMail", side: "guest", place: "mail" },
    transition: { kind: "window", title: "Mail" },
    highlight: { targets: ["party-mail-open"], pointer: true },
    prompt: "Open the email.",
    narration: (d) => "He opens the email. It says the room opens at " + (d.opensAt ? spokenClock(d.opensAt) : "six") + ", and has the phone line too. Tap Join the room.",
    beats: [{ after: { on: "click", target: "party-mail-open" }, highlight: { targets: ["email-join"], pointer: true }, prompt: "Tap Join the room." }],
    advanceOn: { on: "click", target: "email-join" },
    pathLabel: JOIN_PATH,
    arrivedVia: "You chose the email link",
  },
  {
    id: "join-text",
    title: "The reminder text",
    when: (d) => d.joeOnline && d.joinWay === "text",
    screen: { id: "partyText", side: "guest", place: "Messages" },
    transition: { kind: "window", title: "Messages · YuleRSVP" },
    highlight: { targets: ["party-text-msg", "text-link"], sequence: true, sequenceMs: 1500, pointer: true },
    prompt: "Tap the link.",
    narration: (d) => "He joined texts when he replied, so " + d.hostName + "'s one click sent this reminder. He taps the link.",
    advanceOn: { on: "click", target: "text-link" },
    pathLabel: JOIN_PATH,
    arrivedVia: "You chose the text link",
  },
  {
    id: "party-joe",
    title: "Uncle Joe's party day",
    when: (d) => d.joeOnline && d.joinWay !== "phone",
    screen: { id: "partyDay", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "window", title: (d) => "YuleRSVP · " + d.title },
    highlight: { targets: ["next-moment", "whos-in", "join-party"], sequence: true, sequenceMs: 1600 },
    prompt: "Tap Join the party.",
    narration: (d) => "The link opens " + guest(d) + "'s own invitation: it's party day, with the countdown, who's in, and a glowing join button.",
    advanceOn: { on: "click", target: "join-party" },
    pathLabel: JOIN_PATH,
    arrivedVia: (d) => (d.joinWay === "text" ? guest(d) + " tapped the link in the text" : guest(d) + " tapped Join the room in the email"),
  },
  {
    id: "phone-invite",
    title: "The number on the invitation",
    when: (d) => d.joeOnline && d.joinWay === "phone",
    screen: { id: "partyDay", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "window", title: (d) => "YuleRSVP · " + d.title },
    highlight: { targets: ["dialin-line"], pointer: true },
    narration: "His invitation has the phone line: one number, and a seven digit code for this party. No camera, no app, no internet.",
    advanceOn: { on: "continue", label: "Pick up the phone" },
    pathLabel: JOIN_PATH,
    arrivedVia: "You chose his landline",
  },
  {
    id: "phone-dial",
    title: "Dial in",
    when: (d) => d.joeOnline && d.joinWay === "phone",
    screen: { id: "phoneDial", side: "guest", place: "Landline", props: { who: "Uncle Joe" } },
    transition: { kind: "window", title: "Uncle Joe's landline" },
    highlight: { targets: ["phone-call"], pointer: true },
    prompt: "Tap Call.",
    narration: "He dials the number. A friendly voice asks for the party code, and if he is still hunting for it, it kindly asks again. He types it, then presses pound.",
    beats: [
      { after: { on: "event", target: "ivr-welcome" }, highlight: { targets: ["phone-display", "phone-code"], sequence: true, sequenceMs: 1400, pointer: true }, prompt: "Tap Type the code, then #." },
      { after: { on: "click", target: "phone-code" }, highlight: { targets: ["keypad"] }, prompt: "Typing the code…" },
    ],
    advanceOn: { on: "event", target: "phone-connected" },
    waitForVoice: true,
    pathLabel: JOIN_PATH,
    arrivedVia: "He read the number off his invitation",
  },
  {
    id: "room-phone",
    title: "Uncle Joe is on the phone",
    when: (d) => d.joeOnline && d.joinWay === "phone",
    screen: { id: "room", place: CARD + "/live", props: { mode: "arrive" } },
    transition: { kind: "person", caption: (d) => "Meanwhile, in the video room, " + d.hostName + " sees who's arriving…" },
    highlight: { targets: ["room-grid"] },
    narration: "On the video call, Uncle Joe shows up as a phone tile, next to Grandma Rose on her landline. Everyone hears them.",
    advanceOn: { on: "event", target: "arrived" },
    pathLabel: JOIN_PATH,
    arrivedVia: "Uncle Joe entered the party code",
  },
  {
    id: "lobby",
    title: "The video party",
    when: (d) => d.joeOnline && d.joinWay !== "phone",
    screen: { id: "lobby", side: "guest", place: "yulersvp.com/invite/…/live" },
    transition: { kind: "page" },
    highlight: { targets: ["lobby-whos-in", "lobby-join"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap Join now.",
    narration: "A warm lobby first: his camera, and who's already there. Then join.",
    advanceOn: { on: "click", target: "lobby-join" },
    arrivedVia: (d) => guest(d) + " tapped Join the party",
  },
  {
    id: "room-arrive",
    title: "Everyone arrives",
    when: (d) => d.joeOnline && d.joinWay !== "phone",
    screen: { id: "room", side: "guest", place: "yulersvp.com/invite/…/live", props: { mode: "arrive" } },
    transition: { kind: "page" },
    highlight: { targets: ["room-grid"] },
    narration: "He's in. Grandma Rose calls in from her landline and shows up too, with a gentle note when anyone arrives.",
    advanceOn: { on: "event", target: "arrived" },
    arrivedVia: (d) => guest(d) + " joined the video party",
  },
  {
    id: "room-arrive-here",
    title: "The party cam",
    when: (d) => !d.joeOnline,
    screen: { id: "room", place: CARD + "/live", props: { mode: "arrive" } },
    transition: { kind: "person", caption: (d) => "At the party, " + d.hostName + "'s laptop is the party cam. " + guest(d) + " is right there in the living room." },
    highlight: { targets: ["room-grid"] },
    narration: "The family far away joins the video call. Grandma Rose calls in from her landline, with a gentle note when anyone arrives.",
    advanceOn: { on: "event", target: "arrived" },
    arrivedVia: "The party started",
  },
  {
    id: "room-schedule",
    title: "What's happening now",
    screen: { id: "room", side: (d) => (joeScreen(d) ? "guest" : "host"), place: "yulersvp.com/…/live", props: { mode: "schedule" } },
    transition: { kind: "stay" },
    highlight: { targets: ["schedule-open"], pointer: true },
    prompt: "Tap Schedule.",
    narration: (d) =>
      "Inside the room there's a Schedule, in the same side panel, so no one's face is covered. It shows what's happening now and what's up next, with the times. " +
      (joeScreen(d) ? guest(d) + "'s moment is marked, with when he said he'd join." : d.hostName + " can tap Starting now on the next one."),
    beats: [{ after: { on: "click", target: "schedule-open" }, highlight: { targets: ["schedule-sheet"] }, prompt: "Now and Up next, in order." }],
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "Everyone's here",
  },
  {
    id: "moment",
    title: "The gift exchange",
    screen: { id: "room", side: (d) => (joeScreen(d) ? "guest" : "host"), place: "yulersvp.com/…/live", props: { mode: "moment" } },
    transition: { kind: "stay" },
    narration: (d) => "When " + d.hostName + " starts the gift exchange, everyone on video gets a small celebration. The phone guests hear the cheering.",
    advanceOn: { on: "event", target: "celebrated" },
    arrivedVia: "Everyone's here",
    music: "lift",
  },
  {
    id: "cook-joe",
    title: "Time to bake",
    when: (d) => joeScreen(d),
    screen: { id: "room", side: "guest", place: "yulersvp.com/…/live", props: { mode: "cook" } },
    transition: { kind: "stay" },
    highlight: { targets: ["cook-step", "cook-react"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap Ready.",
    narration: (d) =>
      "Later, " + d.hostName + " starts the baking moment, and the gingerbread recipe opens by itself, beside everyone's faces. One big step, amounts marked. " + guest(d) + " taps ready.",
    advanceOn: { on: "click", target: "cook-ready" },
    arrivedVia: (d) => d.hostName + " started the baking moment",
  },
  {
    id: "cook-host",
    title: "Everyone ready?",
    screen: { id: "room", place: CARD + "/live", props: { mode: "cookHost" } },
    transition: { kind: "person", caption: (d) => (joeScreen(d) ? "Meanwhile, in " + d.hostName + "'s kitchen…" : "Later, " + d.hostName + " starts the baking moment…") },
    highlight: { targets: ["cook-counts", "cook-next"], sequence: true, sequenceMs: 1800 },
    prompt: "Click Next to move everyone on.",
    narration: (d) =>
      (joeScreen(d) ? "" : "The recipe opens by itself for everyone, beside the faces. ") +
      d.hostName + " sees who's ready on screen. Grandma Rose is on her landline, so she can't tap anything. She just says it out loud, and everyone hears her. Then " + d.hostName + " moves everyone on.",
    advanceOn: { on: "click", target: "cook-next" },
    arrivedVia: (d) => (joeScreen(d) ? guest(d) + " tapped Ready" : "The recipe opened by itself"),
  },
  {
    id: "santa",
    title: "Where's Santa?",
    screen: { id: "room", place: CARD + "/live", props: { mode: "santa" } },
    transition: { kind: "stay" },
    highlight: { targets: ["tab-santa"], pointer: true },
    prompt: "Tap Where's Santa? at the top of the panel.",
    narration: "While the cookies bake, the kids ask where Santa is. Same panel, one tap: the globe, with Santa on the far side of the world, where it's the middle of the night.",
    beats: [{ after: { on: "event", target: "santa-open" }, highlight: { targets: ["santa-panel"] }, prompt: "Everyone sees the same globe." }],
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "Everyone's following the recipe",
  },
  {
    id: "finish",
    title: "All done",
    screen: { id: "finish" },
    transition: { kind: "page" },
    highlight: { targets: ["dashboard-link"], pointer: true },
    narration:
      "That's the whole party. No group texts chasing replies, no spreadsheet of addresses, no hunting for a video link. About an hour saved, and nobody was left out.",
    advanceOn: { on: "click", target: "dashboard-link" },
    arrivedVia: "Party over",
  },
];

const byId = (id: string): TourStep => {
  const s = STEPS.find((x) => x.id === id);
  if (!s) throw new Error("tour step " + id);
  return s;
};

/* ---------------- Refreshers' own steps ---------------- */

/** The recipe steps on their own (the online cooking party): find it on a site, paste the link. */
const RECIPE_SITE: TourStep = { ...byId("recipe-site"), arrivedVia: "You opened your browser" };
const RECIPE_ADD: TourStep = { ...byId("recipe"), id: "recipe-add" };

/** v6.13 "Show my recipe page as-is": photos of Grandma's card, in order, then the shared viewer. */
const PAGE_STEPS: TourStep[] = [
  {
    id: "recipe-page",
    title: "Show the recipe card as-is",
    screen: { id: "recipeAdd", place: CARD, props: { how: "page" } },
    transition: { kind: "page" },
    highlight: { targets: ["page-crumb", "recipe-how", "pick-pages"], sequence: true, sequenceMs: 1500, pointer: true },
    prompt: "Click Choose a PDF, or photos of the pages.",
    narration: (d) =>
      "On the card page, " + d.hostName + " picks show my recipe page as-is, and adds two photos of Grandma's handwritten card. Page two came first, so move it down.",
    beats: [
      { after: { on: "click", target: "pick-pages" }, highlight: { targets: ["page-up"], pointer: true }, prompt: "Move page 2 up." },
      { after: { on: "click", target: "page-up" }, highlight: { targets: ["recipe-share"], pointer: true }, prompt: "Share the recipe." },
    ],
    advanceOn: { on: "event", target: "recipe-shared" },
    arrivedVia: "You opened your card from the dashboard",
  },
  {
    id: "doc-party",
    title: "Party day",
    screen: { id: "partyDay", place: CARD, props: { host: true } },
    transition: { kind: "person", caption: (d) => "Party day. " + d.hostName + " opens the card…" },
    highlight: { targets: ["page-title", "host-join"], sequence: true, sequenceMs: 1500, pointer: true },
    prompt: "Click Open the video room.",
    narration: "On party day, the same card page has the way into the video room.",
    advanceOn: { on: "click", target: "host-join" },
    arrivedVia: (d) => d.hostName + " opened the card",
  },
  {
    id: "doc-host",
    title: "Turn the pages, zoom in",
    screen: { id: "room", place: CARD + "/live", props: { mode: "doc" } },
    transition: { kind: "page" },
    highlight: { targets: ["doc-viewer", "doc-next"], sequence: true, sequenceMs: 1500, pointer: true },
    prompt: "Click the next-page arrow.",
    narration: "The baking moment opens Grandma's card beside the faces, just as she wrote it. Turn to page two, and zoom in on the method.",
    beats: [
      { after: { on: "click", target: "doc-next" }, highlight: { targets: ["doc-zoom-in"], pointer: true }, prompt: "Zoom in." },
      { after: { on: "click", target: "doc-zoom" }, highlight: { targets: ["doc-follow"] }, prompt: "Everyone sees what you see." },
    ],
    advanceOn: { on: "click", target: "doc-zoom" },
    arrivedVia: "You opened the video room",
  },
  {
    id: "doc-joe",
    title: "Everyone follows",
    screen: { id: "room", side: "guest", place: "yulersvp.com/…/live", props: { mode: "docJoe" } },
    transition: { kind: "person", caption: "Meanwhile, on Uncle Joe's laptop…" },
    highlight: { targets: ["doc-viewer", "doc-follow"], sequence: true, sequenceMs: 1600 },
    narration: (d) => "Uncle Joe's view follows along: the same page, the same zoom, the same spot. " + d.hostName + " turns the pages for everyone.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: (d) => d.hostName + " zoomed in",
  },
];

/** v6.13 Grandma Rose joins from her landline. */
const PHONE_STEPS: TourStep[] = [
  {
    ...byId("phone-invite"),
    id: "rose-invite",
    when: undefined,
    title: "Grandma's invitation",
    screen: { id: "partyDay", side: "guest", place: "yulersvp.com/invite/…", person: "Grandma Rose", props: { who: "Grandma Rose" } },
    transition: { kind: "page" },
    narration: "Grandma Rose's invitation has the phone line: one number, and a seven digit code for this party. Her landline is all she needs.",
    pathLabel: undefined,
    arrivedVia: "Grandma opened her invitation",
  },
  {
    ...byId("phone-dial"),
    id: "rose-dial",
    when: undefined,
    screen: { id: "phoneDial", side: "guest", place: "Landline", person: "Grandma Rose", props: { who: "Grandma Rose" } },
    transition: { kind: "window", title: "Grandma's landline" },
    narration: "She dials the number. A friendly voice asks for the party code, and if she is still hunting for it, it kindly asks again. She types it, then presses pound.",
    pathLabel: undefined,
    arrivedVia: "She read the number off her invitation",
  },
  {
    id: "rose-room",
    title: "Grandma is in",
    screen: { id: "room", place: CARD + "/live", props: { mode: "phoneArrive", caller: "Grandma Rose" } },
    transition: { kind: "person", caption: (d) => "Meanwhile, in the video room, " + d.hostName + " sees who's arriving…" },
    highlight: { targets: ["room-grid"] },
    narration: "On the video call, Grandma Rose appears as a phone tile. Everyone hears her, and she hears everyone.",
    advanceOn: { on: "event", target: "arrived" },
    arrivedVia: "Grandma entered the party code",
  },
];

/** v6.13 an Easter party: the Easter Bunny tracker, on by itself for Easter cards. */
const EASTER_STEPS: TourStep[] = [
  {
    id: "easter-party",
    title: "Easter morning",
    screen: { id: "partyDay", place: "yulersvp.com/cards/easter-brunch", props: { host: true } },
    transition: { kind: "page" },
    highlight: { targets: ["page-title", "host-join"], sequence: true, sequenceMs: 1500, pointer: true },
    prompt: "Click Open the video room.",
    narration: (d) => d.hostName + "'s Easter brunch card is ready for the day. Open the video room.",
    advanceOn: { on: "click", target: "host-join" },
    arrivedVia: (d) => d.hostName + " opened the Easter card",
  },
  {
    id: "easter-room",
    title: "Where's the Easter Bunny?",
    screen: { id: "room", place: "yulersvp.com/cards/easter-brunch/live", props: { mode: "bunny" } },
    transition: { kind: "page" },
    highlight: { targets: ["santa-open"], pointer: true },
    prompt: "Tap Where's the Easter Bunny?",
    narration: "Easter cards come with the Easter Bunny tracker. One tap, and the bunny hops across the far side of the world with a basket of eggs.",
    beats: [{ after: { on: "event", target: "santa-open" }, highlight: { targets: ["santa-panel"] }, prompt: "Everyone sees the same globe." }],
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "You opened the video room",
  },
];

const ONLINE_STEPS: TourStep[] = [
  {
    id: "online-format",
    title: "Online only",
    screen: { id: "newCard", place: "yulersvp.com/cards/new" },
    highlight: { targets: ["[data-testid=party-format]"], pointer: true },
    prompt: "Online only is picked. Click Next.",
    narration: "Make a card and pick online only. There's one start time, and the recipe is part of it.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "You clicked New card",
  },
  { ...byId("copy-link"), transition: { kind: "page" }, when: undefined, arrivedVia: "You created the card" },
  { ...byId("host-chat"), when: undefined },
  { ...RECIPE_SITE, arrivedVia: "You sent the link" },
  RECIPE_ADD,
  {
    ...byId("party-joe"),
    when: undefined,
    screen: { id: "partyDay", side: "guest", place: "yulersvp.com/invite/…", props: { online: true } },
    transition: { kind: "person", caption: (d) => "Cookie night. " + guest(d) + " opens his invitation…" },
    narration: (d) => "On the night, " + guest(d) + "'s invitation counts down to the start, shows who's in, and glows when it's time.",
    pathLabel: undefined,
    arrivedVia: "It's cookie night",
  },
  { ...byId("lobby"), when: undefined },
  { ...byId("cook-joe"), when: undefined, transition: { kind: "page" }, arrivedVia: (d) => guest(d) + " joined" },
  { ...byId("cook-host"), transition: { kind: "person", caption: "Meanwhile, in the host's kitchen…" }, narration: "The host sees who's ready and who needs a minute, then moves everyone on.", arrivedVia: "Uncle Joe tapped Ready" },
];

const HYBRID = "An in-person party, with a video call for family far away";
const allIn = (b: TourData): Partial<TourData> => ({ guestIds: b.contacts.map((c) => c.id), sent: true });
const joeReplied = (b: TourData): Partial<TourData> => ({ ...allIn(b), path: "link", reply: "virtual", joeOnline: true });


/** v6.15 Guest groups (refresher): make a group, add people, remove from a group, and delete safely. */
const GROUPS = (stage: string) => ({ id: "groups", place: "yulersvp.com/contacts", props: { stage } });
const GROUP_STEPS: TourStep[] = [
  {
    id: "groups-dash",
    chapter: "Guest groups",
    title: "Your guest list",
    screen: { id: "dashboard", place: "yulersvp.com/dashboard", props: { variant: "replies" } },
    highlight: { targets: ["nav-contacts"], pointer: true },
    prompt: "Click Contacts.",
    narration: (d) => d.hostName + " is on her dashboard. Everyone she has ever invited lives under Contacts, up here in the menu. Open it.",
    advanceOn: { on: "click", target: "nav-contacts" },
  },
  {
    id: "groups-list",
    title: "Make a group",
    screen: GROUPS("list"),
    transition: { kind: "page" },
    highlight: { targets: ["new-group-button"], pointer: true },
    prompt: "Click New group.",
    narration: "This is her guest list. A group is a shortcut, like Family or Work, so she can invite everyone in it at once. Click New group.",
    advanceOn: { on: "click", target: "new-group-button" },
    arrivedVia: "You clicked Contacts",
  },
  {
    id: "groups-name",
    title: "Name it",
    screen: GROUPS("name"),
    transition: { kind: "stay" },
    highlight: { targets: ["name-chip-family"], pointer: true },
    prompt: "Click Family.",
    narration: "A group needs a name. The suggestions save typing, so pick Family.",
    advanceOn: { on: "click", target: "name-chip-family" },
    arrivedVia: "You clicked New group",
  },
  {
    id: "groups-people",
    title: "Pick who's in it",
    screen: GROUPS("people"),
    transition: { kind: "stay" },
    highlight: { targets: ["pick-linda", "pick-rose", "pick-joe"], sequence: true, sequenceMs: 1300, pointer: true },
    prompt: "Tick Aunt Linda, Grandma Rose and Uncle Joe.",
    narration:
      "Now tick who belongs in Family: Aunt Linda, Grandma Rose and Uncle Joe. Cousin Ben isn't in the list yet. No problem: you can type a new person right here, and they're saved to your contacts as well.",
    beats: [{ after: { on: "event", target: "picked3" }, highlight: { targets: ["new-person-add"], pointer: true }, prompt: "Click Add them." }],
    advanceOn: { on: "click", target: "new-person-add" },
    arrivedVia: "You named the group Family",
  },
  {
    id: "groups-make",
    title: "Make the group",
    screen: GROUPS("make"),
    transition: { kind: "stay" },
    highlight: { targets: ["make-group"], pointer: true },
    prompt: "Click Make the group with 4 people.",
    narration: "Four people: three from the list, and Ben, who is brand new. The button says exactly how many. Make the group.",
    advanceOn: { on: "click", target: "make-group" },
    arrivedVia: "You added Cousin Ben",
  },
  {
    id: "groups-bulk",
    title: "Add more from the list",
    screen: GROUPS("bulk"),
    transition: { kind: "stay" },
    highlight: { targets: ["row-check-chris", "row-check-maya"], sequence: true, sequenceMs: 1300, pointer: true },
    prompt: "Tick Chris Rivera and Maya Chen.",
    narration:
      "Family is made, and the list now shows who is in it. Two more people already in her list belong too. To add people to a group, tick their rows. A bar appears with Add to group.",
    beats: [
      { after: { on: "event", target: "ticked2" }, highlight: { targets: ["bar-select"], pointer: true }, prompt: "Choose Family." },
      { after: { on: "event", target: "bar-chosen" }, highlight: { targets: ["bar-add"], pointer: true }, prompt: "Click Add 2 to Family." },
    ],
    advanceOn: { on: "click", target: "bar-add" },
    arrivedVia: "You made the group",
  },
  {
    id: "groups-open",
    title: "Open the group",
    screen: GROUPS("open"),
    transition: { kind: "stay" },
    highlight: { targets: ["chip-family"], pointer: true },
    prompt: "Click Family.",
    narration: "Family now has six people. Click Family to see just them.",
    advanceOn: { on: "click", target: "chip-family" },
    arrivedVia: "You added two more people",
  },
  {
    id: "groups-remove",
    title: "Remove from a group",
    screen: GROUPS("group"),
    transition: { kind: "stay" },
    highlight: { targets: ["row-remove-chris"], pointer: true },
    prompt: "Click Remove from Family next to Chris.",
    narration:
      "Inside a group, every row says Remove from Family. That only takes the person out of this group. Chris stays in her guest list, and a toast offers Undo. Take Chris out.",
    advanceOn: { on: "click", target: "row-remove-chris" },
    arrivedVia: "You opened Family",
  },
  {
    id: "groups-all",
    title: "Back to everyone",
    screen: GROUPS("all"),
    transition: { kind: "stay" },
    highlight: { targets: ["chip-all"], pointer: true },
    prompt: "Click All.",
    narration: "Chris is out of Family, and still in her list. Click All to go back to everyone.",
    advanceOn: { on: "click", target: "chip-all" },
    arrivedVia: "You removed Chris from Family",
  },
  {
    id: "groups-delete",
    title: "Delete, with a safety net",
    screen: GROUPS("delete"),
    transition: { kind: "stay" },
    highlight: { targets: ["row-delete-ben"], pointer: true },
    prompt: "Click Delete next to Cousin Ben.",
    narration:
      "Deleting is a different thing, so it only appears here, on the full list, in red. Say Jamie really does want Cousin Ben gone. Click Delete, and it asks first.",
    beats: [{ after: { on: "click", target: "row-delete-ben" }, highlight: { targets: ["delete-confirm", "delete-yes"], sequence: true, sequenceMs: 1800, pointer: true }, prompt: "Click Yes, delete Cousin Ben." }],
    advanceOn: { on: "click", target: "delete-yes" },
    arrivedVia: "You went back to All",
  },
  {
    id: "groups-undo",
    title: "Undo, for ten seconds",
    screen: GROUPS("delete"),
    transition: { kind: "stay" },
    highlight: { targets: ["toast-undo"] },
    prompt: "Undo is right there.",
    narration:
      "Cousin Ben is gone from her contacts and from Family. For ten seconds a toast offers Undo, in case it was a slip. And nobody on a party's guest list can be deleted until you take them off that list, so an invitation never changes by accident. That's guest groups.",
    advanceOn: { on: "continue", label: "Finish" },
    arrivedVia: "You deleted Cousin Ben",
  },
];


/** v6.16 "Shop for a grab bag gift" (refresher): Aunt Linda's invitation, the silly categories, a search, an example results page, and "I've got my grab bag gift". */
const GRAB_INVITE = { id: "grabBag", side: "guest" as const, place: "yulersvp.com/invite/…" };
const GRAB_STEPS: TourStep[] = [
  {
    id: "grab-browse",
    title: "Find a grab bag gift",
    screen: { ...GRAB_INVITE, props: { stage: "browse" } },
    transition: { kind: "page" },
    highlight: { targets: ["[data-testid=grab-categories]"], pointer: true },
    prompt: "Tap a silly category, like Gag gifts.",
    narration: (d) =>
      "The party has a grab bag too: everyone brings one wrapped gift, around thirty dollars. " + guest(d) + " scrolls to the grab bag on her invitation. Ship it to yourself, wrap it, and bring it to the party. Under it, six kinds of silly. She taps one.",
    beats: [],
    advanceOn: { on: "click", target: "grab-cat" },
    arrivedVia: (d) => guest(d) + " opened her invitation",
  },
  {
    id: "grab-amazon",
    title: "A search, already within budget",
    screen: { id: "amazonResults", side: "guest", place: "amazon.com (an example page)", props: { q: "funny gift card holder", kind: "holder" } },
    transition: { kind: "window", title: "Browser · an example results page" },
    highlight: { targets: ["price-filter"], pointer: true },
    prompt: "Look at the price filter, then Add to cart.",
    narration:
      "It opens a search on Amazon in a new window, already limited to the card's budget, so nothing silly costs too much. This is an example page; the real one will have real results. She adds one to her cart.",
    advanceOn: { on: "click", target: "add-to-cart" },
    arrivedVia: (d) => guest(d) + " tapped a silly category",
  },
  {
    id: "grab-search",
    title: "Search for anything silly",
    screen: { ...GRAB_INVITE, props: { stage: "search" } },
    transition: { kind: "window", title: (d) => "YuleRSVP · " + d.title },
    highlight: { targets: ["[data-testid=grab-search]"], pointer: true },
    prompt: "Tap Search Amazon.",
    narration: (d) => "Back on the invitation, " + guest(d) + " has her own idea. She types it in the search box: gift card plunger.",
    advanceOn: { on: "click", target: "grab-search-go" },
    arrivedVia: (d) => guest(d) + " added a gift to her cart",
  },
  {
    id: "grab-amazon2",
    title: "Her own search",
    screen: { id: "amazonResults", side: "guest", place: "amazon.com (an example page)", props: { q: "gift card plunger", kind: "plunger" } },
    transition: { kind: "window", title: "Browser · an example results page" },
    highlight: { targets: ["add-to-cart"], pointer: true },
    prompt: "Click Add to cart.",
    narration: "The same budget filter applies to her own search. She finds a plunger that holds a gift card, ships it to herself, and wraps it when it arrives.",
    advanceOn: { on: "click", target: "add-to-cart" },
    arrivedVia: (d) => guest(d) + " searched for a gift card plunger",
  },
  {
    id: "grab-ready",
    title: "I've got my grab bag gift",
    screen: { ...GRAB_INVITE, props: { stage: "ready" } },
    transition: { kind: "window", title: (d) => "YuleRSVP · " + d.title },
    highlight: { targets: ["grab-ready"], pointer: true },
    prompt: "Tap I've got my grab bag gift.",
    narration: (d) => "When it's wrapped and ready, " + guest(d) + " taps I've got my grab bag gift. The host can see she's ready, and the reminders stop.",
    beats: [{ after: { on: "click", target: "grab-ready" }, prompt: "Done. Your host can see you're ready." }],
    advanceOn: { on: "event", target: "grab-ready-done" },
    arrivedVia: (d) => guest(d) + " ordered the gift",
  },
];

/** v6.16 "Choose who joins what" (refresher): the organizer puts Extended family on Drop in, no pressure and keeps Family in the grab bag, the pasted link preview shows the hint, and a drop-in guest's invitation. */
const GIFT_GROUP_STEPS: TourStep[] = [
  {
    id: "gift-groups-pick",
    title: "Who joins what",
    screen: { id: "giftGroups", side: "host", place: "yulersvp.com/cards/…" },
    transition: { kind: "page" },
    highlight: { targets: ["gg-group"], pointer: true },
    prompt: "Pick the group Extended family.",
    narration: (d) =>
      d.hostName + " has two groups on the guest list. Family is in the grab bag and the Secret Santa. Extended family just wants to say hi. She picks Extended family, then Drop in, no pressure, and applies it to the whole group.",
    beats: [
      { after: { on: "click", target: "gg-group-extended" }, highlight: { targets: ["gg-type"], pointer: true }, prompt: "Now pick Drop in, no pressure." },
      { after: { on: "click", target: "gg-type-drop" }, highlight: { targets: ["gg-apply"], pointer: true }, prompt: "Apply to the group." },
    ],
    advanceOn: { on: "event", target: "gg-applied" },
    arrivedVia: "You opened the guest list",
  },
  {
    id: "gift-groups-preview",
    title: "The link preview says it too",
    screen: { id: "messages", side: "host", place: "Messages", props: { as: "friend", previewHint: true } },
    transition: { kind: "window", title: "Messages · Family" },
    highlight: { targets: ["open-link"], pointer: false },
    prompt: "Look at the preview under the link.",
    narration:
      "Here is the same invite link, pasted in the family group text. The preview now adds one short line: come in person or drop in by video or phone. It never shows the address, and it reads the same for everyone.",
    advanceOn: { on: "continue" },
    arrivedVia: (d) => d.hostName + " pasted the invite link",
  },
  {
    id: "gift-groups-guest",
    title: "A drop-in guest's invitation",
    screen: { id: "dropInInvite", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "person", caption: "Meanwhile, Sam Patel opens the invitation…" },
    prompt: "See what Sam sees.",
    narration:
      "Sam is in Extended family. The invitation opens with a warm welcome: drop in by video or phone, even for a few minutes. No gifts, no pressure, just say hi. There is no address, and no gift exchange to join.",
    advanceOn: { on: "continue" },
    arrivedVia: "Now you're seeing Sam's invitation",
  },
];

/** Refreshers. Each reuses the main story's steps and screens from a ready-made state. */
const PARTS: TourPart[] = [
  {
    id: "create-card",
    title: "Create a card",
    kind: HYBRID,
    intro: (d) => d.hostName + " sits down at the laptop to make the family Christmas card.",
    introSide: "host",
    from: "start",
    to: "guests",
    data: () => ({}),
  },
  {
    id: "guest-groups",
    title: "Make guest groups (and delete safely)",
    kind: HYBRID,
    intro: (d) => d.hostName + " wants to invite the whole family with one tap, so she's tidying her guest list.",
    introSide: "host",
    steps: GROUP_STEPS,
    data: (b) => ({ guestIds: b.contacts.filter((c) => c.id !== "sam").map((c) => c.id), sent: true }),
    note: "From the dashboard, click Contacts. Make a group (name, tick people, add someone brand new), add more people by ticking rows, open the group and Remove from Family (the person stays in the list), then Delete from the full list, which asks first and offers Undo.",
  },
  {
    id: "invite",
    title: "Send invitations (email or a group-chat link)",
    kind: HYBRID,
    intro: (d) => d.hostName + "'s card is made. Time to invite everyone.",
    from: "choose",
    to: "texts",
    data: (b) => ({ guestIds: b.contacts.map((c) => c.id) }),
  },
  {
    id: "gift-exchange",
    title: "Join the gift exchange and make a wish list",
    kind: HYBRID,
    intro: "Uncle Joe tapped the link in the family group text, replied, and joined texts.",
    from: "gift-join",
    to: "wish",
    data: joeReplied,
  },
  {
    id: "shop",
    title: "Find your person and shop",
    kind: HYBRID,
    intro: "Uncle Joe is in the gift exchange. Two days later he opens his invitation to shop.",
    from: "reveal",
    to: "bought",
    data: (b) => ({ ...joeReplied(b), giftJoined: true, addressConfirmed: true, wishIds: ["slippers", "pour-over", "scarf"] }),
  },
  {
    id: "check-in",
    title: "Check in and remind the ones still shopping",
    kind: HYBRID,
    intro: (d) => "A week before the party, " + d.hostName + " signs in.",
    from: "check-dash",
    to: "group-text",
    data: (b) => ({ ...joeReplied(b), giftJoined: true, bought: true, smsOptIn: true }),
    note: "One reminder action: an email once per person, plus a message to paste in the family group text (free).",
  },
  {
    id: "video-party",
    title: "Join the video party (email, text or phone)",
    kind: HYBRID,
    intro: "Party day. Uncle Joe lives far away, so he's joining from home.",
    from: "party-dash",
    to: "moment",
    data: (b) => ({ ...joeReplied(b), giftJoined: true, bought: true, smsOptIn: true }),
    note: "Opens from the dashboard, then a fork: the party-day email's link, the registered reminder text's link, or a landline with the party code.",
  },
  {
    id: "join-by-phone",
    title: "Join by phone from a landline",
    kind: HYBRID,
    intro: "Party day. Grandma Rose has a landline and no computer.",
    steps: PHONE_STEPS,
    data: (b) => ({ ...joeReplied(b), giftJoined: true, bought: true }),
    note: "Her invitation's number and 7-digit party code, the keypad and the real voice prompts, then her phone tile in the room.",
  },
  {
    id: "cook-together",
    title: "Show a recipe page and cook together",
    kind: HYBRID,
    intro: (d) => d.hostName + " wants Grandma's handwritten gingerbread card on the video call, just as it is.",
    steps: PAGE_STEPS,
    data: (b) => ({ ...joeReplied(b), giftJoined: true, bought: true }),
    note: "Three equal ways to add a recipe (show the page as-is, tidy a link or text into steps, or type it in). This one shows the page as-is: photos in order, then the shared viewer where the host turns pages and zooms and everyone follows.",
  },
  {
    id: "moment-times",
    title: "Set times for each part of the party",
    kind: HYBRID,
    intro: (d) => d.hostName + " wants the family far away to know when each part of the party happens.",
    introSide: "host",
    steps: [byId("moment-times"), byId("moment-picks"), { ...byId("room-schedule"), transition: { kind: "person", caption: "Party day. The room is open…" }, arrivedVia: "You saved the times" }],
    data: (b) => ({ ...joeReplied(b), giftJoined: true, bought: true, smsOptIn: true }),
    note: "Each part of the party can have a time, About (the friendly default) or At (exactly), in the party's time zone. The room can open 30 minutes before the start or before a part you pick. Guests see the times in order on their invitation; in the room, a Schedule shows Now and Up next.",
  },
  {
    id: "grab-bag",
    title: "Shop for a grab bag gift",
    kind: HYBRID,
    intro: "Aunt Linda is coming to the party, and there's a grab bag.",
    steps: GRAB_STEPS,
    data: (b) => ({ ...allIn(b), friendId: "linda", reply: "in_person", joeOnline: false, giftJoined: true }),
    note: "Silly categories and a search box open an Amazon search within the card's budget. No product is picked for you, and the search page here is an example. The how-it-works line, then I've got my grab bag gift.",
  },
  {
    id: "gift-groups",
    title: "Choose who joins what",
    kind: HYBRID,
    intro: (d) => d.hostName + " has two groups: Family, who she'll see in person, and Extended family, who she'd love to hear from, even for a few minutes.",
    introSide: "host",
    steps: GIFT_GROUP_STEPS,
    data: (b) => ({ ...allIn(b), giftJoined: true, friendId: "sam" }),
    note: "On the card's guest list, the Who joins what bar puts a whole contact group on one choice at once. Drop in, no pressure means video or phone, no address and no gifts. The link preview adds a short, type-neutral hint and never shows the address.",
  },
  {
    id: "online-cooking-party",
    title: "Host an online cooking party",
    kind: "An online-only party: one start time, no moments to pick",
    intro: (d) => d.hostName + " is hosting an online cookie night for friends in three cities.",
    steps: ONLINE_STEPS,
    data: (b) => ({
      ...joeReplied(b),
      title: "Cookie night",
      inPerson: false,
      virtual: true,
      secretSanta: false,
      address: "",
    }),
  },
  {
    id: "easter-bunny",
    title: "Track the Easter Bunny at an Easter party",
    kind: "An Easter party, with a video call for family far away",
    intro: (d) => d.hostName + " is hosting Easter brunch, with the grandkids joining on video.",
    steps: EASTER_STEPS,
    data: (b) => ({ ...joeReplied(b), title: "Easter brunch", design: "easter_eggs", occasion: "easter", secretSanta: false }),
    note: "Easter cards get the Easter Bunny tracker by default (Christmas cards get Santa; other occasions get none).",
  },
];

export const sendAnInvitation: TourDefinition = {
  slug: "send-an-invitation",
  title: "Plan a party, start to finish",
  summary:
    "Make a card, invite the family by email or a group text, run the Secret Santa, remind the ones still shopping, add a recipe from a website, and throw the party, with Uncle Joe joining by email link, text link or his landline. Nothing is sent.",
  length: "About 7 minutes",
  art: "snowman",
  kind: HYBRID,
  intro: (d) => d.hostName + " is planning the family Christmas party. Most people will come over; Uncle Joe and Grandma live far away.",

  initialData: (now) => {
    const date = nextPartyDate(now);
    return {
      email: "jamie@example.com",
      password: "holly-jolly-2026",
      hostName: "Jamie",
      design: "snowman",
      title: "Christmas party",
      greeting: "Join us for a cozy evening of good food, carols and holiday cheer!",
      date,
      time: "18:00",
      endTime: "",
      timezone: "",
      inPerson: true,
      // In person, with a video call for family far away.
      virtual: true,
      address: "12 Holly Lane\nMaplewood, NJ",
      instructions: "Dress cozy! Bring a dish to share.",
      contacts: [
        { id: "linda", name: "Aunt Linda", email: "linda@example.com" },
        { id: "chris", name: "Chris Rivera", email: "chris@example.com" },
        { id: "rose", name: "Grandma Rose", email: "rose@example.com" },
        { id: "maya", name: "Maya Chen", email: "maya@example.com" },
        { id: "sam", name: "Sam Patel", email: "sam@example.com" },
        { id: "joe", name: "Uncle Joe", email: "joe@example.com" },
      ],
      guestIds: [],
      sent: false,
      reply: "pending",
      replyNote: "Wouldn't miss it! I'll be on the video call.",
      path: "",
      friendId: "joe",
      chatName: "Family",
      secretSanta: true,
      budget: "30",
      // v6.11: one reply-by date, which starts as the party date.
      joinBy: date,
      giftJoined: false,
      drawn: false,
      giftRecipientId: "maya",
      recipientAddress: ["Maya Chen", "48 Alder Street, Apt 3", "Portland, OR 97214"].join("\n"),
      wishIds: [],
      joeOnline: true,
      addressConfirmed: false,
      bought: false,
      reminded: false,
      storeFilled: [],
      recipeAdded: false,
    };
  },

  steps: STEPS,
  parts: PARTS,

  epilogue: { id: "dashboard", place: "yulersvp.com/dashboard", props: { variant: "epilogue" } },
};
