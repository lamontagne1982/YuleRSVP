import { designLabel } from "@/lib/occasions";
import { chosenGuests, nextPartyDate, shortName } from "@/lib/tour/helpers";
import type { TourDefinition } from "@/lib/tour/types";

/**
 * Tour: "Send an invitation" (/tour/send-an-invitation).
 *
 * Each step is self-contained. To change a spoken line, edit `narration`.
 * To change what's ringed, edit `highlight.targets` (the data-tour ids on the screen).
 * Screens live in components/tour/screens/ (the `screen.id` names one).
 */
export const sendAnInvitation: TourDefinition = {
  slug: "send-an-invitation",
  title: "Send an invitation",
  summary: "Make a card, send it to a few people, and watch the replies come in. Try it yourself, nothing is sent.",
  length: "About 2 minutes",
  art: "snowman",

  initialData: (now) => ({
    email: "jamie@example.com",
    design: "snowman",
    title: "Holiday Party",
    place: "Our house, 12 Maple Lane, Springfield",
    date: nextPartyDate(now),
    time: "18:00",
    greeting: "Join us for a cozy evening of good food, carols and holiday cheer!",
    notes: "Ugly sweaters welcome.",
    contacts: [
      { id: "maya", name: "Maya Chen", email: "maya@example.com" },
      { id: "joe", name: "Uncle Joe", email: "joe@example.com" },
      { id: "rose", name: "Grandma Rose", email: "rose@example.com" },
      { id: "linda", name: "Aunt Linda", email: "linda@example.com" },
      { id: "sam", name: "Sam Patel", email: "sam@example.com" },
      { id: "chris", name: "Chris Rivera", email: "chris@example.com" },
    ],
    guestIds: [],
    reply: "pending",
    replyNote: "Can't wait! I'll bring cookies.",
  }),

  steps: [
    {
      id: "start",
      title: "Start",
      screen: { id: "home", url: "yulersvp.com" },
      highlight: { targets: ["log-in"], pointer: true },
      narration: "Welcome to Yule R.S.V.P. Click log in to get started.",
      advanceOn: { on: "click", target: "log-in" },
      arrivedVia: "You opened YuleRSVP",
    },
    {
      id: "login",
      title: "Log in",
      screen: { id: "login", url: "yulersvp.com/login" },
      highlight: { targets: ["email"], pointer: true },
      prompt: "Type your email, then click the button.",
      narration: "Check your email and click the link. You will land on your dashboard.",
      // This line plays after they send the form, not when the screen opens.
      narrateOn: { on: "submit", target: "login" },
      beats: [
        {
          after: { on: "submit", target: "login" },
          highlight: { targets: ["email-link"], pointer: true },
          prompt: "Your sign-in email arrived. Click the link in it.",
        },
      ],
      advanceOn: { on: "click", target: "email-link" },
      arrivedVia: "You clicked Log in",
    },
    {
      id: "dashboard",
      title: "Your dashboard",
      screen: { id: "dashboard", url: "yulersvp.com/dashboard" },
      highlight: { targets: ["new-card"], pointer: true },
      narration: "Here is your dashboard. Click new card to make your first invitation.",
      advanceOn: { on: "click", target: "new-card" },
      arrivedVia: "You clicked the link in your email",
    },
    {
      id: "design",
      title: "Pick a design",
      screen: { id: "design", url: "yulersvp.com/cards/new" },
      highlight: { targets: ["design-snowman", "design-christmas_tree"] },
      narration: "Pick a design. Click the one you like.",
      advanceOn: { on: "click", target: "design-picked" },
      arrivedVia: "You clicked New card",
    },
    {
      id: "details",
      title: "Party details",
      screen: { id: "details", url: "yulersvp.com/cards/new" },
      highlight: { targets: ["place", "date", "time", "greeting", "details-continue"], sequence: true },
      prompt: "Fill these in, then continue.",
      narration: "Add the place, the day, and a short greeting. The extra notes are optional.",
      advanceOn: { on: "submit", target: "details" },
      arrivedVia: (d) => `You picked the ${designLabel(d.design)}`,
    },
    {
      id: "guests",
      title: "Choose guests",
      // "Family" is a one-tap quick add, like the real group chips.
      screen: { id: "guests", url: "yulersvp.com/cards/new", props: { quickAdd: { label: "Family", ids: ["maya", "joe", "rose"] } } },
      highlight: { targets: ["add-people"], pointer: true },
      prompt: "Select a few, then continue.",
      narration: "Choose who gets this card. Check the names you want.",
      beats: [
        {
          after: { on: "click", target: "add-people" },
          highlight: { targets: ["contact-boxes", "guests-continue"] },
          prompt: "Select a few, then continue.",
        },
      ],
      advanceOn: { on: "submit", target: "guests" },
      arrivedVia: "You added the party details",
    },
    {
      id: "preview",
      title: "Preview and send",
      screen: { id: "preview", url: "yulersvp.com/cards/new" },
      highlight: { targets: ["send"], pointer: true },
      narration: "This is what they will see. Click send when you are ready.",
      advanceOn: { on: "click", target: "send" },
      arrivedVia: (d) => {
        const n = chosenGuests(d).length;
        return `You chose ${n} ${n === 1 ? "guest" : "guests"}`;
      },
    },
    {
      id: "guest-view",
      title: "What your guest sees",
      screen: { id: "guestInvite", side: "guest", url: "yulersvp.com/invite/…", frame: "phone" },
      highlight: { targets: ["envelope"], pointer: true },
      prompt: "Tap the envelope to open it.",
      narration: "This is what your guest sees. They can accept, decline, or say maybe, and add a note.",
      beats: [
        {
          after: { on: "event", target: "envelope-opened" },
          highlight: { targets: ["rsvp-choices", "rsvp-send"] },
          prompt: "Pick a reply, add a note if you like, then send it.",
        },
      ],
      advanceOn: { on: "submit", target: "rsvp" },
      arrivedVia: (d) => {
        const first = chosenGuests(d)[0];
        return first ? `You sent it to ${shortName(first.name)}` : "You clicked Send";
      },
    },
    {
      id: "responses",
      title: "Replies come in",
      screen: { id: "responses", url: "yulersvp.com/cards/holiday-party" },
      highlight: { targets: ["guest-list"] },
      narration: "You can see who said yes, who said no, and who is still deciding. They can change their answer anytime.",
      advanceOn: { on: "continue", label: "Finish" },
      arrivedVia: "Back on your card page",
    },
    {
      id: "finish",
      title: "All done",
      screen: { id: "finish", frame: "none" },
      highlight: { targets: ["dashboard-link"], pointer: true },
      narration: "That is the whole flow. Easy enough that anyone can do it.",
      advanceOn: { on: "click", target: "dashboard-link" },
      arrivedVia: "You finished the tour",
    },
  ],

  epilogue: { id: "dashboard", url: "yulersvp.com/dashboard", props: { afterTour: true } },
};
