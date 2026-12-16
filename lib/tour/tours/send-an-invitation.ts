import { designLabel } from "@/lib/occasions";
import {
  chosenGuests,
  featuredGuest,
  giftRecipient,
  guestPronouns,
  nextPartyDate,
  pronounsFor,
  shortName,
} from "@/lib/tour/helpers";
import { spokenClock } from "@/lib/tour/moments616";
import type { TourData, TourDefinition, TourPart, TourStep } from "@/lib/tour/types";

/** "Uncle Joe" (or whoever we follow to the guest's side). */
const guest = (d: TourData) => {
  const g = featuredGuest(d);
  return g ? shortName(g.name) : "Your guest";
};

/** "his", "her" or "their" for the guest we follow (v6.19: the narration uses guestPronouns for the rest). */
const their = (d: TourData) => guestPronouns(d).his;
const recipient = (d: TourData) => {
  const r = giftRecipient(d);
  return r ? shortName(r.name) : "Maya";
};

const INVITE = { id: "guestInvite", side: "guest" as const, place: "yulersvp.com/invite/…" };
const CARD = "yulersvp.com/cards/christmas-party";
/** v6.23: the "Play a game at your party" demo's first line, reused word for word in the full Online Party tour. */
export const GAME_LINE_START = "When you're ready for some fun, tap Start a game. The questions already match your Christmas party, so there's nothing to set up.";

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
const JOE_PATH = (d: TourData) => (d.joeOnline ? (d.partyKind !== "online" ? "Joe drops in by video or phone" : "Joe joins online") : "Joe comes in person");
const JOIN_PATH = (d: TourData) => (d.joinWay === "phone" ? "By phone" : d.joinWay === "text" ? "Text link" : "Email link");
/** v6.13: we watch the party on Joe's screen only when he joined with a link (on the phone, there's no screen). */
const joeScreen = (d: TourData) => d.joeOnline && d.joinWay !== "phone";

/** The guest's invitation, reached by email (a new window) or the group-chat link (same tab). */
const guestView = (via: "email" | "link"): TourStep => ({
  id: "guest-view-" + via,
  title: "What your guest sees",
  when: (d: TourData) => d.partyKind !== "online" && (via === "link" ? d.path === "link" : d.path !== "link"),
  screen: INVITE,
  transition:
    via === "link"
      ? { kind: "page" as const }
      : { kind: "window" as const, title: "YuleRSVP · Your invitation" },
  prompt: "Tap the envelope to open it.",
  narration: (d: TourData) => {
    const p = guestPronouns(d);
    return via === "link"
      ? `Both ways of inviting lead to the same place. ${guest(d)} arrives at ${p.his} own invitation, and one tap opens it.`
      : `Both ways of inviting lead to the same place. The email opens ${guest(d)}'s own invitation, and one tap opens it.`;
  },
  pathLabel: via === "link" ? "Group-chat link (rejoins here)" : "Email (rejoins here)",
  advanceOn: { on: "event" as const, target: "envelope-opened" },
  arrivedVia: (d: TourData) =>
    via === "link" ? guest(d) + " confirmed " + their(d) + " email" : guest(d) + " clicked Open your invitation",
});

const STEPS: TourStep[] = [
  /* v6.21: the tour opens by asking what kind of party this is. */
  {
    id: "party-kind",
    when: (d) => !d.partyKind,
    chapter: "Make the card",
    title: "What kind of party are you planning?",
    screen: { id: "home", place: "yulersvp.com" },
    prompt: "What kind of party are you planning?",
    narration: "Welcome to Yule R.S.V.P. What kind of party are you planning? A Gathering is a party where people come together in person, and family who can't be there can drop in by video or phone. An Online Party brings everyone together on screen.",
    advanceOn: {
      on: "choice",
      options: [
        { label: "A Gathering", detail: "An in-person party. Family who can't be there drop in by video or phone.", icon: "pin", set: { partyKind: "gathering" } },
        { label: "An Online Party", detail: "Everyone together on screen, with team activities, shared recipes and a gift exchange.", icon: "video", set: { partyKind: "online", inPerson: false, address: "", title: "Online cookie night" } },
      ],
    },
    arrivedVia: "You opened the tour",
  },
  /* ---------------- Make the card ---------------- */
  {
    id: "start",
    chapter: "Make the card",
    title: "Start",
    screen: { id: "home", place: "yulersvp.com" },
    highlight: { targets: ["sign-in"], pointer: true },
    prompt: "Click Sign in.",
    narration: "Welcome to Yule R.S.V.P. To get started, click the Sign in button.",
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
    narration: "Your email and password are already filled in for you. Just click Sign in.",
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
    narration: "This is your dashboard, where all of your cards will live. To make your invitation, click New card.",
    advanceOn: { on: "click", target: "new-card" },
    arrivedVia: "You signed in",
  },
  {
    id: "design",
    title: "Pick a design",
    screen: { id: "newCard", place: "yulersvp.com/cards/new" },
    transition: { kind: "page" },
    // v6.22: the party picker sits above the designs; Christmas is already picked under Holidays.
    highlight: {
      targets: ["occasion-group-holidays", "label:has(> input[name=design][value=snowman])", "label:has(> input[name=design][value=christmas_tree])"],
      sequence: true,
      sequenceMs: 1800,
    },
    prompt: "Click a design you like.",
    narration: "First, pick what you're celebrating, like Christmas, a birthday or a graduation. Then click the design you like best.",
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
    narration: (d: TourData) => "Next, add a greeting, the date, and the address. Then choose how your guests will join. " + (d.partyKind === "online" ? "In an Online Party, everyone joins on screen." : "They can be there in person, and family who live far away can drop in by video or phone.") + " The last thing is the reply-by date. It starts out as the day of the party, and after that date, replies and the gift exchange are closed.",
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
    narration: "You can turn on Secret Santa and set a spending limit. For other holidays, it's called a gift exchange, and it works the same way. You're included too. As soon as three people have joined, everyone can see who they're shopping for, so there's no drawing day to wait for.",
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
    narration: "Now choose who gets this card. Check the names you want, and then click Create card.",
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
    when: (d) => d.partyKind !== "online",
    chapter: "Invite",
    title: "Two ways to invite",
    screen: { id: "cardPage", place: CARD, props: { variant: "created" } },
    transition: { kind: "page" },
    highlight: { targets: ["next-step-send", "copy-link"], sequence: true, sequenceMs: 1800 },
    prompt: "Fork 1 of 2: how do you want to invite people?",
    narration: "Your card is ready. There are two ways to send the invitations, by email or with one link in a group text. Pick the one you like. Either way, we'll meet again when your guest opens the invitation.",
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
    when: (d) => d.partyKind !== "online" && ((d) => d.path === "email")(d),
    screen: { id: "cardPage", place: CARD, props: { variant: "created", confirmOpen: true } },
    transition: { kind: "stay" },
    highlight: { targets: ["confirm-send"], pointer: true },
    prompt: "Check who gets it, then confirm.",
    narration: "Here's everyone who will receive the invitation. When you confirm, each guest is sent their own private link.",
    pathLabel: INVITE_PATH,
    beats: [{ after: { on: "click", target: "confirm-send" }, prompt: "Sent. Each guest gets their own private link." }],
    advanceOn: { on: "event", target: "sent" },
    arrivedVia: "You chose Send by email",
  },
  {
    id: "guest-email",
    title: "Your guest's inbox",
    when: (d) => d.partyKind !== "online" && ((d) => d.path === "email")(d),
    screen: { id: "mail", side: "guest", place: "mail" },
    transition: { kind: "person", caption: (d) => "Meanwhile, " + guest(d) + " checks " + their(d) + " email…" },
    highlight: { targets: ["mail-new"], pointer: true },
    prompt: "Open the new email.",
    narration: (d) => `Meanwhile, ${guest(d)} receives your invitation, and opens the email.`,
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
    when: (d) => d.partyKind !== "online" && ((d) => d.path !== "email" && !d.linkCopied)(d),
    screen: { id: "cardPage", place: CARD, props: { variant: "created" } },
    transition: { kind: "stay" },
    highlight: { targets: ["copy-link"], pointer: true },
    prompt: "Click Copy invite link.",
    narration: "With this choice, one link works for the whole family. Click to copy it, and your phone's Messages app will open.",
    advanceOn: { on: "click", target: "copy-link" },
    arrivedVia: "You chose Share a link in a group chat",
  },
  {
    id: "host-chat",
    title: "Paste it in the group chat",
    when: (d) => d.partyKind !== "online" && ((d) => d.path !== "email")(d),
    screen: { id: "messages", place: "Messages", props: { as: "host" } },
    transition: { kind: "window", title: (d) => "Messages · " + d.chatName },
    highlight: { targets: ["chat-input"], pointer: true },
    prompt: "Tap the message box.",
    narration: (d) => `The link is copied, and Messages opens to the ${d.chatName.toLowerCase()} group text. Tap the message box, paste the link, and send it.`,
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
    title: "Your guest taps the link",
    when: (d) => d.partyKind !== "online" && ((d) => d.path !== "email")(d),
    screen: { id: "messages", side: "guest", place: "Messages", props: { as: "friend" } },
    transition: { kind: "person", caption: (d) => "Meanwhile, " + guest(d) + " sees it in the " + d.chatName.toLowerCase() + " group text…" },
    highlight: { targets: ["open-link"], pointer: true },
    prompt: "Tap the invitation.",
    narration: (d) => `Meanwhile, ${guest(d)} sees the invitation in the group text, and taps the link.`,
    pathLabel: INVITE_PATH,
    advanceOn: { on: "click", target: "open-link" },
    arrivedVia: (d) => "Now you're seeing " + guest(d) + "'s phone",
  },
  {
    id: "share-confirm",
    title: "One quick check",
    when: (d) => d.partyKind !== "online" && ((d) => d.path !== "email")(d),
    screen: { id: "shareConfirm", side: "guest", place: "yulersvp.com/i/Hx7Kq2Pm" },
    transition: { kind: "window", title: (d) => d.hostName + " invited you" },
    highlight: { targets: ["share-value", "share-continue"], sequence: true, sequenceMs: 1400 },
    prompt: "The email is filled in. Click Continue.",
    narration: (d) => {
      const p = guestPronouns(d);
      return `First, ${guest(d)} confirms ${p.his} email address or phone number, so only the people on your guest list can open it.`;
    },
    pathLabel: INVITE_PATH,
    advanceOn: { on: "submit", target: "share-confirm" },
    arrivedVia: (d) => guest(d) + " tapped the link",
  },
  guestView("email"),
  guestView("link"),
  {
    id: "joe-reply",
    when: (d) => d.partyKind !== "online",
    title: "Your guest replies",
    screen: { ...INVITE, props: { opened: true } },
    transition: { kind: "stay" },
    highlight: { targets: ["rsvp-choices"] },
    prompt: "Fork 2 of 2: pick a reply for your guest.",
    narration: (d) => {
      const p = guestPronouns(d);
      return `Now ${guest(d)} replies. ${p.He} can be there in person, drop in by video or phone, or let you know ${p.he} can't make it. Pick the reply ${guest(d)} would send.`;
    },
    advanceOn: {
      on: "choice",
      options: [
        {
          label: (d) => guest(d) + " drops in by video or phone",
          detail: (d) => { const p = guestPronouns(d); return p.Hes + " far away. Later you'll see " + p.him + " drop in to say hi."; },
          icon: "video",
          set: { reply: "virtual", joeOnline: true },
        },
        {
          label: (d) => guest(d) + " is there in person",
          detail: (d) => { const p = guestPronouns(d); return p.Hes + " at the party. Later you'll see it from the living room."; },
          icon: "users",
          set: { reply: "in_person", joeOnline: false },
        },
      ],
    },
    arrivedVia: (d) => guest(d) + " opened " + their(d) + " invitation",
  },
  {
    id: "texts",
    when: (d) => d.partyKind !== "online",
    title: "Texts, only if wanted",
    screen: { ...INVITE, props: { optIn: true } },
    transition: { kind: "stay" },
    highlight: { targets: ["sms-optin"] },
    prompt: "Tick the box, then Join texts.",
    narration: (d) => {
      const p = guestPronouns(d);
      return `${p.His} reply is sent. Just below it, there's an optional box. If ${p.he} ${p.v("tick")} it, the host can send ${p.him} the invitation by text next time, along with a reminder on the day of the party.`;
    },
    pathLabel: JOE_PATH,
    beats: [
      { after: { on: "click", target: "sms-box" }, highlight: { targets: ["sms-join"], pointer: true }, prompt: "Tap Join texts." },
      { after: { on: "click", target: "sms-join" }, highlight: { targets: ["sms-optin"] }, prompt: "Texts are on. Reply STOP any time." },
    ],
    advanceOn: { on: "event", target: "sms-opted-in" },
    arrivedVia: (d) => (d.joeOnline ? guest(d) + " replied: dropping in by video or phone" : guest(d) + " replied: coming in person"),
  },

  /* ---------------- Secret Santa ---------------- */
  {
    id: "gift-join",
    chapter: "Secret Santa",
    title: "Join the gift exchange",
    when: (d) => d.partyKind !== "online" && ((d) => d.secretSanta)(d),
    screen: { id: "joeGift", side: "guest", place: "yulersvp.com/invite/…", props: { mode: "join" } },
    transition: { kind: "stay" },
    highlight: { targets: ["gift-join"], pointer: true },
    prompt: "Tap Join the gift exchange.",
    narration: (d) => {
      const p = guestPronouns(d);
      return `Whether ${p.hes} dropping in by video or phone or coming in person, the next part is the same. ${guest(d)} joins the Secret Santa with one tap. ${p.He} ${p.be} the third to join, so now everyone can see who they're shopping for.`;
    },
    advanceOn: { on: "event", target: "gift-joined" },
    pathLabel: (d) => JOE_PATH(d) + " (rejoins here)",
    arrivedVia: (d) => guest(d) + " joined texts",
  },
  {
    id: "address",
    title: "Confirm the address",
    when: (d) => d.partyKind !== "online" && ((d) => d.secretSanta)(d),
    screen: { id: "joeGift", side: "guest", place: "yulersvp.com/invite/…", props: { mode: "join" } },
    transition: { kind: "stay" },
    highlight: { targets: ["[data-testid=address-card]", "[data-testid=address-yes]"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap Yes, this is right.",
    narration: (d) => {
      const p = guestPronouns(d);
      return `${p.His} mailing address is already filled in from last year's party. One tap on "Yes, this is right" confirms it. If ${p.he} ${p.have} moved, "Change my address" is just one tap away. Only the person shopping for ${p.him} ever sees it.`;
    },
    advanceOn: { on: "event", target: "address-confirmed" },
    arrivedVia: (d) => guest(d) + " joined the gift exchange",
  },
  {
    id: "wish",
    title: "Three wishes",
    when: (d) => d.partyKind !== "online" && ((d) => d.secretSanta)(d),
    screen: { id: "joeGift", side: "guest", place: "yulersvp.com/invite/…", props: { mode: "wish" } },
    transition: { kind: "stay" },
    highlight: { targets: ["catalog-filters", "catalog-more", "catalog-list", "wish-summary"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap Add on three ideas (filters are optional).",
    narration: (d) => {
      const p = guestPronouns(d);
      return `Then there's the wish list, with more than a hundred ideas. ${p.He} can narrow it down by price, by kind of gift, by who it's for, or by age, and the ideas appear six at a time. Saving three wishes gives the person shopping for ${p.him} a nice choice.`;
    },
    advanceOn: { on: "event", target: "wishes-done" },
    arrivedVia: (d) => guest(d) + " confirmed " + their(d) + " address",
  },

  /* ---------------- Shopping ---------------- */
  {
    id: "reveal",
    chapter: "Shopping",
    title: "Who am I shopping for?",
    when: (d) => d.partyKind !== "online" && ((d) => d.secretSanta)(d),
    screen: { id: "shop", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "person", caption: (d) => "Two days later, " + guest(d) + " opens " + their(d) + " invitation again…" },
    highlight: { targets: ["unwrap"], pointer: true },
    prompt: "Tap the gift to unwrap it.",
    narration: (d) => {
      const p = guestPronouns(d);
      return `Two days later, ${guest(d)} is ready to do some shopping. ${p.He} ${p.v("unwrap")} the name of the person ${p.he}'ll be shopping for.`;
    },
    advanceOn: { on: "event", target: "revealed" },
    arrivedVia: (d) => guest(d) + " saved three wishes",
  },
  {
    id: "shop-list",
    title: "Their list, and more ideas",
    when: (d) => d.partyKind !== "online" && ((d) => d.secretSanta)(d),
    screen: { id: "shop", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "stay" },
    highlight: { targets: ["[data-testid=shop-list]", "gift-catalog"], sequence: true, sequenceMs: 2200 },
    prompt: "Tap the book light, or any idea below, to open the store.",
    narration: (d) => `${recipient(d)}'s wishes are shown first, all within the budget. Below them are more ideas, with the same handy filters. ${guest(d)} picks one, and the store opens.`,
    advanceOn: { on: "event", target: "open-store" },
    arrivedVia: (d) => guest(d) + " unwrapped " + recipient(d),
  },
  {
    id: "store",
    title: "Checkout (an example store)",
    when: (d) => d.partyKind !== "online" && ((d) => d.secretSanta)(d),
    screen: { id: "store", side: "guest", place: "example-store.test/checkout" },
    transition: { kind: "window", title: "Example store · checkout" },
    highlight: { targets: ["store-label", "[data-testid=copy-full_name]", "store-fields"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap each Copy (or Copy all) to fill the address, then Place order.",
    narration: (d) => `This is a made-up store, just to show you how it works. Copy each line of ${recipient(d)}'s address into the checkout, so the gift arrives at the right door. Then place the order.`,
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
    when: (d) => d.partyKind !== "online" && ((d) => d.secretSanta)(d),
    screen: { id: "shop", side: "guest", place: "yulersvp.com/invite/…", props: { back: true } },
    transition: { kind: "window", title: "YuleRSVP · Your invitation" },
    highlight: { targets: ["[data-testid=bought-gift]"], pointer: true },
    prompt: "Tap I bought the gift.",
    narration: (d) => {
      const p = guestPronouns(d);
      return `Back on ${p.his} invitation, ${p.he} ${p.v("tap")} "I bought the gift", and the shopping is done. ${p.His} match is now settled, and ${p.he} can undo it if plans change.`;
    },
    advanceOn: { on: "event", target: "bought" },
    arrivedVia: (d) => guest(d) + " placed the order and came back",
  },

  /* v6.21: back on the Gathering's card page, the host sees replies, marks someone as coming, and uses the guest list filters. */
  {
    id: "host-replies",
    chapter: "Replies",
    title: "See who is coming",
    when: (d) => d.partyKind !== "online",
    screen: { id: "cardPage", place: CARD, props: { variant: "replies", tools: true } },
    transition: { kind: "person", caption: (d: TourData) => "A few days later, " + d.hostName + " opens the card again…" },
    highlight: { targets: ["replies-summary"] },
    prompt: "Read the replies. Click Next.",
    narration: "A few days later, the card page shows the replies in one sentence. Each number shows just those guests, so you can see who is coming in person, who is dropping in, and who hasn't answered yet.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "The replies came in",
  },
  {
    id: "mark-coming",
    title: "Mark as coming",
    when: (d) => d.partyKind !== "online",
    screen: { id: "cardPage", place: CARD, props: { variant: "replies", tools: true } },
    transition: { kind: "stay" },
    highlight: { targets: ["mark-pending"], pointer: true },
    prompt: "Click Mark as coming, then pick In person.",
    narration: "If a guest tells you in person, by phone or by text, you don't have to wait for a reply. Click Mark as coming on their row, and pick In person or Dropping in by video or phone.",
    beats: [
      { after: { on: "click", target: "mark-pending" }, highlight: { targets: ["mark-choice-in_person"], pointer: true }, prompt: "Pick In person." },
    ],
    advanceOn: { on: "click", target: "mark-choice-in_person" },
    arrivedVia: "You looked at the replies",
  },
  {
    id: "guest-filters",
    title: "Find guests with the filters",
    when: (d) => d.partyKind !== "online",
    screen: { id: "cardPage", place: CARD, props: { variant: "replies", tools: true } },
    transition: { kind: "stay" },
    highlight: { targets: ["guest-chip-in_person"], pointer: true },
    prompt: "Click Coming in person.",
    narration: "Above the guest list, you can search by name, or tap a filter to see just the guests you want, like everyone coming in person. Tap Everyone to see the whole list again.",
    advanceOn: { on: "click", target: "guest-chip-in_person" },
    arrivedVia: "You marked a guest as coming",
  },
  {
    id: "bring-what",
    title: "Who's bringing what, and the grab bag",
    when: (d) => d.partyKind !== "online",
    screen: { id: "cardPage", place: CARD, props: { variant: "replies", tools: true } },
    transition: { kind: "stay" },
    highlight: { targets: ["bring-list", "grab-bag-panel"], sequence: true, sequenceMs: 2200 },
    prompt: "Look below the guest list. Click Next.",
    narration: "Below the guest list are the party extras. Who's bringing what is optional, and when you turn it on, guests can say what they're bringing when they reply. The grab bag, also called Yankee Swap, is here too, and so is the Secret Santa.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "You filtered the guest list",
  },

  /* ---------------- Check in ---------------- */
  {
    id: "check-dash",
    chapter: "Check in",
    title: "A week later",
    when: (d) => d.partyKind !== "online" && ((d) => d.secretSanta)(d),
    screen: { id: "dashboard", place: "yulersvp.com/dashboard", props: { variant: "week" } },
    transition: { kind: "person", caption: (d) => "A week before the party, " + d.hostName + " signs in…" },
    highlight: { targets: ["card-gift-badge", "card-link"], sequence: true, sequenceMs: 1800, pointer: true },
    prompt: "Click the Christmas party card.",
    narration: (d) => `A week before the party, ${d.hostName} signs in to the dashboard. The card shows that four people still need to buy a gift. Let's open it.`,
    advanceOn: { on: "click", target: "card-link" },
    arrivedVia: (d) => d.hostName + " signed in",
  },
  {
    id: "check-in",
    title: "Remind the ones still shopping",
    when: (d) => d.partyKind !== "online" && ((d) => d.secretSanta)(d),
    screen: { id: "hostCheck", place: CARD },
    transition: { kind: "page" },
    highlight: { targets: ["page-title", "gift-status-line", "remind-shop"], sequence: true, sequenceMs: 1600, pointer: true },
    prompt: "Click Remind the 4 still shopping.",
    narration: "On the card page, one button sends a reminder to just those four people, one email each, and never more than once. You can also copy a message to paste into the family group text, and that costs nothing.",
    beats: [
      { after: { on: "click", target: "remind-shop" }, highlight: { targets: ["copy-group"], pointer: true }, prompt: "Click Copy a message for your group text." },
    ],
    advanceOn: { on: "event", target: "group-copied" },
    arrivedVia: "You opened the card from the dashboard",
  },
  {
    id: "group-text",
    title: "Paste it in the group text",
    when: (d) => d.partyKind !== "online" && ((d) => d.secretSanta)(d),
    screen: { id: "messages", place: "Messages", props: { as: "host", kind: "shop" } },
    transition: { kind: "window", title: (d) => "Messages · " + d.chatName },
    highlight: { targets: ["chat-input"], pointer: true },
    prompt: "Tap the message box, then Paste and send.",
    narration: "Messages opens to the same family group text where the invitation went. Paste the message, and send it. It comes from your own phone, so there's no charge.",
    beats: [
      { after: { on: "click", target: "chat-input" }, highlight: { targets: ["paste"], pointer: true }, prompt: "Tap Paste." },
      { after: { on: "click", target: "paste" }, highlight: { targets: ["chat-send"], pointer: true }, prompt: "Send it." },
    ],
    advanceOn: { on: "event", target: "chat-sent" },
    arrivedVia: "You copied the reminder message",
  },
  {
    id: "recipe-site",
    when: (d) => d.partyKind !== "online" && (d as { recipeStory?: boolean }).recipeStory === true /* v6.21: recipes belong to the Online Party story; the Gathering story skips them */,
    title: "Find the recipe online",
    screen: { id: "recipeSite", place: "hearthandcrumb.example (an example recipe site)" },
    transition: { kind: "window", title: "Browser · an example recipe site" },
    highlight: { targets: ["address-bar"], pointer: true },
    prompt: "Click the address bar, then Copy.",
    narration: (d) => `${d.hostName} would like to put Grandma's gingerbread recipe on the card. She found it on a favorite recipe website, so she copies the web address from the address bar.`,
    beats: [{ after: { on: "click", target: "address-bar" }, highlight: { targets: ["copy-url"], pointer: true }, prompt: "Click Copy." }],
    advanceOn: { on: "click", target: "copy-url" },
    arrivedVia: (d) => (d.secretSanta ? "You sent the group text" : "You opened your browser"),
  },
  {
    id: "recipe",
    when: (d) => d.partyKind !== "online" && (d as { recipeStory?: boolean }).recipeStory === true /* v6.21: recipes belong to the Online Party story; the Gathering story skips them */,
    title: "Paste it on the card",
    screen: { id: "recipeAdd", place: CARD },
    transition: { kind: "window", title: (d) => "YuleRSVP · " + d.title },
    highlight: { targets: ["recipe-how", "link-input"], sequence: true, sequenceMs: 1800, pointer: true },
    prompt: "Click the link box, then Paste.",
    narration: "Back on the card, there are three ways to add a recipe. \"Turn a link into steps\" is already selected. Paste the address, and click to load it.",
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
    when: (d) => d.partyKind !== "online",
    title: "Say when each part happens",
    screen: { id: "momentTimes", place: CARD },
    transition: { kind: "page" },
    highlight: { targets: ["moments-link"], pointer: true },
    prompt: "Click Parts of the party.",
    narration: (d) => `${d.hostName} wants the family who live far away to know when to join. Back on the card, she goes to the parts of the party, and gives the gift exchange a time. She can say "About" a certain time, which is the friendly choice, or "At" that time, which means exactly. Then she chooses when the video room opens, which is thirty minutes before the gift exchange.`,
    beats: [
      { after: { on: "click", target: "moments-link" }, highlight: { targets: ["time-gifts"], pointer: true }, prompt: "Click Add a time for the gift exchange." },
      { after: { on: "click", target: "time-gifts" }, highlight: { targets: ["mode-gifts", "room-opens-row"], sequence: true, sequenceMs: 1900 }, prompt: "About is picked. Now choose Gift exchange in the room-opens box." },
      { after: { on: "event", target: "opens-picked" }, highlight: { targets: ["save-moments"], pointer: true }, prompt: "The room opens at 7:00 PM. Click Save moments." },
    ],
    advanceOn: { on: "event", target: "saved" },
    arrivedVia: (d) => (d.secretSanta ? "You sent the group text" : "You opened your card"),
  },
  {
    id: "moment-picks",
    title: "Guests see the times",
    when: (d) => d.partyKind !== "online" && ((d) => d.joeOnline)(d),
    screen: { id: "momentPicks", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "person", caption: (d) => "Meanwhile, " + guest(d) + " opens " + their(d) + " invitation…" },
    highlight: { targets: ["pick-gifts"], pointer: true },
    prompt: "Tap Gift exchange.",
    narration: (d) => {
      const p = guestPronouns(d);
      return `On ${p.his} invitation, ${guest(d)} sees the parts of the party in order, each with its time, shown in ${p.his} own time zone. ${p.He} can only stay for the gift exchange, so that's the one ${p.he} ${p.v("pick")}. The invitation then tells ${p.him} exactly when to join, about five minutes before it starts.`;
    },
    beats: [{ after: { on: "click", target: "pick-gifts" }, highlight: { targets: ["pick-status"] }, prompt: "He knows when to join." }],
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: (d) => d.hostName + " saved the times",
  },

  /* ---------------- Party day ---------------- */
  {
    id: "party-dash",
    when: (d) => d.partyKind !== "online",
    chapter: "Party day",
    title: "It's party day",
    screen: { id: "dashboard", place: "yulersvp.com/dashboard", props: { variant: "party" } },
    transition: { kind: "person", caption: (d) => "Party day. " + d.hostName + " signs in…" },
    highlight: { targets: ["card-today-badge", "card-link"], sequence: true, sequenceMs: 1800, pointer: true },
    prompt: "Click the Christmas party card.",
    narration: (d) => `It's party day, and ${d.hostName}'s dashboard says the party is today. Let's open the card.`,
    advanceOn: { on: "click", target: "card-link" },
    arrivedVia: (d) => d.hostName + " signed in",
    music: "lift",
  },
  {
    id: "party-host",
    when: (d) => d.partyKind !== "online",
    title: "The card turns festive",
    screen: { id: "partyDay", place: CARD, props: { host: true } },
    transition: { kind: "page" },
    highlight: { targets: ["page-title", "host-party-now", "party-day-text"], sequence: true, sequenceMs: 1900 },
    narration: (d) => `On party day, the same card page turns festive. It shows a countdown, who is joining, and the phone number and party code. With one click, ${d.hostName} can text the party-day reminder to everyone who asked to receive texts.`,
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "You opened the card from the dashboard",
  },
  {
    id: "join-way",
    title: "How does your guest drop in?",
    when: (d) => d.partyKind !== "online" && ((d) => d.joeOnline)(d),
    screen: { id: "joinWays", side: "guest", place: "Uncle Joe's phone" },
    transition: { kind: "person", caption: (d) => "Meanwhile, " + guest(d) + "'s phone buzzes…" },
    highlight: { targets: ["notif-email", "notif-text", "notif-phone"], sequence: true, sequenceMs: 1600 },
    prompt: "Fork: pick how Uncle Joe gets into the party.",
    narration: (d) => {
      const p = guestPronouns(d);
      return `${guest(d)} has three ways to join the party. ${p.He} can use the link in this morning's email, or the link in the reminder text, or ${p.he} can call in from ${p.his} landline, using a phone number and a party code. Pick one.`;
    },
    advanceOn: {
      on: "choice",
      options: [
        { label: "The email link", detail: (d) => guestPronouns(d).He + " " + guestPronouns(d).v("open") + " the party-day email and " + guestPronouns(d).v("tap") + " Join the room.", icon: "mail", set: { joinWay: "email" } },
        { label: "The text link", detail: (d) => guestPronouns(d).He + " " + guestPronouns(d).v("tap") + " the link in the reminder text.", icon: "phone", set: { joinWay: "text" } },
        { label: (d) => guestPronouns(d).His + " landline", detail: (d) => "No internet needed. " + guestPronouns(d).He + " " + guestPronouns(d).v("dial") + " the number and the party code.", icon: "phone", set: { joinWay: "phone" } },
      ],
    },
    arrivedVia: "It's party day",
  },
  {
    id: "join-email",
    title: "The party-day email",
    when: (d) => d.partyKind !== "online" && ((d) => d.joeOnline && d.joinWay === "email")(d),
    screen: { id: "partyMail", side: "guest", place: "mail" },
    transition: { kind: "window", title: "Mail" },
    highlight: { targets: ["party-mail-open"], pointer: true },
    prompt: "Open the email.",
    narration: (d) => `${guest(d)} opens the email. It says the room opens at ${d.opensAt ? spokenClock(d.opensAt) : "six"}, and it also gives the phone number for anyone who'd rather call in. Tap "Join the room".`,
    beats: [{ after: { on: "click", target: "party-mail-open" }, highlight: { targets: ["email-join"], pointer: true }, prompt: "Tap Join the room." }],
    advanceOn: { on: "click", target: "email-join" },
    pathLabel: JOIN_PATH,
    arrivedVia: "You chose the email link",
  },
  {
    id: "join-text",
    title: "The reminder text",
    when: (d) => d.partyKind !== "online" && ((d) => d.joeOnline && d.joinWay === "text")(d),
    screen: { id: "partyText", side: "guest", place: "Messages" },
    transition: { kind: "window", title: "Messages · YuleRSVP" },
    highlight: { targets: ["party-text-msg", "text-link"], sequence: true, sequenceMs: 1500, pointer: true },
    prompt: "Tap the link.",
    narration: (d) => {
      const p = guestPronouns(d);
      return `${guest(d)} signed up for texts when ${p.he} replied, so ${d.hostName}'s one click sent ${p.him} this reminder. ${p.He} ${p.v("tap")} the link.`;
    },
    advanceOn: { on: "click", target: "text-link" },
    pathLabel: JOIN_PATH,
    arrivedVia: "You chose the text link",
  },
  {
    id: "party-joe",
    title: "Your guest's party day",
    when: (d) => d.partyKind !== "online" && ((d) => d.joeOnline && d.joinWay !== "phone")(d),
    screen: { id: "partyDay", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "window", title: (d) => "YuleRSVP · " + d.title },
    highlight: { targets: ["next-moment", "whos-in", "join-party"], sequence: true, sequenceMs: 1600 },
    prompt: "Tap Join the party.",
    narration: (d) => `The link opens ${guest(d)}'s own invitation. It's party day, and the page shows the countdown, who is joining, and a glowing button to join.`,
    advanceOn: { on: "click", target: "join-party" },
    pathLabel: JOIN_PATH,
    arrivedVia: (d) => (d.joinWay === "text" ? guest(d) + " tapped the link in the text" : guest(d) + " tapped Join the room in the email"),
  },
  {
    id: "phone-invite",
    title: "The number on the invitation",
    when: (d) => d.partyKind !== "online" && ((d) => d.joeOnline && d.joinWay === "phone")(d),
    screen: { id: "partyDay", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "window", title: (d) => "YuleRSVP · " + d.title },
    highlight: { targets: ["dialin-line"], pointer: true },
    narration: (d) => {
      const p = guestPronouns(d);
      return `${p.His} invitation shows the phone number to call, along with a seven-digit code for this party. ${p.He} ${p.doesnt} need a camera, an app, or an internet connection.`;
    },
    advanceOn: { on: "continue", label: "Pick up the phone" },
    pathLabel: JOIN_PATH,
    arrivedVia: "You chose his landline",
  },
  {
    id: "phone-dial",
    title: "Dial in",
    when: (d) => d.partyKind !== "online" && ((d) => d.joeOnline && d.joinWay === "phone")(d),
    screen: { id: "phoneDial", side: "guest", place: "Landline", props: { who: "Uncle Joe" } },
    transition: { kind: "window", title: "Uncle Joe's landline" },
    highlight: { targets: ["phone-call"], pointer: true },
    prompt: "Tap Call.",
    narration: (d) => {
      const p = guestPronouns(d);
      return `${guest(d)} dials the number. A friendly voice asks for the party code, and if ${p.he} ${p.be} still looking for it, the voice kindly asks again. ${p.He} ${p.v("enter")} the code, and then presses the pound key.`;
    },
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
    title: "Your guest is on the phone",
    when: (d) => d.partyKind !== "online" && ((d) => d.joeOnline && d.joinWay === "phone")(d),
    screen: { id: "room", place: CARD + "/live", props: { mode: "arrive" } },
    transition: { kind: "person", caption: (d) => "Meanwhile, in the video room, " + d.hostName + " sees who's arriving…" },
    highlight: { targets: ["room-grid"] },
    narration: (d) => `On the video call, ${guest(d)} appears in a small box marked as a phone call, right beside Grandma Rose, who is calling from her landline. Everyone can hear them both.`,
    advanceOn: { on: "event", target: "arrived" },
    pathLabel: JOIN_PATH,
    arrivedVia: "Uncle Joe entered the party code",
  },
  {
    id: "lobby",
    title: "The video party",
    when: (d) => d.partyKind !== "online" && ((d) => d.joeOnline && d.joinWay !== "phone")(d),
    screen: { id: "lobby", side: "guest", place: "yulersvp.com/invite/…/live" },
    transition: { kind: "page" },
    highlight: { targets: ["lobby-whos-in", "lobby-join"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap Join now.",
    narration: (d) => {
      const p = guestPronouns(d);
      return `First, there's a friendly waiting room, where ${p.he} can see ${p.his} camera and who is already there. Then ${p.he} ${p.v("join")} the party.`;
    },
    advanceOn: { on: "click", target: "lobby-join" },
    arrivedVia: (d) => guest(d) + " tapped Join the party",
  },
  {
    id: "room-arrive",
    title: "Everyone arrives",
    when: (d) => d.partyKind !== "online" && ((d) => d.joeOnline && d.joinWay !== "phone")(d),
    screen: { id: "room", side: "guest", place: "yulersvp.com/invite/…/live", props: { mode: "arrive" } },
    transition: { kind: "page" },
    highlight: { targets: ["room-grid"] },
    narration: (d) => {
      const p = guestPronouns(d);
      // v6.24: the phone tile and its note are always Grandma Rose, so the line says her name too.
      // When the guest we follow is Grandma Rose herself, there is no second Grandma Rose on the phone.
      const rose = featuredGuest(d)?.id === "rose";
      if (d.partyKind !== "online") return `${guest(d)} drops in by video to say hi, and a gentle note appears whenever someone drops in.` + (rose ? "" : " Grandma Rose drops in by phone from her landline and can hear everyone too.");
      return rose ? `${p.Hes} in, and a gentle note appears whenever someone joins.` : `${p.Hes} in. Grandma Rose calls in from her landline and appears as well, and a gentle note appears whenever someone joins.`;
    },
    advanceOn: { on: "event", target: "arrived" },
    arrivedVia: (d) => guest(d) + " joined the video party",
  },
  {
    id: "room-arrive-here",
    title: "The party cam",
    when: (d) => d.partyKind !== "online" && ((d) => !d.joeOnline)(d),
    screen: { id: "room", place: CARD + "/live", props: { mode: "arrive" } },
    transition: { kind: "person", caption: (d) => "At the party, " + d.hostName + "'s laptop is the party cam. " + guest(d) + " is right there in the living room." },
    highlight: { targets: ["room-grid"] },
    narration: "The family who live far away join the video call. Grandma Rose calls in from her landline, and a gentle note appears whenever someone joins.",
    advanceOn: { on: "event", target: "arrived" },
    arrivedVia: "The party started",
  },
  {
    id: "room-schedule",
    when: (d) => d.partyKind !== "online",
    title: "What's happening now",
    screen: { id: "room", side: (d) => (joeScreen(d) ? "guest" : "host"), place: "yulersvp.com/…/live", props: { mode: "schedule" } },
    transition: { kind: "stay" },
    highlight: { targets: ["schedule-open"], pointer: true },
    prompt: "Tap Schedule.",
    narration: (d) => {
      const p = guestPronouns(d);
      return (
        "Inside the room, there's a Schedule in the side panel, so nobody's face is covered. It shows what's happening now and what's coming up next, along with the times. " +
        (joeScreen(d) ? `${guest(d)}'s part of the party is marked, along with the time ${p.he} said ${p.he}'d join.` : `When it's time, ${d.hostName} can tap "Starting now" on the next part.`)
      );
    },
    beats: [{ after: { on: "click", target: "schedule-open" }, highlight: { targets: ["schedule-sheet"] }, prompt: "Now and Up next, in order." }],
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "Everyone's here",
  },
  {
    id: "moment",
    when: (d) => d.partyKind !== "online",
    title: "The gift exchange",
    screen: { id: "room", side: (d) => (joeScreen(d) ? "guest" : "host"), place: "yulersvp.com/…/live", props: { mode: "moment" } },
    transition: { kind: "stay" },
    narration: (d) => `When ${d.hostName} starts the gift exchange, everyone on video sees a little celebration. The guests who called in by phone hear the cheering.`,
    advanceOn: { on: "event", target: "celebrated" },
    arrivedVia: "Everyone's here",
    music: "lift",
  },
  {
    id: "cook-joe",
    title: "Time to bake",
    when: (d) => d.partyKind !== "online" && (d as { recipeStory?: boolean }).recipeStory === true /* v6.21: recipes belong to the Online Party story; the Gathering story skips them */ && ((d) => joeScreen(d))(d),
    screen: { id: "room", side: "guest", place: "yulersvp.com/…/live", props: { mode: "cook" } },
    transition: { kind: "stay" },
    highlight: { targets: ["cook-step", "cook-react"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap Ready.",
    narration: (d) => `Later on, ${d.hostName} starts the baking part of the party, and the gingerbread recipe opens by itself, right beside everyone's faces. It shows one big step at a time, with the amounts clearly marked. ${guest(d)} taps Ready.`,
    advanceOn: { on: "click", target: "cook-ready" },
    arrivedVia: (d) => d.hostName + " started the baking moment",
  },
  {
    id: "cook-host",
    when: (d) => d.partyKind !== "online" && (d as { recipeStory?: boolean }).recipeStory === true /* v6.21: recipes belong to the Online Party story; the Gathering story skips them */,
    title: "Everyone ready?",
    screen: { id: "room", place: CARD + "/live", props: { mode: "cookHost" } },
    transition: { kind: "person", caption: (d) => (joeScreen(d) ? "Meanwhile, in " + d.hostName + "'s kitchen…" : "Later, " + d.hostName + " starts the baking moment…") },
    highlight: { targets: ["cook-counts", "cook-next"], sequence: true, sequenceMs: 1800 },
    prompt: "Click Next to move everyone on.",
    narration: (d) =>
      (joeScreen(d) ? "" : "The recipe opens by itself for everyone, right beside the faces. ") +
      `${d.hostName} can see on the screen who is ready. Grandma Rose is calling from her landline, so she can't tap anything. She simply says so out loud, and everyone hears her. Then ${d.hostName} moves everyone on to the next step.`,
    advanceOn: { on: "click", target: "cook-next" },
    arrivedVia: (d) => (joeScreen(d) ? guest(d) + " tapped Ready" : "The recipe opened by itself"),
  },
  {
    id: "santa",
    when: (d) => d.partyKind !== "online",
    title: "Where's Santa?",
    // v6.21 continuity: stay on the same person's view of the room (the guest's own room when the guest dropped in by video).
    screen: {
      id: "room",
      side: (d) => (joeScreen(d) ? "guest" : "host"),
      place: "yulersvp.com/…/live",
      props: { mode: "santa" },
    },
    transition: { kind: "stay" },
    highlight: { targets: ["santa-open"], pointer: true },
    prompt: "Tap Where's Santa?",
    narration: "The children ask where Santa is. With one tap on Where's Santa, a side panel shows the globe, with Santa on the far side of the world, where it's the middle of the night.",
    beats: [{ after: { on: "event", target: "santa-open" }, highlight: { targets: ["santa-panel"] }, prompt: "Everyone sees the same globe." }],
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "Everyone dropped in",
  },
  {
    id: "finish",
    when: (d) => d.partyKind !== "online",
    title: "All done",
    screen: { id: "finish" },
    transition: { kind: "page" },
    highlight: { targets: ["dashboard-link"], pointer: true },
    narration: "And that's the whole party. There are no group texts chasing people for replies, no spreadsheet of addresses, and no hunting for a video link. That's about an hour saved, and nobody was left out.",
    advanceOn: { on: "click", target: "dashboard-link" },
    arrivedVia: "Party over",
  },
];

const byId = (id: string): TourStep => {
  const s = STEPS.find((x) => x.id === id);
  if (!s) throw new Error("tour step " + id);
  return s;
};

const isOnline = (d: TourData) => d.partyKind === "online";

/* v6.24: the Online Party story is built after the game steps (see ONLINE_STORY below). */


/* ---------------- Refreshers' own steps ---------------- */


/** v6.13 "Show my recipe page as-is": photos of Grandma's card, in order, then the shared viewer. */
const PAGE_STEPS: TourStep[] = [
  {
    id: "recipe-page",
    title: "Show the recipe card as-is",
    screen: { id: "recipeAdd", place: CARD, props: { how: "page" } },
    transition: { kind: "page" },
    highlight: { targets: ["page-crumb", "recipe-how", "pick-pages"], sequence: true, sequenceMs: 1500, pointer: true },
    prompt: "Click Choose a PDF, or photos of the pages.",
    narration: (d) => `On the card page, ${d.hostName} chooses "Show my recipe page as-is", and adds two photos of Grandma's handwritten recipe card. Page two ended up first, so she moves it down.`,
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
    narration: "On party day, the same card page has the button that opens the video room.",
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
    narration: "When the baking part begins, Grandma's recipe card opens beside everyone's faces, just as she wrote it. Turn to page two, and zoom in on the method.",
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
    narration: (d) => {
      const p = guestPronouns(d);
      return `${guest(d)} sees exactly the same thing on ${p.his} screen, with the same page, the same zoom, and the same spot. ${d.hostName} turns the pages for everyone.`;
    },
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
    narration: "Grandma Rose's invitation shows the phone number to call, along with a seven-digit code for this party. Her landline is all she needs.",
    pathLabel: undefined,
    arrivedVia: "Grandma opened her invitation",
  },
  {
    ...byId("phone-dial"),
    id: "rose-dial",
    when: undefined,
    screen: { id: "phoneDial", side: "guest", place: "Landline", person: "Grandma Rose", props: { who: "Grandma Rose" } },
    transition: { kind: "window", title: "Grandma's landline" },
    narration: "She dials the number. A friendly voice asks for the party code, and if she is still looking for it, the voice kindly asks again. She enters the code, and then presses the pound key.",
    pathLabel: undefined,
    arrivedVia: "She read the number off her invitation",
  },
  {
    id: "rose-room",
    title: "Grandma is in",
    screen: { id: "room", place: CARD + "/live", props: { mode: "phoneArrive", caller: "Grandma Rose" } },
    transition: { kind: "person", caption: (d) => "Meanwhile, in the video room, " + d.hostName + " sees who's arriving…" },
    highlight: { targets: ["room-grid"] },
    narration: "On the video call, Grandma Rose appears in a small box marked as a phone call. Everyone can hear her, and she can hear everyone.",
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
    narration: (d) => `${d.hostName}'s Easter brunch card is ready for the day. Let's open the video room.`,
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
    narration: "Easter cards come with the Easter Bunny tracker. With one tap, the bunny hops across the far side of the world, carrying a basket of eggs.",
    beats: [{ after: { on: "event", target: "santa-open" }, highlight: { targets: ["santa-panel"] }, prompt: "Everyone sees the same globe." }],
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "You opened the video room",
  },
];


const HYBRID = "A Gathering, in person, with drop-in by video or phone";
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
    narration: (d) => `${d.hostName} is on her dashboard. Everyone she has ever invited is kept under Contacts, up here in the menu. Let's open it.`,
    advanceOn: { on: "click", target: "nav-contacts" },
  },
  {
    id: "groups-list",
    title: "Make a group",
    screen: GROUPS("list"),
    transition: { kind: "page" },
    highlight: { targets: ["new-group-button"], pointer: true },
    prompt: "Click New group.",
    narration: "This is her guest list. A group is a handy shortcut, like Family or Work, so she can invite everyone in it all at once. Click New group.",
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
    narration: "Every group needs a name. To save typing, there are a few suggestions, so let's pick Family.",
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
    narration: "Now tick the people who belong in Family. That's Aunt Linda, Grandma Rose, and Uncle Joe. Cousin Ben isn't in the list yet, but that's no problem. You can type in a new person right here, and they'll be saved to your contacts as well.",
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
    narration: "That makes four people. Three were already in the list, and Ben is brand new. The button tells you exactly how many people you're adding. Go ahead and make the group.",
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
    narration: "Family is made, and the list now shows who is in it. Two more people who are already in her list belong in Family too. To add people to a group, tick the box beside their names. A bar then appears with an Add to group button.",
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
    narration: "Family now has six people. Click Family to see just those six.",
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
    narration: "Inside a group, every row has a \"Remove from Family\" button. That only takes the person out of this one group. Chris stays in her guest list, and a small message offers Undo. Let's take Chris out.",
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
    narration: "Chris is out of Family, but still in her guest list. Click All to go back to everyone.",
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
    narration: (d) => `Deleting someone is a different matter, so the Delete button only appears here, on the full list, and it's shown in red. Suppose ${d.hostName} really does want to remove Cousin Ben. Click Delete, and it will ask you to confirm first.`,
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
    narration: "Cousin Ben is now gone from her contacts and from Family. For ten seconds, a small message offers Undo, in case it was a mistake. And no one who is on a party's guest list can be deleted until you take them off that list, so an invitation never changes by accident. That's how guest groups work.",
    advanceOn: { on: "continue", label: "Finish" },
    arrivedVia: "You deleted Cousin Ben",
  },
];


/** v6.22 "Gifts for the guest of honor" (refresher): the host picks Life events, then Graduation, the card asks who's graduating, and a guest sees "Gifts for Ella" and opens an idea. */
const HONOREE_STEPS: TourStep[] = [
  {
    id: "honoree-life",
    title: "What are you celebrating?",
    screen: { id: "newCard", place: "yulersvp.com/cards/new" },
    transition: { kind: "page" },
    highlight: { targets: ["occasion-group-life"], pointer: true },
    prompt: "Click Life events.",
    narration: "At the top of a new card is What are you celebrating. Life events covers birthdays, graduations, baby showers and more. She clicks Life events.",
    advanceOn: { on: "click", target: "occasion-group-life" },
    arrivedVia: "You clicked New card",
  },
  {
    id: "honoree-grad",
    title: "Pick Graduation",
    screen: { id: "newCard", place: "yulersvp.com/cards/new" },
    transition: { kind: "stay" },
    highlight: { targets: ["occasion-graduation"], pointer: true },
    prompt: "Click Graduation.",
    narration: "Life events opens right below, with each kind of party and a preview of its card. She clicks Graduation.",
    advanceOn: { on: "click", target: "occasion-graduation" },
    arrivedVia: "You opened Life events",
  },
  {
    id: "honoree-name",
    title: "Who's graduating?",
    screen: { id: "newCard", place: "yulersvp.com/cards/new" },
    transition: { kind: "stay" },
    highlight: { targets: ["[data-testid=honoree-name]", "[data-testid=honoree-gifts-setting]"], sequence: true, sequenceMs: 2600 },
    prompt: "Ella's name is filled in. Click Next.",
    narration: "Now the card asks who's graduating, and the title, greeting and designs all suit a graduation. Ella's name is already filled in. Further down, Show gift ideas is on, so her guests will see gift ideas for Ella. Nobody draws names.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "You clicked Graduation",
  },
  {
    id: "honoree-ideas",
    title: "Gifts for Ella",
    screen: { id: "honoreeInvite", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "person", caption: "A few days later, Aunt Linda opens her invitation…" },
    highlight: { targets: ["honoree-idea-keepsake"], pointer: true },
    prompt: "Tap Graduation keepsakes.",
    narration: (d) => guest(d) + " is invited. Her invitation says Congratulations, Ella, and further down is Gifts for Ella, with ideas that suit a graduation. She can pick any of them, or bring something of her own. She taps Graduation keepsakes.",
    advanceOn: { on: "click", target: "honoree-idea" },
    arrivedVia: "You filled in the card",
  },
  {
    id: "honoree-amazon",
    title: "A search for the idea",
    screen: { id: "amazonResults", side: "guest", place: "amazon.com (an example page)", props: { q: "graduation keepsake gift frame", kind: "keepsake", noLimit: true } },
    transition: { kind: "window", title: "Browser · an example results page" },
    highlight: { targets: ["add-to-cart"], pointer: true },
    prompt: "Click Add to cart.",
    narration: "That opens a search on Amazon in a new window. This is only an example page, and the real one will show real results. She adds a frame for Ella's diploma to her cart.",
    advanceOn: { on: "click", target: "add-to-cart" },
    arrivedVia: (d) => guest(d) + " tapped Graduation keepsakes",
  },
];

/** v6.23 "Play a game at your party" (Online Parties only): Jamie starts Yule Know It, Uncle Joe answers on his phone, the gold reveal, score order, the winner, and back to the party. Every line plays after its action (narrateOn). */
const GAME_HOST = (stage: string) => ({ id: "gameRoom", place: CARD + "/live", props: { stage } });
const GAME_JOE = (stage: string) => ({ id: "gameRoom", side: "guest" as const, person: "Uncle Joe", place: "yulersvp.com/invite/…/live", props: { stage } });
const GAME_STEPS: TourStep[] = [
  {
    id: "game-start",
    title: "Start a game",
    screen: GAME_HOST("room"),
    transition: { kind: "page" },
    highlight: { targets: ["game-open"], pointer: true },
    prompt: "Tap Start a game.",
    narration: GAME_LINE_START,
    narrateOn: { on: "click", target: "game-open" },
    advanceOn: { on: "auto", afterMs: 700 },
    arrivedVia: "Everyone is in the video party",
  },
  {
    id: "game-teams",
    title: "Teams, if you like",
    screen: GAME_HOST("sheet-teams"),
    transition: { kind: "stay" },
    highlight: { targets: ["[data-testid=game-options]"], pointer: true },
    prompt: "Tap Change the questions or make teams.",
    beats: [
      { after: { on: "click", target: "game-options" }, highlight: { targets: ["[data-testid=game-teams]"], pointer: true }, prompt: "Tap Teams." },
      { after: { on: "click", target: "game-teams" }, highlight: { targets: ["[data-testid=game-make-teams]"], pointer: true }, prompt: "Tap Make teams." },
    ],
    narration: "If you'd like teams, one tap splits everyone evenly. You can also just play for yourselves.",
    narrateOn: { on: "click", target: "game-make-teams" },
    advanceOn: { on: "auto", afterMs: 700 },
  },
  {
    id: "game-go",
    title: "Start for everyone",
    screen: GAME_HOST("sheet-go"),
    transition: { kind: "stay" },
    highlight: { targets: ["[data-testid=game-start]"], pointer: true },
    prompt: "Tap Start the game for everyone.",
    beats: [{ after: { on: "click", target: "game-start" } }],
    narration: "Everyone stays on video in the strip at the top, and the question fills the middle of the screen.",
    narrateOn: { on: "event", target: "game-question" },
    advanceOn: { on: "auto", afterMs: 900 },
  },
  {
    id: "game-joe",
    title: "Uncle Joe answers",
    screen: GAME_JOE("joe-question"),
    transition: { kind: "person", caption: "Meanwhile, on Uncle Joe's phone…" },
    highlight: { targets: ["[data-testid=game-tile-1]"], pointer: true },
    prompt: "Tap Norway.",
    narration: "Uncle Joe answers on his own phone. Nobody sees the right answer until the ribbon runs out, not even Jamie.",
    narrateOn: { on: "click", target: "game-tile-1" },
    advanceOn: { on: "auto", afterMs: 700 },
    arrivedVia: "Jamie started the game",
  },
  {
    id: "game-reveal",
    title: "The right answer",
    screen: GAME_JOE("joe-reveal"),
    transition: { kind: "stay" },
    beats: [{ after: { on: "event", target: "game-revealed" }, highlight: { targets: [".game-tile.is-right", "[data-player=uncle-joe] [data-testid^=game-rosette]"], sequence: true, sequenceMs: 2200 } }],
    narration: "The right answer glows gold, and everyone who got it gets a little ribbon on their video.",
    narrateOn: { on: "event", target: "game-revealed" },
    advanceOn: { on: "auto", afterMs: 900 },
  },
  {
    id: "game-standings",
    title: "Who's in the lead",
    screen: GAME_JOE("joe-standings"),
    transition: { kind: "stay" },
    beats: [{ after: { on: "event", target: "game-standings" }, highlight: { targets: ["[data-player=uncle-joe] [data-testid=game-chip]"] } }],
    narration: "Between questions, everyone lines up by score, so you can see who's in the lead.",
    narrateOn: { on: "event", target: "game-standings" },
    advanceOn: { on: "auto", afterMs: 900 },
  },
  {
    id: "game-finale",
    title: "And the winner is",
    screen: GAME_HOST("finale"),
    transition: { kind: "person", caption: "Eight minutes later…" },
    beats: [{ after: { on: "event", target: "game-winner" }, highlight: { targets: ["[data-testid=game-winner-tile]"] } }],
    narration: "The last question counts double. Then the winner fills the screen for a well-earned cheer.",
    narrateOn: { on: "event", target: "game-winner" },
    advanceOn: { on: "auto", afterMs: 900 },
    arrivedVia: "Ten questions later",
  },
  {
    id: "game-back",
    title: "Back to the party",
    screen: GAME_HOST("back"),
    transition: { kind: "stay" },
    highlight: { targets: ["[data-testid=game-back]"], pointer: true },
    prompt: "Tap Back to the party.",
    narration: "One tap brings everyone back to the party, right where you left off.",
    narrateOn: { on: "click", target: "game-back" },
    advanceOn: { on: "auto", afterMs: 1200 },
  },
];

/** v6.16 "Shop for a grab bag gift" (refresher): Aunt Linda's invitation, the silly categories, a search, an example results page, and "I've got my grab bag gift". */
/* ---------------- v6.24: the Online Party story ---------------- */

/**
 * The full Online Party tour, after the shared opening (sign in, dashboard, making the card). One guest,
 * Uncle Joe, from the group text to the gift opening, and Jamie getting ready with a co-host, a recipe, the
 * game plan and the party's teams. Every new screen is reached by a visible tap, a window switch or a
 * captioned fade. Steps reuse the Gathering's recorded lines word for word wherever the words still fit.
 */
const gameStep = (id: string): TourStep => {
  const s = GAME_STEPS.find((x) => x.id === id);
  if (!s) throw new Error("game step " + id);
  return s;
};
const on = (st: TourStep, id: string, extra: Partial<TourStep> = {}): TourStep => ({ ...st, id, when: isOnline, chapter: undefined, ...extra });
const onSanta = (d: TourData) => isOnline(d) && d.secretSanta;
const her = (d: TourData) => pronounsFor(giftRecipient(d));
const RECIPE_STEP = byId("recipe");

const ONLINE_STORY: TourStep[] = [
  {
    id: "online-created",
    chapter: "Invite",
    title: "Your Online Party page",
    when: isOnline,
    screen: { id: "onlineHost", place: CARD, props: { stage: "created" } },
    transition: { kind: "page" },
    highlight: { targets: ["copy-invite"], pointer: true },
    prompt: "Click Copy invite link.",
    narration: "Your Online Party is ready. The page starts with the join link and the start time, because that is what everyone needs. Click Copy invite link, and paste it wherever your friends will see it.",
    advanceOn: { on: "click", target: "copy-invite" },
    arrivedVia: "You created the card",
  },
  on(byId("host-chat"), "online-host-chat", { arrivedVia: "You copied the invite link" }),
  on(byId("friend-chat"), "online-friend-chat"),
  on(byId("share-confirm"), "online-share-confirm"),
  {
    id: "online-envelope",
    title: "What your guest sees",
    when: isOnline,
    screen: INVITE,
    transition: { kind: "page" },
    prompt: "Tap the envelope to open it.",
    narration: (d) => guest(d) + " arrives at " + their(d) + " own invitation, and one tap on the envelope opens it.",
    advanceOn: { on: "event", target: "envelope-opened" },
    arrivedVia: (d) => guest(d) + " confirmed " + their(d) + " email",
  },
  {
    id: "online-reply",
    title: "Your guest replies",
    when: isOnline,
    screen: { ...INVITE, props: { opened: true } },
    transition: { kind: "stay" },
    highlight: { targets: ["rsvp-choices"], pointer: true },
    prompt: "Tap I'll join online, then Send my reply.",
    narration: (d) => {
      const p = guestPronouns(d);
      return "Now " + guest(d) + " replies. " + p.He + " can join the party online, or let " + d.hostName + " know " + p.he + " can't make it. " + p.He + " " + p.v("tap") + " I'll join online.";
    },
    advanceOn: { on: "event", target: "replied" },
    arrivedVia: (d) => guest(d) + " opened " + their(d) + " invitation",
  },
  on(byId("texts"), "online-texts"),
  {
    ...byId("gift-join"),
    id: "online-gift-join",
    chapter: "Secret Santa",
    when: onSanta,
    narration: (d) => {
      const p = guestPronouns(d);
      return guest(d) + " joins the Secret Santa with one tap. " + p.He + " " + p.be + " the third to join, so now everyone can see who they're shopping for.";
    },
  },
  on(byId("address"), "online-address", { when: onSanta }),
  on(byId("wish"), "online-wish", { when: onSanta }),
  { ...byId("reveal"), id: "online-reveal", chapter: "Shopping on Amazon", when: onSanta, arrivedVia: "The names were drawn" },
  {
    id: "online-shop",
    title: "Gift ideas for your person",
    when: onSanta,
    screen: { id: "shop", side: "guest", place: "yulersvp.com/invite/…", props: { back: true } },
    transition: { kind: "stay" },
    highlight: { targets: ["[data-testid=gift-ideas-list] [data-testid=gift-idea]"], pointer: true },
    prompt: "Tap an idea to open it on Amazon.",
    narration: "When a guest in the gift exchange learns who to shop for, a clean gift view opens right away. It shows what that person asked for, then gift ideas in tidy categories, sorted by the price limit and what that person likes. Each idea opens a search on Amazon.",
    advanceOn: { on: "event", target: "open-store" },
    arrivedVia: (d) => guest(d) + " unwrapped the name",
  },
  {
    id: "online-amazon",
    title: "Amazon opens (an example page)",
    when: onSanta,
    screen: { id: "amazonExample", side: "guest", place: "amazon.com (an example page)", props: { stage: "results" } },
    transition: { kind: "window", title: "Amazon · an example page" },
    highlight: { targets: ["amazon-label", "amazon-add"], sequence: true, sequenceMs: 1800, pointer: true },
    prompt: "Tap Add to cart.",
    narration: (d) => {
      const p = guestPronouns(d);
      return guest(d) + " " + p.v("tap") + " an idea, and Amazon opens in a new window, already searching for it within the price limit. This is only an example page, and the real one shows real results. " + p.He + " " + p.v("add") + " a gift to " + p.his + " cart.";
    },
    advanceOn: { on: "event", target: "amazon-added" },
    arrivedVia: (d) => guest(d) + " tapped an idea",
  },
  {
    id: "online-checkout",
    title: "Checkout (an example page)",
    when: onSanta,
    screen: { id: "store", side: "guest", place: "amazon.com/checkout (an example page)", props: { brand: "amazon" } },
    transition: { kind: "page" },
    highlight: { targets: ["store-label", "[data-testid=copy-full_name]", "store-fields"], sequence: true, sequenceMs: 1800 },
    prompt: "Tap each Copy (or Copy all) to fill the address, then Place order.",
    narration: (d) => {
      const p = guestPronouns(d);
      return "At checkout, " + guest(d) + " " + p.v("copy") + " " + recipient(d) + "'s address from " + p.his + " invitation, one line at a time, so the gift goes straight to " + her(d).his + " door. Then " + p.he + " " + p.v("place") + " the order.";
    },
    beats: [
      { after: { on: "event", target: "filled" }, highlight: { targets: ["place-order"], pointer: true }, prompt: "Tap Place order." },
      { after: { on: "click", target: "place-order" }, prompt: "Ordered." },
    ],
    advanceOn: { on: "event", target: "ordered" },
    arrivedVia: (d) => guest(d) + " added it to the cart",
  },
  on(byId("bought"), "online-bought", { when: onSanta }),
  {
    id: "online-amazon-track",
    chapter: "Track the gift",
    title: "The gift ships",
    when: onSanta,
    screen: { id: "amazonExample", side: "guest", place: "amazon.com/your-orders (an example page)", props: { stage: "orders" } },
    transition: { kind: "person", caption: (d) => "The next day, " + guest(d) + "'s gift ships…" },
    highlight: { targets: ["amazon-track"], pointer: true },
    prompt: "Tap Track package.",
    narration: (d) => {
      const p = guestPronouns(d);
      return "The next day, the gift ships. On " + p.his + " orders page, " + guest(d) + " " + p.v("click") + " Track package, then Share tracking, and " + p.v("copy") + " the link.";
    },
    beats: [
      { after: { on: "click", target: "amazon-track" }, highlight: { targets: ["amazon-share"], pointer: true }, prompt: "Tap Share tracking." },
      { after: { on: "click", target: "amazon-share" }, highlight: { targets: ["amazon-copy"], pointer: true }, prompt: "Tap Copy link." },
    ],
    advanceOn: { on: "event", target: "tracking-copied" },
    arrivedVia: "The gift shipped",
  },
  {
    id: "online-add-tracking",
    title: "Add the tracking",
    when: onSanta,
    screen: { id: "shop", side: "guest", place: "yulersvp.com/invite/…", props: { back: true, track: true } },
    transition: { kind: "window", title: "YuleRSVP · Your invitation" },
    highlight: { targets: ["track-paste"], pointer: true },
    prompt: "Tap Paste.",
    narration: (d) => {
      const p = guestPronouns(d);
      return "Back on " + p.his + " invitation, under the gift, " + p.he + " " + p.v("paste") + " the link into Track the gift, and " + p.v("tap") + " Save tracking.";
    },
    beats: [{ after: { on: "click", target: "track-paste" }, highlight: { targets: ["track-save"], pointer: true }, prompt: "Tap Save tracking." }],
    advanceOn: { on: "event", target: "tracking-saved" },
    arrivedVia: (d) => guest(d) + " copied the tracking link",
  },
  {
    id: "online-tracking-shown",
    title: "Only the giver sees it",
    when: onSanta,
    screen: { id: "shop", side: "guest", place: "yulersvp.com/invite/…", props: { back: true, track: true } },
    transition: { kind: "stay" },
    highlight: { targets: ["[data-testid=gift-tracking-shown]", "[data-testid=gift-tracking-privacy]"], sequence: true, sequenceMs: 2200 },
    prompt: "Read who sees it. Click Next.",
    narration: (d) => {
      const p = guestPronouns(d);
      return "Now " + guest(d) + " can see where the gift is with one tap. Only " + p.he + " sees it. " + recipient(d) + " never sees tracking or who sent the gift, and " + d.hostName + " sees only how many gifts are on their way.";
    },
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: (d) => guest(d) + " saved the tracking",
  },
  {
    id: "online-host-gifts",
    chapter: "Get ready",
    title: "Gifts on their way",
    when: onSanta,
    screen: { id: "onlineHost", place: CARD, props: { stage: "gifts" } },
    transition: { kind: "person", caption: (d) => "Meanwhile, " + d.hostName + " checks on the gifts…" },
    highlight: { targets: ["gift-tracking-summary"] },
    prompt: "See the gift counts. Click Next.",
    narration: (d) => "On " + d.hostName + "'s card page, the Secret Santa shows how many gifts are bought, and how many are on their way with tracking, so nobody has to ask.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: (d) => d.hostName + " opened the card",
  },
  {
    id: "online-cohost-add",
    title: "Add a co-host",
    when: isOnline,
    screen: { id: "onlineHost", place: CARD, props: { stage: "cohost" } },
    transition: { kind: "stay" },
    highlight: { targets: ["more-details"], pointer: true },
    prompt: "Open Invitation details, countdown and settings.",
    narration: (d) => d.hostName + "'s sister Sam is going to help host. Near the bottom of the card page, " + d.hostName + " opens the settings, types Sam's email address under Co-hosts, and clicks Add and email them.",
    beats: [
      { after: { on: "click", target: "more-details" }, highlight: { targets: ["cohost-email"], pointer: true }, prompt: "Tap the email box." },
      { after: { on: "click", target: "cohost-email" }, highlight: { targets: ["cohost-add"], pointer: true }, prompt: "Click Add and email them." },
    ],
    advanceOn: { on: "event", target: "cohost-added" },
    arrivedVia: (d) => d.hostName + " looked at the gifts",
  },
  {
    id: "online-cohost-email",
    title: "The co-host's email",
    when: isOnline,
    screen: { id: "cohostMail", side: "guest", person: "Sam", place: "mail" },
    transition: { kind: "person", caption: "Meanwhile, Sam checks her email…" },
    highlight: { targets: ["cohost-mail-open"], pointer: true },
    prompt: "Open the email.",
    narration: (d) => "Meanwhile, Sam gets an email from " + d.hostName + ", asking her to help host. She taps Help host this party.",
    beats: [{ after: { on: "click", target: "cohost-mail-open" }, highlight: { targets: ["cohost-accept"], pointer: true }, prompt: "Tap Help host this party." }],
    advanceOn: { on: "click", target: "cohost-accept" },
    arrivedVia: (d) => d.hostName + " added Sam as a co-host",
  },
  {
    id: "online-cohost-join",
    title: "Sam joins in two taps",
    when: isOnline,
    screen: { id: "cohostJoin", side: "guest", person: "Sam", place: "yulersvp.com/cohost/…" },
    transition: { kind: "window", title: "YuleRSVP · Help host" },
    highlight: { targets: ["cohost-email-locked", "cohost-create"], sequence: true, sequenceMs: 1800, pointer: true },
    prompt: "Click Create my account and open the party.",
    narration: "A page opens with Sam's email address already filled in. She adds her name and a password, confirms her email with one tap, and lands right on the party page, ready to help.",
    beats: [
      { after: { on: "submit", target: "cohost-create" }, highlight: { targets: ["cohost-confirm"], pointer: true }, prompt: "Tap Confirm my email." },
      { after: { on: "click", target: "cohost-confirm" }, highlight: { targets: ["cohost-welcome"] } },
    ],
    advanceOn: { on: "event", target: "cohost-landed" },
    arrivedVia: "Sam tapped Help host this party",
  },
  {
    id: "online-prep",
    title: "What to prepare ahead",
    when: isOnline,
    screen: { id: "onlineHost", place: CARD, props: { stage: "prep" } },
    transition: { kind: "person", caption: (d) => "A week before the party, " + d.hostName + " gets ready…" },
    highlight: { targets: ["online-prep", "share-open"], sequence: true, sequenceMs: 2200, pointer: true },
    prompt: "Click Add something to share.",
    narration: (d) => "A week before the party, " + d.hostName + " looks over what to prepare ahead. Here she can share a recipe, see how teams work on the night, and plan the game. She clicks Add something to share.",
    advanceOn: { on: "click", target: "share-open" },
    arrivedVia: "Sam is helping host",
  },
  on(byId("recipe-site"), "online-recipe-site", { arrivedVia: (d: TourData) => d.hostName + " clicked Add something to share" }),
  on(RECIPE_STEP, "online-recipe-add", { beats: RECIPE_STEP.beats?.slice(0, 2), advanceOn: { on: "event", target: "recipe-loaded" } }),
  {
    id: "online-recipe-preview",
    title: "Six tidy steps",
    when: isOnline,
    screen: RECIPE_STEP.screen,
    transition: { kind: "stay" },
    highlight: { targets: ["recipe-why", "recipe-preview", "recipe-share"], sequence: true, sequenceMs: 1700, pointer: true },
    prompt: "Check it, then Share the recipe.",
    narration: (d) => "In a moment, the recipe is tidied into six short steps, with one thing in each step and the amounts and timers marked. " + d.hostName + " looks it over, and clicks Share the recipe.",
    advanceOn: { on: "event", target: "recipe-shared" },
    arrivedVia: "The recipe loaded",
  },
  {
    id: "online-game-plan",
    title: "Plan the game",
    when: isOnline,
    screen: { id: "onlineHost", place: CARD, props: { stage: "game-plan" } },
    transition: { kind: "page" },
    highlight: { targets: ["plan-game-row", "plan-game-open"], sequence: true, sequenceMs: 1800, pointer: true },
    prompt: "Click Plan the game.",
    narration: (d) => "Just below is Plan the game. The questions already match a Christmas party. " + d.hostName + " picks how hard they should be, and she can add a few questions of her own.",
    beats: [{ after: { on: "click", target: "plan-game-open" }, highlight: { targets: ["plan-level", "plan-game-save"], sequence: true, sequenceMs: 1600, pointer: true }, prompt: "Click Save the game plan." }],
    advanceOn: { on: "event", target: "game-planned" },
    arrivedVia: (d) => d.hostName + " shared the recipe",
  },
  {
    id: "online-joining",
    title: "Who's joining",
    when: isOnline,
    screen: { id: "onlineHost", place: CARD, props: { stage: "joining" } },
    transition: { kind: "stay" },
    highlight: { targets: ["guest-list"] },
    prompt: "See who's joining. Click Next.",
    narration: "Below the prep is who's joining. Replies come in here, and you can search the list or tap a number to see just those guests.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: (d) => d.hostName + " saved the game plan",
  },
  {
    id: "online-reminder",
    chapter: "Party night",
    title: "The party-day email",
    when: isOnline,
    screen: { id: "partyMail", side: "guest", place: "mail" },
    transition: { kind: "person", caption: (d) => "On the morning of the party, " + guest(d) + " checks " + their(d) + " email…" },
    highlight: { targets: ["party-mail-open"], pointer: true },
    prompt: "Open the email.",
    narration: "On the morning of the party, every guest gets a reminder email. It shows the start time, when the room opens, and one button to join.",
    beats: [{ after: { on: "click", target: "party-mail-open" }, highlight: { targets: ["email-join"], pointer: true }, prompt: "Tap Join the room." }],
    advanceOn: { on: "click", target: "email-join" },
    arrivedVia: "It's the day of the party",
  },
  {
    id: "online-guest",
    title: "A guest gets ready",
    when: isOnline,
    screen: { id: "partyDay", side: "guest", place: "yulersvp.com/invite/…", props: { online: true } },
    transition: { kind: "window", title: "YuleRSVP · Your invitation" },
    narration: "On the night, one of your guests opens the invitation. It shows the start time and a glowing button to join, and there is a simple step to test the camera and sound before the party starts.",
    highlight: { targets: ["join-party"], pointer: true },
    prompt: "Click Join the party.",
    advanceOn: { on: "click", target: "join-party" },
    arrivedVia: (d) => guest(d) + " tapped Join the room",
  },
  on(byId("lobby"), "online-lobby"),
  on(byId("room-arrive"), "online-arrive"),
  on(byId("cook-joe"), "online-cook", { transition: { kind: "stay" } }),
  {
    id: "online-teams",
    chapter: "Teams",
    title: "Make teams",
    when: isOnline,
    screen: { id: "gameRoom", place: CARD + "/live", props: { stage: "teams" } },
    transition: { kind: "person", caption: (d) => "Later, " + d.hostName + " splits everyone into teams…" },
    highlight: { targets: ["teams-open"], pointer: true },
    prompt: "Tap Teams.",
    narration: (d) => "Later, " + d.hostName + " splits everyone into teams for decorating the gingerbread. She taps Teams, then Make teams evenly, and sends each team to its own video space. Guests never have to choose.",
    beats: [
      { after: { on: "click", target: "teams-open" }, highlight: { targets: ["[data-testid=teams-make]"], pointer: true }, prompt: "Tap Make teams evenly." },
      { after: { on: "click", target: "teams-make" }, highlight: { targets: ["[data-testid=teams-grid]", "[data-testid=teams-apart]"], sequence: true, sequenceMs: 1600, pointer: true }, prompt: "Tap Send each team to its own video space." },
    ],
    advanceOn: { on: "event", target: "teams-sent" },
    arrivedVia: "Everyone baked together",
  },
  {
    id: "online-team-joe",
    title: "A team's own space",
    // Grandma Rose calls in by phone, so she stays in the main room and has no team space to show.
    when: (d) => isOnline(d) && featuredGuest(d)?.id !== "rose",
    screen: { id: "gameRoom", side: "guest", place: "yulersvp.com/invite/…/live", props: { stage: "team-joe" } },
    transition: { kind: "person", caption: (d: TourData) => "Meanwhile, in " + guest(d) + "'s team…" },
    highlight: { targets: ["team-space"] },
    narration: (d) => {
      const p = guestPronouns(d);
      return guest(d) + " lands in " + p.his + " team's own video space with just " + p.his + " teammates, and nobody else can hear them. " + p.His + " screen says the host will bring everyone back together.";
    },
    advanceOn: { on: "auto", afterMs: 700 },
    arrivedVia: (d) => d.hostName + " sent the teams off",
  },
  {
    id: "online-team-back",
    title: "Everyone back together",
    when: isOnline,
    screen: { id: "gameRoom", place: CARD + "/live", props: { stage: "team-back" } },
    transition: { kind: "person", caption: (d) => "Twenty minutes later, in " + d.hostName + "'s team…" },
    highlight: { targets: ["[data-testid=team-together]"], pointer: true },
    prompt: "Tap Bring everyone back together.",
    narration: (d) => "When the time is up, " + d.hostName + " taps Bring everyone back together, and the whole party is in one room again.",
    narrateOn: { on: "click", target: "team-together" },
    advanceOn: { on: "event", target: "teams-together" },
    waitForVoice: true,
    arrivedVia: "The teams finished decorating",
  },
  on(gameStep("game-start"), "online-game-start", { chapter: "Yule Know It", transition: { kind: "stay" }, arrivedVia: "Everyone is back together" }),
  {
    id: "online-game-teams",
    title: "The same teams",
    when: isOnline,
    screen: { id: "gameRoom", place: CARD + "/live", props: { stage: "sheet-teams" } },
    transition: { kind: "stay" },
    highlight: { targets: ["[data-testid=game-options]"], pointer: true },
    prompt: "Tap Change the questions or make teams.",
    beats: [{ after: { on: "click", target: "game-options" }, highlight: { targets: ["[data-testid=game-team-picker]"] } }],
    narration: (d) => "Yule Know It uses the same teams, so nobody has to choose again. " + d.hostName + " can still move someone if she likes.",
    narrateOn: { on: "click", target: "game-options" },
    advanceOn: { on: "auto", afterMs: 700 },
  },
  on(gameStep("game-go"), "online-game-go"),
  on(gameStep("game-joe"), "online-game-joe"),
  on(gameStep("game-reveal"), "online-game-reveal"),
  on(gameStep("game-standings"), "online-game-standings"),
  on(gameStep("game-finale"), "online-game-finale"),
  on(gameStep("game-back"), "online-game-back"),
  {
    ...byId("moment"),
    id: "online-gifts",
    chapter: "Gift opening",
    when: onSanta,
    screen: { id: "room", place: CARD + "/live", props: { mode: "moment", host: true } },
    transition: { kind: "person", caption: "After the game, the gift exchange begins…" },
    arrivedVia: "The game is over",
  },
  on(byId("finish"), "online-finish"),
];

STEPS.push(...ONLINE_STORY);

const GRAB_INVITE = { id: "grabBag", side: "guest" as const, place: "yulersvp.com/invite/…" };
const GRAB_STEPS: TourStep[] = [
  {
    id: "grab-browse",
    title: "Find a grab bag gift",
    screen: { ...GRAB_INVITE, props: { stage: "browse" } },
    transition: { kind: "page" },
    highlight: { targets: ["[data-testid=grab-categories]"], pointer: true },
    prompt: "Tap a silly category, like Gag gifts.",
    narration: "This party has a grab bag, too. Everyone brings one wrapped gift, worth around thirty dollars. Aunt Linda scrolls down to the grab bag on her invitation. The idea is to have it shipped to yourself, wrap it, and bring it to the party. Below that are six kinds of silly gift ideas, and she taps one.",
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
    narration: "That opens a search on Amazon in a new window, already limited to the card's budget, so nothing silly costs too much. This is only an example page, and the real one will show real results. She adds one to her cart.",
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
    narration: "Back on the invitation, Aunt Linda has an idea of her own. She types it into the search box. It's a gift card plunger.",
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
    narration: "The same budget limit applies to her own search. She finds a plunger that holds a gift card, has it shipped to herself, and wraps it when it arrives.",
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
    narration: "When it's wrapped and ready, Aunt Linda taps \"I've got my grab bag gift\". The host can see that she's ready, and the reminders stop.",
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
    narration: (d) => `${d.hostName} has two groups on her guest list. Family is in the grab bag and the Secret Santa. Extended family just wants to say hello. She picks Extended family, chooses "Drop in, no pressure", and applies it to the whole group.`,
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
    narration: "Here is the same invitation link, pasted into the family group text. The preview now adds one short line, saying guests can join in person or drop in by video or phone. It never shows the address, and it reads the same for everyone.",
    advanceOn: { on: "continue" },
    arrivedVia: (d) => d.hostName + " pasted the invite link",
  },
  {
    id: "gift-groups-guest",
    title: "A drop-in guest's invitation",
    screen: { id: "dropInInvite", side: "guest", place: "yulersvp.com/invite/…" },
    transition: { kind: "person", caption: "Meanwhile, Sam Patel opens the invitation…" },
    prompt: "See what Sam sees.",
    narration: "Sam is in Extended family. His invitation opens with a warm welcome, inviting him to drop in by video or phone, even if only for a few minutes. There are no gifts and no pressure, just a chance to say hello. There's no address, and no gift exchange to join.",
    advanceOn: { on: "continue" },
    arrivedVia: "Now you're seeing Sam's invitation",
  },
];

/**
 * v6.20 "Find your invitation without the link" (refresher): Aunt Linda lost the text with her link,
 * finds her invitation from the home page by her phone number (and sees the phone line), the host sees
 * each guest's email and phone on the guest list, and Sam sees "Parties you're invited to" when he signs in.
 * New lines only: nothing in the existing steps changed, so every recording made for v6.19 still matches.
 */
const FIND_STEPS: TourStep[] = [
  {
    id: "find-home",
    title: "Find your invitation",
    screen: { id: "findInvite", side: "guest", place: "yulersvp.com", person: "Aunt Linda" },
    transition: { kind: "page" },
    highlight: { targets: ["find-input", "find-submit"], pointer: true, sequence: true, sequenceMs: 1800 },
    prompt: "Tap Find my invitation.",
    narration: "Aunt Linda can't find the text with her invitation link. That's all right. She goes to the Yule R.S.V.P. home page, where a box asks if she's been invited to a party. She types the phone number her invitation was sent to, and taps \"Find my invitation\".",
    advanceOn: { on: "click", target: "find-submit" },
    arrivedVia: "Aunt Linda opened yulersvp.com",
  },
  {
    id: "find-result",
    title: "Her invitation, and the phone line",
    screen: { id: "findInvite", side: "guest", place: "yulersvp.com", person: "Aunt Linda", props: { found: true } },
    transition: { kind: "stay" },
    highlight: { targets: ["find-result", "find-open", "find-phone"], sequence: true, sequenceMs: 2200 },
    prompt: "Her invitation and the phone number are right here.",
    narration: "And there it is. She sees the name of the party, the host's full name, and the date and time. One big button opens her invitation, and just below it are the phone number to call and the seven-digit party code, so she could join by phone without the link at all.",
    advanceOn: { on: "continue" },
    arrivedVia: "She tapped Find my invitation",
  },
  {
    id: "find-host",
    title: "Which email or phone was it?",
    screen: { id: "guestContacts", place: CARD },
    transition: { kind: "person", caption: (d) => "Meanwhile, " + d.hostName + " opens the guest list…" },
    highlight: { targets: ["gc-linda"], pointer: false },
    prompt: "Each guest's email and phone are right under their name.",
    narration: "If a guest isn't sure which email or phone number the invitation went to, the host can help. On the guest list, each person's email address and phone number are shown right under their name, easy to read at a glance.",
    advanceOn: { on: "continue" },
    arrivedVia: "You opened the guest list",
  },
  {
    id: "find-account",
    title: "Parties you're invited to",
    screen: { id: "invitedParties", side: "guest", place: "yulersvp.com/dashboard", person: "Sam Patel" },
    transition: { kind: "person", caption: "Later, Sam signs in to his own account…" },
    highlight: { targets: ["invited-section", "find-phone"], sequence: true, sequenceMs: 2400 },
    prompt: "Sam sees the parties he's invited to.",
    narration: "Sam has a Yule R.S.V.P. account of his own. When he signs in, a section called \"Parties you're invited to\" shows every party where he's a guest, with his reply, his own invitation, and the phone details. He can open his invitation, but he never sees the host's controls or anyone else's details.",
    advanceOn: { on: "continue", label: "Next" },
    arrivedVia: "Sam signed in",
  },
];

/** Refreshers. Each reuses the main story's steps and screens from a ready-made state. */
/** v6.21 continuity: a short demo that starts on the host's card first shows the dashboard and the tap that opens the card. */
const LEAD_DASH: TourStep = {
  id: "lead-dashboard",
  title: "Your dashboard",
  screen: { id: "dashboard", place: "yulersvp.com/dashboard", props: { variant: "replies" } },
  highlight: { targets: ["card-link"], pointer: true },
  prompt: "Click the Christmas party card.",
  narration: (d) => `${d.hostName} is on her dashboard, where all of her cards live. Let's open the Christmas party card.`,
  advanceOn: { on: "click", target: "card-link" },
  arrivedVia: (d) => d.hostName + " signed in",
};
/* v6.21 continuity: the gift exchange short demo starts at the top of the guest's invitation, then scrolls down to the Secret Santa. */
const LEAD_INVITE: TourStep = {
  id: "lead-invite",
  title: "Your invitation",
  screen: { ...INVITE, props: { as: "santa" } },
  prompt: "Next, scroll down to the Secret Santa.",
  narration: (d) => guest(d) + " has opened the invitation and replied. Further down the same page is the Secret Santa. Let's scroll down to it.",
  advanceOn: { on: "continue", label: "Next" },
  arrivedVia: (d) => guest(d) + " opened the invitation",
};
const leadFromDash = (steps: TourStep[]): TourStep[] => [LEAD_DASH, { ...steps[0], transition: { kind: "page" }, arrivedVia: "You opened the card from the dashboard" }, ...steps.slice(1)];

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
    steps: leadFromDash(STEPS.slice(STEPS.findIndex((x) => x.id === "choose"), STEPS.findIndex((x) => x.id === "texts") + 1)),
    data: (b) => ({ guestIds: b.contacts.map((c) => c.id) }),
  },
  {
    id: "find-invitation",
    title: "Find your invitation without the link",
    kind: HYBRID,
    intro: "Aunt Linda deleted the family group text by accident, and her invitation link went with it.",
    steps: FIND_STEPS,
    data: (b) => ({ ...joeReplied(b), friendId: "linda" }),
    note: "On the home page, Invited to a party? Find your invitation. A guest types the email or phone number the invitation went to and sees only their own invitation, with Open my invitation and the phone number and party code. The host's guest list shows each guest's email and phone, and a signed-in account sees Parties you're invited to.",
  },
  {
    id: "gift-exchange",
    title: "Join the gift exchange and make a wish list",
    kind: HYBRID,
    intro: "Uncle Joe tapped the link in the family group text, replied, and joined texts.",
    steps: [LEAD_INVITE, { ...byId("gift-join"), arrivedVia: "You scrolled down to the Secret Santa" }, byId("address"), byId("wish")],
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
    steps: leadFromDash(PAGE_STEPS),
    data: (b) => ({ ...joeReplied(b), giftJoined: true, bought: true }),
    note: "Three equal ways to add a recipe (show the page as-is, tidy a link or text into steps, or type it in). This one shows the page as-is: photos in order, then the shared viewer where the host turns pages and zooms and everyone follows.",
  },
  {
    id: "moment-times",
    title: "Set times for each part of the party",
    kind: HYBRID,
    intro: (d) => d.hostName + " wants the family far away to know when each part of the party happens.",
    introSide: "host",
    steps: leadFromDash([byId("moment-times"), byId("moment-picks"), { ...byId("room-schedule"), transition: { kind: "person", caption: "Party day. The room is open…" }, arrivedVia: "You saved the times" }]),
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
    id: "gifts-for-guest-of-honor",
    title: "Gifts for the guest of honor",
    kind: "A graduation party, with gift ideas for the graduate",
    intro: (d) => d.hostName + " is throwing a graduation party for her daughter, Ella.",
    introSide: "host",
    steps: [{ ...byId("dashboard"), arrivedVia: (d) => d.hostName + " signed in" }, ...HONOREE_STEPS],
    data: (b) => ({ ...allIn(b), title: "Christmas party", greeting: "You're invited to our Christmas party!", design: "snowman", honoree: "Ella", friendId: "linda", secretSanta: false }),
    note: "The party picker's Life events section, then Graduation. The card asks Who's graduating? and shows Gifts for Ella with Show gift ideas on. The guest's invitation has Gifts for Ella: gift idea categories that each open an Amazon search (no products are named, and the search page here is an example). Nobody draws names.",
  },
  {
    id: "play-a-game",
    title: "Play a game at your party",
    kind: "Six people are on the video call",
    intro: (d) => d.hostName + " is hosting the family's online Christmas party.",
    introSide: "host",
    steps: GAME_STEPS,
    data: (b) => ({ ...allIn(b), partyKind: "online", inPerson: false, virtual: true, address: "", title: "Christmas party", secretSanta: false }),
    note: "Online Parties only. Yule Know It from the dock's Start a game: the real start sheet (Make teams), the bow countdown, Uncle Joe answering on his phone, the gold reveal with ribbons on the videos, score order, the winner, and Back to the party. Each line plays after its action.",
  },
  {
    id: "gift-groups",
    title: "Choose who joins what",
    kind: HYBRID,
    intro: (d) => d.hostName + " has two groups: Family, who she'll see in person, and Extended family, who she'd love to hear from, even for a few minutes.",
    introSide: "host",
    steps: leadFromDash(GIFT_GROUP_STEPS),
    data: (b) => ({ ...allIn(b), giftJoined: true, friendId: "sam" }),
    note: "On the card's guest list, the Who joins what bar puts a whole contact group on one choice at once. Drop in, no pressure means video or phone, no address and no gifts. The link preview adds a short, type-neutral hint and never shows the address.",
  },
  {
    id: "gathering-replies",
    title: "See replies, mark someone as coming and filter the guest list",
    kind: "A Gathering, in person, with drop-in by video or phone",
    intro: (d) => "A few days later, " + d.hostName + " opens the card to see who is coming.",
    introSide: "host",
    steps: leadFromDash(STEPS.slice(STEPS.findIndex((x) => x.id === "host-replies"), STEPS.findIndex((x) => x.id === "bring-what") + 1)),
    data: (b) => ({ ...joeReplied(b), partyKind: "gathering" }),
  },
  {
    id: "online-cooking-party",
    title: "Host an online cooking party",
    kind: "An online-only party: one start time, no moments to pick",
    intro: (d) => d.hostName + " is hosting an online cookie night for friends in three cities.",
    steps: leadFromDash(["online-prep", "online-recipe-site", "online-recipe-add", "online-recipe-preview", "online-reminder", "online-guest", "online-lobby", "online-arrive", "online-cook"].map(byId)),
    data: (b) => ({
      ...joeReplied(b),
      partyKind: "online",
      title: "Cookie night",
      inPerson: false,
      virtual: true,
      secretSanta: false,
      address: "",
    }),
  },
  {
    id: "online-party-page",
    title: "Get an Online Party ready",
    kind: "An Online Party, everyone together on screen",
    intro: (d) => d.hostName + " has just made an Online Party.",
    introSide: "host",
    steps: leadFromDash([byId("online-created"), { ...byId("online-prep"), transition: { kind: "stay" } }, ...["online-recipe-site", "online-recipe-add", "online-recipe-preview", "online-game-plan", "online-joining"].map(byId)]),
    data: (b) => ({ ...allIn(b), partyKind: "online", inPerson: false, address: "", title: "Online cookie night" }),
  },
  {
    id: "online-gift-ideas",
    title: "Shop on Amazon for your person",
    kind: "An Online Party gift exchange",
    intro: (d) => guest(d) + " has just learned who to shop for.",
    introSide: "guest",
    steps: ["online-reveal", "online-shop", "online-amazon", "online-checkout", "online-bought"].map(byId),
    data: (b) => ({ ...joeReplied(b), partyKind: "online", inPerson: false, address: "", title: "Online cookie night", giftJoined: true }),
  },
  /* v6.24 short demos for the new Online Party scenes. */
  {
    id: "online-invite",
    title: "Invite guests to an Online Party",
    kind: "An Online Party, everyone together on screen",
    intro: (d) => d.hostName + " has just made an Online Party and wants to tell the family.",
    introSide: "host",
    steps: leadFromDash(["online-created", "online-host-chat", "online-friend-chat", "online-share-confirm", "online-envelope", "online-reply", "online-texts"].map(byId)),
    data: (b) => ({ ...allIn(b), path: "link", partyKind: "online" as const, inPerson: false, virtual: true, address: "", title: "Online cookie night" }),
    note: "Copy invite link, paste it in the family group text, Uncle Joe taps it, confirms his email, opens the envelope and replies I'll join online.",
  },
  {
    id: "track-a-gift",
    title: "Track a gift you sent",
    kind: "An Online Party gift exchange",
    intro: (d) => guest(d) + " bought a gift for " + recipient(d) + " on Amazon.",
    introSide: "guest",
    steps: ["online-amazon-track", "online-add-tracking", "online-tracking-shown", "online-host-gifts"].map(byId),
    data: (b) => ({ ...joeReplied(b), partyKind: "online" as const, inPerson: false, virtual: true, address: "", title: "Online cookie night", giftJoined: true, addressConfirmed: true, bought: true, pickedIdea: "book-light" }),
    note: "The giver copies Amazon's Share tracking link and saves it on their own invitation. Only the giver sees it. The person getting the gift sees nothing, and the host sees only counts.",
  },
  {
    id: "add-a-co-host",
    title: "Add a co-host",
    kind: "An Online Party, everyone together on screen",
    intro: (d) => d.hostName + " would like some help hosting.",
    introSide: "host",
    steps: leadFromDash(["online-cohost-add", "online-cohost-email", "online-cohost-join"].map(byId)),
    data: (b) => ({ ...joeReplied(b), partyKind: "online" as const, inPerson: false, virtual: true, address: "", title: "Online cookie night" }),
    note: "The co-host gets an email with one button. The page that opens has their email filled in and locked. New to YuleRSVP, they add a name and a password, confirm their email and land on the party.",
  },
  {
    id: "easter-bunny",
    title: "Track the Easter Bunny at an Easter party",
    kind: "An Easter party, with a video call for family far away",
    intro: (d) => d.hostName + " is hosting Easter brunch, with the grandkids joining on video.",
    steps: leadFromDash(EASTER_STEPS),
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
