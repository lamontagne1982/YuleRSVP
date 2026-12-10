import { defaultJoinBy } from "@/lib/gift-v2";
import { designLabel } from "@/lib/occasions";
import {
  chosenGuests,
  featuredGuest,
  giftRecipient,
  nextPartyDate,
  shortName,
} from "@/lib/tour/helpers";
import type { TourData, TourDefinition } from "@/lib/tour/types";

/** "Aunt Linda" (or whoever we follow to the guest's side). */
const guest = (d: TourData) => {
  const g = featuredGuest(d);
  return g ? shortName(g.name) : "Your guest";
};

/** "her" / "his" for the example contacts (they're all named, so this reads naturally). */
const their = (d: TourData) =>
  ["joe", "chris", "sam"].includes(featuredGuest(d)?.id ?? "") ? "his" : "her";

/**
 * Tour: "Send an invitation" (/tour/send-an-invitation).
 *
 * The real path, start to finish: Sign in, Dashboard, New card (one long form),
 * Create card, the card page's Send invites, the guest's email and invitation,
 * then back to the organizer's dashboard and the card's replies.
 *
 * Each step is self-contained. To change a spoken line, edit `narration`.
 * To change what's ringed, edit `highlight.targets` (a data-tour id or a CSS selector).
 * Screens live in components/tour/screens/ (the `screen.id` names one).
 */
/** The Secret Santa join-by date the real form suggests (14 days before a mixed party, never before today + 2). */
function withJoinBy(now: Date, d: TourData): TourData {
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
  return { ...d, joinBy: d.joinBy || defaultJoinBy(d.date, "mixed", today) };
}

/** The guest's invitation, reached by email (a new window) or the group-chat link (same tab). */
const guestView = (via: "email" | "link") => ({
  id: "guest-view-" + via,
  title: "What your guest sees",
  when: (d: TourData) =>
    via === "link" ? d.path === "link" : d.path !== "link",
  screen: {
    id: "guestInvite",
    side: "guest" as const,
    place: "yulersvp.com/invite/…",
  },
  transition:
    via === "link"
      ? { kind: "page" as const }
      : { kind: "window" as const, title: "YuleRSVP · Your invitation" },
  highlight: { targets: [".env-hit"], pointer: true },
  prompt: "Tap the envelope to open it.",
  narration: (d: TourData) =>
    via === "link"
      ? `That's it. ${guest(d)} lands on ${their(d)} own invitation, ready to reply.`
      : "This is what your guest sees. They can come in person, join online, or say they can't make it, and add a note.",
  beats: [
    {
      after: { on: "event" as const, target: "envelope-opened" },
      highlight: { targets: ["rsvp-choices", "rsvp-send"] },
      prompt: "Pick a reply, add a note if you like, then send it.",
    },
    { after: { on: "submit" as const, target: "rsvp" }, prompt: "Reply sent." },
  ],
  advanceOn: { on: "event" as const, target: "replied" },
  arrivedVia: (d: TourData) =>
    via === "link"
      ? `${guest(d)} confirmed ${their(d)} email`
      : `${guest(d)} clicked Open your invitation`,
});

export const sendAnInvitation: TourDefinition = {
  slug: "send-an-invitation",
  title: "Send an invitation",
  summary:
    "Make a card, send it by email or share one link in a group chat, run the Secret Santa, and watch the replies come in. Try it yourself, nothing is sent.",
  length: "About 4 minutes",
  art: "snowman",

  initialData: (now) =>
    withJoinBy(now, {
      email: "jamie@example.com",
      password: "holly-jolly-2026",
      hostName: "Jamie",
      design: "snowman",
      title: "Christmas party",
      greeting:
        "Join us for a cozy evening of good food, carols and holiday cheer!",
      date: nextPartyDate(now),
      time: "18:00",
      endTime: "",
      timezone: "",
      inPerson: true,
      // Lets the guest choose Coming in person, Joining online or Can't make it.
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
      replyNote: "Can't wait! I'll bring cookies.",
      // Chosen on the card page: "email" or "link" (a group chat).
      path: "",
      friendId: "joe",
      chatName: "Family",
      secretSanta: true,
      budget: "30",
      joinBy: "",
      giftJoined: false,
      drawn: false,
      giftRecipientId: "maya",
      // Typed by Maya herself on her invitation; only her Secret Santa sees it.
      recipientAddress: [
        "Maya Chen",
        "48 Alder Street, Apt 3",
        "Portland, OR 97214",
      ].join("\n"),
      wishIds: [],
    }),

  steps: [
    {
      id: "start",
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
      highlight: {
        targets: ["identifier", "#tour-password", "sign-in-submit"],
        sequence: true,
        sequenceMs: 1300,
      },
      prompt: "Your email and password are filled in. Click Sign in.",
      narration: "Type your email and password, then click sign in.",
      advanceOn: { on: "submit", target: "sign-in" },
      arrivedVia: "You clicked Sign in",
    },
    {
      id: "dashboard",
      title: "Your dashboard",
      screen: {
        id: "dashboard",
        place: "yulersvp.com/dashboard",
        props: { variant: "new" },
      },
      transition: { kind: "page" },
      highlight: { targets: ["new-card"], pointer: true },
      prompt: "Click New card.",
      narration:
        "Here is your dashboard. Click new card to make your first invitation.",
      advanceOn: { on: "click", target: "new-card" },
      arrivedVia: "You signed in",
    },
    {
      id: "design",
      title: "Pick a design",
      screen: { id: "newCard", place: "yulersvp.com/cards/new" },
      transition: { kind: "page" },
      highlight: {
        targets: [
          "label:has(> input[name=design][value=snowman])",
          "label:has(> input[name=design][value=christmas_tree])",
        ],
      },
      prompt: "Click a design you like.",
      narration: "Pick a design. Click the one you like.",
      advanceOn: { on: "event", target: "design-picked" },
      arrivedVia: "You clicked New card",
    },
    {
      id: "details",
      title: "When and where",
      // Same long form, further down: the page scrolls to the next section.
      screen: { id: "newCard", place: "yulersvp.com/cards/new" },
      transition: { kind: "stay" },
      highlight: {
        targets: [
          "textarea[name=greeting]",
          "input[name=party_date]",
          "input[name=party_time]",
          "textarea[name=party_address]",
          "textarea[name=special_instructions]",
        ],
        sequence: true,
      },
      prompt: "Change anything you like, then click Next.",
      narration:
        "Add a greeting, the date and time, and the address. Special instructions are optional.",
      advanceOn: { on: "continue", label: "Next" },
      arrivedVia: (d) => `You picked the ${designLabel(d.design)}`,
    },
    {
      id: "gift",
      title: "Secret Santa",
      when: (d) => d.secretSanta,
      screen: { id: "newCard", place: "yulersvp.com/cards/new" },
      transition: { kind: "stay" },
      highlight: {
        targets: [
          "label:has(input[name=gift_secret_santa])",
          "input[name=gift_budget]",
          "#gift-settings",
        ],
        sequence: true,
        sequenceMs: 1600,
      },
      prompt:
        "Secret Santa is on with a $30 limit. Change anything, then click Next.",
      narration:
        "Add a Secret Santa if you like. Set a spending limit and a join-by date, and names are drawn for you.",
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
      narration:
        "Choose who gets this card. Check the names you want, then click create card.",
      beats: [
        {
          after: { on: "click", target: "quick-add" },
          highlight: {
            targets: [
              "div:has(> ul input[name=contact_ids])",
              "form button[type=submit]",
            ],
          },
          prompt: "Check anyone else you want, then click Create card.",
        },
      ],
      advanceOn: { on: "submit", target: "create-card" },
      arrivedVia: "You filled in the details",
    },
    {
      id: "choose",
      title: "Two ways to invite",
      screen: {
        id: "cardPage",
        place: "yulersvp.com/cards/christmas-party",
        props: { variant: "created" },
      },
      transition: { kind: "page" },
      highlight: {
        targets: ["next-step-send", "copy-link"],
        sequence: true,
        sequenceMs: 1800,
      },
      prompt: "How do you want to invite people?",
      narration:
        "Your card is ready. Send it by email, or share one link in a group chat.",
      advanceOn: {
        on: "choice",
        options: [
          { label: "Send by email", icon: "mail", set: { path: "email" } },
          {
            label: "Share a link in a group chat",
            icon: "link",
            set: { path: "link" },
          },
        ],
      },
      arrivedVia: (d) => {
        const n = chosenGuests(d).length;
        return `You created the card with ${n} ${n === 1 ? "guest" : "guests"}`;
      },
    },
    {
      id: "send",
      title: "Send the invitations",
      when: (d) => d.path !== "link",
      screen: {
        id: "cardPage",
        place: "yulersvp.com/cards/christmas-party",
        props: { variant: "created" },
      },
      transition: { kind: "stay" },
      highlight: { targets: ["next-step-send"], pointer: true },
      prompt: "Click Send invites.",
      narration: "Click send invites, then confirm.",
      beats: [
        {
          after: { on: "click", target: "next-step-send" },
          highlight: { targets: ["send-all"], pointer: true },
          prompt: "Click Send invites to all.",
        },
        {
          after: { on: "click", target: "send-all" },
          highlight: { targets: ["confirm-send"], pointer: true },
          prompt: "Check who gets it, then confirm.",
        },
        {
          after: { on: "click", target: "confirm-send" },
          prompt: "Sent. Each guest gets their own private link.",
        },
      ],
      advanceOn: { on: "event", target: "sent" },
      arrivedVia: "You chose Send by email",
    },
    {
      id: "guest-email",
      title: "Your guest's inbox",
      when: (d) => d.path !== "link",
      screen: { id: "mail", side: "guest", place: "mail" },
      transition: {
        kind: "person",
        caption: (d) => `Meanwhile, ${guest(d)} checks ${their(d)} email…`,
      },
      highlight: { targets: ["mail-new"], pointer: true },
      prompt: "Open the new email.",
      narration: (d) =>
        `Meanwhile, ${guest(d)} gets your invitation and opens the email.`,
      beats: [
        {
          after: { on: "click", target: "mail-new" },
          highlight: {
            targets: ["email-frame >> [data-tour=open-invitation]"],
            pointer: true,
          },
          prompt: "Click Open your invitation.",
        },
      ],
      advanceOn: { on: "click", target: "open-invitation" },
      arrivedVia: (d) => `Now you're seeing ${guest(d)}'s screen`,
    },
    {
      id: "copy-link",
      title: "Copy the invite link",
      when: (d) => d.path === "link",
      screen: {
        id: "cardPage",
        place: "yulersvp.com/cards/christmas-party",
        props: { variant: "created" },
      },
      transition: { kind: "stay" },
      highlight: { targets: ["copy-link"], pointer: true },
      prompt: "Click Copy invite link.",
      narration: "One link works for the whole group. Copy it.",
      advanceOn: { on: "click", target: "copy-link" },
      arrivedVia: "You chose Share a link in a group chat",
    },
    {
      id: "host-chat",
      title: "Paste it in the group chat",
      when: (d) => d.path === "link",
      screen: { id: "messages", place: "Messages", props: { as: "host" } },
      transition: { kind: "window", title: (d) => `Messages · ${d.chatName}` },
      highlight: { targets: ["chat-input"], pointer: true },
      prompt: "Tap the message box.",
      narration: (d) =>
        `On your phone, open the ${d.chatName.toLowerCase()} group chat, paste the link, and send it.`,
      beats: [
        {
          after: { on: "click", target: "chat-input" },
          highlight: { targets: ["paste"], pointer: true },
          prompt: "Tap Paste.",
        },
        {
          after: { on: "click", target: "paste" },
          highlight: { targets: ["chat-send"], pointer: true },
          prompt: "Send it.",
        },
        {
          after: { on: "click", target: "chat-send" },
          prompt: "Sent to the whole group.",
        },
      ],
      advanceOn: { on: "event", target: "chat-sent" },
      arrivedVia: "You copied the invite link",
    },
    {
      id: "friend-chat",
      title: "Your friend taps the link",
      when: (d) => d.path === "link",
      screen: {
        id: "messages",
        side: "guest",
        place: "Messages",
        props: { as: "friend" },
      },
      transition: {
        kind: "person",
        caption: (d) =>
          `Meanwhile, ${guest(d)} sees it in the ${d.chatName.toLowerCase()} chat…`,
      },
      highlight: { targets: ["open-link"], pointer: true },
      prompt: "Tap the invitation.",
      narration: (d) =>
        `Meanwhile, ${guest(d)} sees it in the group chat, and taps it.`,
      advanceOn: { on: "click", target: "open-link" },
      arrivedVia: (d) => `Now you're seeing ${guest(d)}'s phone`,
    },
    {
      id: "share-confirm",
      title: "One quick check",
      when: (d) => d.path === "link",
      screen: {
        id: "shareConfirm",
        side: "guest",
        place: "yulersvp.com/i/Hx7Kq2Pm",
      },
      transition: { kind: "window", title: (d) => `${d.hostName} invited you` },
      highlight: {
        targets: ["share-value", "share-continue"],
        sequence: true,
        sequenceMs: 1400,
      },
      prompt: "The email is filled in. Click Continue.",
      narration:
        "They confirm their email or phone, so only people on your list get in.",
      advanceOn: { on: "submit", target: "share-confirm" },
      arrivedVia: (d) => `${guest(d)} tapped the link`,
    },
    guestView("email"),
    guestView("link"),
    {
      id: "gift-join",
      title: "Join the Secret Santa",
      when: (d) => d.secretSanta,
      screen: {
        id: "guestInvite",
        side: "guest",
        place: "yulersvp.com/invite/…",
      },
      transition: { kind: "stay" },
      highlight: { targets: ["gift-join"], pointer: true },
      prompt: "Click Join the Secret Santa.",
      narration:
        "Joining the Secret Santa is one tap. No awkward wait: they see their person the moment names are drawn.",
      advanceOn: { on: "event", target: "gift-joined" },
      arrivedVia: (d) => `${guest(d)} sent ${their(d)} reply`,
    },
    {
      id: "wish",
      title: "A wish list, if they like",
      when: (d) => d.secretSanta,
      screen: {
        id: "guestInvite",
        side: "guest",
        place: "yulersvp.com/invite/…",
      },
      transition: { kind: "stay" },
      highlight: {
        targets: [
          "[data-testid=wish-chips] [data-testid=budget-pill]",
          "[data-testid=gift-row]",
          "[data-testid=gift-browse-all]",
        ],
        sequence: true,
        sequenceMs: 1700,
      },
      prompt:
        "Optional: open See all gift ideas, pick a price, add one. Or just click Next.",
      narration:
        "A wish list is optional. Gift ideas sort by price, with the budget right there. Add a few, or skip it.",
      advanceOn: { on: "continue", label: "Next" },
      arrivedVia: (d) => `${guest(d)} joined the Secret Santa`,
    },
    {
      id: "back-home",
      title: "Replies come in",
      screen: {
        id: "dashboard",
        place: "yulersvp.com/dashboard",
        props: { variant: "replies" },
      },
      transition: {
        kind: "person",
        caption: (d) => `Later, back at ${d.hostName}'s laptop…`,
      },
      highlight: { targets: ["card-link"], pointer: true },
      prompt: "Click your card.",
      narration:
        "Back on your dashboard, replies are coming in. Click your card to see them.",
      advanceOn: { on: "click", target: "card-link" },
      arrivedVia: "You opened your dashboard",
    },
    {
      id: "responses",
      title: "Who's coming",
      screen: {
        id: "cardPage",
        place: "yulersvp.com/cards/christmas-party",
        props: { variant: "replies" },
      },
      transition: { kind: "page" },
      highlight: {
        targets: ["replies-summary", "guest-list"],
        sequence: true,
        sequenceMs: 2600,
      },
      narration:
        "Here you can see who's coming, who can't, and who hasn't answered yet. Guests can change their answer any time.",
      advanceOn: { on: "continue", label: "Next" },
      arrivedVia: (d) => `You clicked ${d.title}`,
    },
    {
      id: "draw",
      title: "Draw names",
      when: (d) => d.secretSanta,
      screen: {
        id: "cardPage",
        place: "yulersvp.com/cards/christmas-party",
        props: { variant: "replies" },
      },
      transition: { kind: "stay" },
      highlight: { targets: ["draw-names"], pointer: true },
      prompt: "Click Draw names now.",
      narration:
        "Draw names whenever you're ready. Everyone sees their person right away, and anyone who joins later is matched on the spot.",
      beats: [
        {
          after: { on: "click", target: "draw-names" },
          highlight: { targets: ["draw-ok"], pointer: true },
          prompt: "Click OK.",
        },
        {
          after: { on: "click", target: "draw-ok" },
          highlight: { targets: ["drawn-note"] },
          prompt: "Names are drawn. Nobody waits.",
        },
      ],
      advanceOn: { on: "event", target: "drawn" },
      arrivedVia: "You saw who's coming",
    },
    {
      id: "santa",
      title: "Who am I shopping for?",
      when: (d) => d.secretSanta,
      screen: {
        id: "guestInvite",
        side: "guest",
        place: "yulersvp.com/invite/…",
        props: { as: "santa" },
      },
      transition: {
        kind: "person",
        caption: (d) =>
          `A moment later, ${guest(d)} checks ${their(d)} invitation…`,
      },
      highlight: { targets: ["unwrap"], pointer: true },
      prompt: "Tap the gift to unwrap it.",
      narration: (d) =>
        `A moment later, ${guest(d)} unwraps who ${their(d) === "his" ? "he's" : "she's"} shopping for.`,
      advanceOn: { on: "event", target: "revealed" },
      arrivedVia: "You drew names",
    },
    {
      id: "address",
      title: "Where to send it",
      when: (d) => d.secretSanta,
      screen: {
        id: "guestInvite",
        side: "guest",
        place: "yulersvp.com/invite/…",
        props: { as: "santa" },
      },
      transition: { kind: "stay" },
      highlight: {
        targets: ["ship-to", "santa-wishes"],
        sequence: true,
        sequenceMs: 2600,
      },
      prompt: "Copy the address if you like, then click Finish.",
      narration: (d) => {
        const r = giftRecipient(d);
        const n = r ? shortName(r.name) : "Maya";
        return `${n} is joining online, so she added a mailing address. Only her Secret Santa sees it, right next to her wish list.`;
      },
      advanceOn: { on: "continue", label: "Finish" },
      arrivedVia: (d) => {
        const r = giftRecipient(d);
        return `${guest(d)} unwrapped ${r ? shortName(r.name) : "a name"}`;
      },
    },
    {
      id: "finish",
      title: "All done",
      screen: { id: "finish" },
      transition: { kind: "page" },
      highlight: { targets: ["dashboard-link"], pointer: true },
      narration: "That is the whole flow. Easy enough that anyone can do it.",
      advanceOn: { on: "click", target: "dashboard-link" },
      arrivedVia: "You finished the tour",
    },
  ],

  epilogue: {
    id: "dashboard",
    place: "yulersvp.com/dashboard",
    props: { variant: "epilogue" },
  },
};
