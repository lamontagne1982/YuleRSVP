import { designLabel } from "@/lib/occasions";
import {
  chosenGuests,
  featuredGuest,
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
export const sendAnInvitation: TourDefinition = {
  slug: "send-an-invitation",
  title: "Send an invitation",
  summary:
    "Make a card, send it to a few people, and watch the replies come in. Try it yourself, nothing is sent.",
  length: "About 3 minutes",
  art: "snowman",

  initialData: (now) => ({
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
      id: "send",
      title: "Send the invitations",
      screen: {
        id: "cardPage",
        place: "yulersvp.com/cards/christmas-party",
        props: { variant: "created" },
      },
      transition: { kind: "page" },
      highlight: { targets: ["next-step-send"], pointer: true },
      prompt: "Click Send invites.",
      narration: "Your card is ready. Click send invites, then confirm.",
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
      arrivedVia: (d) => {
        const n = chosenGuests(d).length;
        return `You created the card with ${n} ${n === 1 ? "guest" : "guests"}`;
      },
    },
    {
      id: "guest-email",
      title: "Your guest's inbox",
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
      id: "guest-view",
      title: "What your guest sees",
      screen: {
        id: "guestInvite",
        side: "guest",
        place: "yulersvp.com/invite/…",
      },
      transition: { kind: "window", title: "YuleRSVP · Your invitation" },
      highlight: { targets: [".env-hit"], pointer: true },
      prompt: "Tap the envelope to open it.",
      narration:
        "This is what your guest sees. They can come in person, join online, or say they can't make it, and add a note.",
      beats: [
        {
          after: { on: "event", target: "envelope-opened" },
          highlight: { targets: ["rsvp-choices", "rsvp-send"] },
          prompt: "Pick a reply, add a note if you like, then send it.",
        },
        { after: { on: "submit", target: "rsvp" }, prompt: "Reply sent." },
      ],
      advanceOn: { on: "event", target: "replied" },
      arrivedVia: (d) => `${guest(d)} clicked Open your invitation`,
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
      advanceOn: { on: "continue", label: "Finish" },
      arrivedVia: (d) => `You clicked ${d.title}`,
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
