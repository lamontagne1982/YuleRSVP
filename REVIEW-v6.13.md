# YuleRSVP v6.13: review notes

## Slogan options
1. "Invite. Gift. Gather. Free for every guest, no app needed."
2. "Together, even when apart."
3. "From RSVP to Secret Santa to the party itself. One link."
4. "One link brings the whole family together."
5. "Every invitation, every gift, every face. No app, no account."

**Picked:** "Invite. Gift. Gather." as the headline, with the sub-line "Free for guests. No app, no account. Together, even
when apart." It's three words that follow the product in order (the card, Secret Santa, the party), short enough for a
2-second card, and the sub-line brings in the best parts of 2 and 5.

## Decisions
- No migration 016 (occasion is code-only; photo pages become a PDF in the browser and use the existing upload).
- Dial-in was already built (6.10/6.12); the tour now shows it using the real IVR wording.
- The Easter Bunny is tied to the Easter occasion. There is no host toggle to add a tracker to other occasions (left out on purpose to keep the card form simple).
- Recipe "as-is" choice: page, zoom and scroll sync through the same LiveKit "shared" data topic ("page" op now carries zoom/x/y).
  A late joiner receives the current view.
