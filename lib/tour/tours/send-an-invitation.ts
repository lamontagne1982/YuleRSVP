import { designLabel } from "@/lib/occasions";
import {
  chosenGuests,
  featuredGuest,
  giftRecipient,
  nextPartyDate,
  shortName,
} from "@/lib/tour/helpers";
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
    id: "recipe",
    title: "Add a recipe from a link",
    screen: { id: "recipeAdd", place: CARD },
    transition: { kind: "window", title: (d) => "YuleRSVP · " + d.title },
    highlight: { targets: ["recipe-link-row"], pointer: true },
    prompt: "Click Load recipe.",
    narration: "Back on the card, add Grandma's gingerbread for party day. Paste a link, and it's tidied up: one thing per step, amounts and timers marked.",
    beats: [
      { after: { on: "event", target: "recipe-loaded" }, highlight: { targets: ["recipe-preview", "recipe-share"], sequence: true, sequenceMs: 1600 }, prompt: "Check it, then Share the recipe." },
    ],
    advanceOn: { on: "event", target: "recipe-shared" },
    arrivedVia: (d) => (d.secretSanta ? "You sent the group text" : "You opened your card"),
  },

  /* ---------------- Party day ---------------- */
  {
    id: "party-host",
    chapter: "Party day",
    title: "It's party day",
    screen: { id: "partyDay", place: CARD, props: { host: true } },
    transition: { kind: "person", caption: (d) => "Party day. " + d.hostName + " signs in and opens the card from the dashboard…" },
    highlight: { targets: ["page-title", "host-party-now", "party-day-text"], sequence: true, sequenceMs: 2000 },
    narration:
      "Party day. The same card page turns festive: a countdown, who's in, and one click texts the party-day reminder to everyone who opted in.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: (d) => d.hostName + " opened the card from the dashboard",
    music: "lift",
  },
  {
    id: "party-joe",
    title: "Uncle Joe's party day",
    when: (d) => d.joeOnline,
    screen: { id: "partyDay", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "person", caption: (d) => "Meanwhile, " + guest(d) + "'s invitation lights up…" },
    highlight: { targets: ["next-moment", "whos-in", "join-party"], sequence: true, sequenceMs: 1700 },
    prompt: "Tap Join the party.",
    narration: (d) =>
      d.joeOnline
        ? guest(d) + "'s invitation says it's party day, with the countdown, who's in, and a glowing join button."
        : guest(d) + "'s invitation says it's party day: see you at six, with the address. If the snow gets bad, he can still join online.",
    advanceOn: { on: "click", target: "join-party" },
    arrivedVia: "It's party day",
  },
  {
    id: "party-joe-here",
    title: "Uncle Joe's party day",
    when: (d) => !d.joeOnline,
    screen: { id: "partyDay", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "person", caption: (d) => "Meanwhile, " + guest(d) + "'s invitation lights up…" },
    highlight: { targets: ["next-moment", "in-person-today"], sequence: true, sequenceMs: 1800 },
    narration: (d) =>
      guest(d) + "'s invitation says it's party day: the countdown, the time and the address. If the snow gets bad, he can still join online.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "It's party day",
  },
  {
    id: "lobby",
    title: "The video party",
    when: (d) => d.joeOnline,
    screen: { id: "lobby", side: "guest", place: "yulersvp.com/invite/…/live" },
    transition: { kind: "window", title: "YuleRSVP · Video party" },
    highlight: { targets: ["lobby-whos-in", "lobby-join"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap Join now.",
    narration: "A warm lobby first: his camera, and who's already there. Then join.",
    advanceOn: { on: "click", target: "lobby-join" },
    arrivedVia: (d) => guest(d) + " tapped Join the party",
  },
  {
    id: "room-arrive",
    title: "Everyone arrives",
    when: (d) => d.joeOnline,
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
    id: "moment",
    title: "The gift exchange",
    screen: { id: "room", side: (d) => (d.joeOnline ? "guest" : "host"), place: "yulersvp.com/…/live", props: { mode: "moment" } },
    transition: { kind: "stay" },
    narration: (d) => "When " + d.hostName + " starts the gift exchange, everyone gets a small celebration, on video and on the phone.",
    advanceOn: { on: "event", target: "celebrated" },
    arrivedVia: "Everyone's here",
    music: "lift",
  },
  {
    id: "santa",
    title: "Where's Santa?",
    screen: { id: "room", side: (d) => (d.joeOnline ? "guest" : "host"), place: "yulersvp.com/…/live", props: { mode: "santa" } },
    transition: { kind: "stay" },
    highlight: { targets: ["santa-open"], pointer: true },
    prompt: "Tap Where's Santa?",
    narration: "Later, the kids ask where Santa is. One tap shows everyone the globe, with Santa on the far side of the world, where it's the middle of the night.",
    beats: [{ after: { on: "event", target: "santa-open" }, highlight: { targets: ["santa-panel"] }, prompt: "Everyone sees the same globe." }],
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "The gift exchange started",
  },
  {
    id: "cook-joe",
    title: "Cook together",
    when: (d) => d.joeOnline,
    screen: { id: "room", side: "guest", place: "yulersvp.com/…/live", props: { mode: "cook" } },
    transition: { kind: "stay" },
    highlight: { targets: ["cook-step", "cook-react"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap Ready.",
    narration: (d) =>
      "Then " + d.hostName + " opens the gingerbread recipe from earlier. The step everyone's on is big, with amounts marked. " + guest(d) + " taps ready, or need a minute.",
    advanceOn: { on: "click", target: "cook-ready" },
    arrivedVia: (d) => d.hostName + " shared a recipe",
  },
  {
    id: "cook-host",
    title: "Everyone ready?",
    screen: { id: "room", place: CARD + "/live", props: { mode: "cookHost" } },
    transition: { kind: "person", caption: (d) => "Meanwhile, in " + d.hostName + "'s kitchen…" },
    highlight: { targets: ["cook-counts", "cook-next"], sequence: true, sequenceMs: 1800 },
    prompt: "Click Next to move everyone on.",
    narration: (d) =>
      d.hostName + " sees who's ready and who needs a minute, then moves everyone on. Make text bigger and print recipe are right at the top.",
    advanceOn: { on: "click", target: "cook-next" },
    arrivedVia: (d) => (d.joeOnline ? guest(d) + " tapped Ready" : "Everyone's cooking"),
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

/* ---------------- The online cooking party (its own refresher) ---------------- */

/** The recipe step on its own (refreshers): paste a link, text or a PDF, check the tidy preview, share. */
const RECIPE_ADD: TourStep = {
  ...byId("recipe"),
  id: "recipe-add",
  title: "Add a recipe",
  transition: { kind: "page" },
  arrivedVia: "You opened your card",
};

const ONLINE_STEPS: TourStep[] = [
  {
    id: "online-format",
    title: "Online only",
    screen: { id: "newCard", place: "yulersvp.com/cards/new" },
    highlight: { targets: ["[data-testid=party-format]"], pointer: true },
    prompt: "Online only is picked. Click Next.",
    narration: "Make a card and pick online only. There's one start time, and the recipe and Santa's map are part of it.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "You clicked New card",
  },
  { ...byId("copy-link"), transition: { kind: "page" }, when: undefined, arrivedVia: "You created the card" },
  { ...byId("host-chat"), when: undefined },
  { ...RECIPE_ADD, transition: { kind: "window", title: "YuleRSVP · Cookie night" }, arrivedVia: "You sent the link" },
  {
    ...byId("party-joe"),
    when: undefined,
    screen: { id: "partyDay", side: "guest", place: "yulersvp.com/invite/…", props: { online: true } },
    transition: { kind: "person", caption: (d) => "Cookie night. " + guest(d) + "'s invitation lights up…" },
    narration: (d) => "On the night, " + guest(d) + "'s invitation counts down to the start, shows who's in, and glows when it's time.",
  },
  { ...byId("lobby"), when: undefined },
  { ...byId("cook-joe"), when: undefined, transition: { kind: "page" }, arrivedVia: (d) => guest(d) + " joined" },
  byId("cook-host"),
];

const HYBRID = "An in-person party, with a video call for family far away";
const allIn = (b: TourData): Partial<TourData> => ({ guestIds: b.contacts.map((c) => c.id), sent: true });
const joeReplied = (b: TourData): Partial<TourData> => ({ ...allIn(b), path: "link", reply: "virtual", joeOnline: true });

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
    title: "Join the video party (video or phone)",
    kind: HYBRID,
    intro: "Party day. Uncle Joe lives far away, so he's joining on the video call.",
    from: "party-host",
    to: "santa",
    data: (b) => ({ ...joeReplied(b), giftJoined: true, bought: true, smsOptIn: true }),
    note: "Includes the one-click party-day text, joining by phone and Where's Santa on the globe.",
  },
  {
    id: "cook-together",
    title: "Add a recipe and cook together",
    kind: HYBRID,
    intro: (d) => d.hostName + " is adding Grandma's gingerbread recipe to the card, for the video call.",
    steps: [
      RECIPE_ADD,
      { ...byId("cook-joe"), when: undefined, transition: { kind: "person", caption: "Party day. Uncle Joe is on the video call, ready to bake…" }, arrivedVia: "The recipe is shared" },
      byId("cook-host"),
    ],
    data: (b) => ({ ...joeReplied(b), giftJoined: true, bought: true }),
    note: "Add a recipe by link, text or PDF (tidied into one action per step, amounts and timers marked), then cook together.",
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
];

export const sendAnInvitation: TourDefinition = {
  slug: "send-an-invitation",
  title: "Plan a party, start to finish",
  summary:
    "Make a card, invite the family by email or a group text, run the Secret Santa, remind the ones still shopping, add a recipe, and throw the party, with Uncle Joe joining from far away. Nothing is sent.",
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
