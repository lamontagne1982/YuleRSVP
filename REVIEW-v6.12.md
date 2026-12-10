# YuleRSVP v6.12: review of the tour and the related pages

I wrote this before building. I walked the v6.11 tour (main story, both forks, all 8 refreshers) step by step against the real pages.
Constraints for this round: the 4 registered texts stay as they are and no new texts are added (Daniel, 9:19). Automatic reminders go by email. Group texts come from the host's own phone.

## 1. What the v6.11 tour does today (step by step)

| # | Chapter | Step | What happens | Problem |
|---|---|---|---|---|
| 1-3 | Make the card | start, sign-in, dashboard | home > sign in > dashboard > New card | OK. The dashboard is the landmark we reuse later |
| 4-7 | | design, details, gift, guests | form walk, Create card | OK |
| 8 | Invite | **choose** (fork 1) | Options "Share a link in a group chat" / "Send by email". Narration: "both end up in the same place" | **The two options sound the same.** Picking one only sets data. The viewer then has to click again (Copy link, or Send invites > Send to all > Confirm). That is 1-3 extra clicks before anything diverges |
| 9e | | send | 3 beats: Send invites, Send to all, Confirm | Two of those clicks only repeat the choice |
| 9l | | copy-link | Click Copy link | Repeats the choice |
| 10-13 | | host-chat, friend-chat, share-confirm / guest-email | Each path shows its own way in | OK. This is where the paths really differ |
| 14 | | guest-view | Open the envelope | Rejoin. Nothing says "both paths meet here" |
| 15 | | **joe-reply** (fork 2) | Online / in person | The choice only selects. **reply-send** is a second click |
| 16 | | reply-send | Send | Extra click |
| — | | (missing) | | **The text opt-in is never shown**, though it sits right under the reply on the real page |
| 17-19 | Secret Santa | gift-join, address, wish | The wish list shows **6 hard-coded ideas**, with no filters | The real catalog has 51 ideas with price bands, departments and recipients. The tour hides it |
| 20-24 | Shopping | reveal, shop-list, open-store, store, bought | Maya's 4 wishes, price chips | **Only 3-4 options.** shop-list and open-store are 2 steps for one idea. No "see more" |
| 25 | Check in | **check-in** | A person switch straight onto a card page scrolled to "4 of 9 still need to buy a gift" | **The viewer can't tell how they got there**: no nav, no page title, no card. The narration promises "by text for anyone who said texts are OK", which was **never live** (shopSms wasn't registered, so sendSms refused it) |
| 26-27 | | own, own-invite | The host's own invitation, in a new window | Same orientation problem, and a window for one sentence |
| 28-35 | Party day | party-host … cook-host | | **Narration is cut off** at room-arrive, moment and room-arrive-here (screen timers fire "arrived" or "celebrated" at about 5.6 s whatever the speech). **Where's Santa** is a flat placeholder panel with no Earth or sleigh, and it looks empty. **The recipe appears from nowhere** |
| 36 | | finish | | OK |

Refreshers: create-card, invite, gift-exchange, shop, check-in, video-party, cook-together and online-cooking-party.
They reuse the same steps, so they inherit every issue above. cook-together does have a paste/PDF recipe step, but no web link and no clean-up preview.

## 2. What exists and what's missing

Exists in the app but isn't shown or is underused:
- the 51-idea gift catalog with filters (`components/gift-catalog.tsx`), Amazon search links (tag yulersvp-20) and price bands rather than live prices;
- the text opt-in checkbox on the invitation;
- the per-guest party-day reminder text;
- the PDF recipe import;
- the real 3D Santa globe (`/santa`, `components/santa/globe-scene.tsx`).

Missing:
- a wider catalog, with age and "who it's for" filters, a sort and "Show more";
- "see more ideas" for a giver;
- a one-click party-day reminder to everyone who opted in to texts;
- a gift reminder that is limited to once per guest (it was once a day per card, plus 2 automatic emails);
- a "party is tomorrow" email;
- a free group-text reminder;
- recipe from a web link, with clean-up (one action per step, amounts, timers) and a preview;
- an easy way to find demos (Demo in the nav, a first-sign-in prompt);
- a check that the narration fits each step.

## 3. The optimal flow (v6.12)

The rule: every click the viewer makes should do the thing it names, and every scene change shows where we are.

**Make the card (7, unchanged).**

**Invite.**
- **Fork 1** now has two options that say what's different, and each one takes its first action as you press it:
  - "Email each guest a private link": opens the confirm list at once. One click (Confirm) sends.
  - "Copy one link for the family group text": copies the link and switches to Messages. No separate Copy step.
  - Narration: "Email gives everyone a private link. One link in the group text needs no addresses. Both paths meet again at Uncle Joe's invitation."
  - The rejoin step says so plainly ("Both ways lead here").
- **Fork 2**:
  - "Joe joins online (video room, Santa, cook-along)": sends the reply with that answer.
  - "Joe comes in person (address and party cam)": sends the reply with that answer.
  - reply-send is gone. "The paths meet again at the gift exchange." Party day still differs.
- **New "texts" step** (1): Joe ticks the existing, unchanged opt-in checkbox and its phone field.
  - Narration: "Next time, Jamie can text him the invitation, and a party-day reminder."
  - Nothing about gift or "tomorrow" texts.

**Secret Santa (3).**
- wish: the real catalog in a compact filter bar (price, category, who it's for, age, sort), 8 ideas at a time with "Show more", price bands.

**Shopping (4, was 5).**
- reveal.
- shop: Maya's wishes plus "More ideas in budget". The same filterable list (price chips, "Show all", Amazon links). One step: a chip, then pick.
- store.
- bought.

**Check in (4).**
- **check-dash** (new): "A week later, Jamie signs in" opens on the dashboard (nav, "Your cards", the card with "4 still need a gift"). Click the card.
- **check-in**: the card page loads at the top (title, nav), then scrolls to "Who has their gift". One button, "Remind the 4 still shopping" (emails each once), with "Copy a message for your group text" beside it.
- **group-text**: a window switch to Messages to paste the reminder into the family group text. It's free.
- **recipe**: back on the card ("YuleRSVP · Christmas party" window), Jamie adds Grandma's recipe by pasting a web link. Clean-up preview (steps, amounts, timers), then Save. This sets up the cook-along.
- own and own-invite are cut. The host being in the exchange is already said at the "gift" step.

**Party day (8 online / 6 in person).**
- party-host gains "Text the party-day reminder to the 3 who opted in" (one click, the registered text).
- room steps wait for the voice.
- Where's Santa is the real globe, with Santa over the far side of the Earth from the party.

**Finish (1).**

Counts (main story): email + online **34**, link + online **35**, email + in person 32, link + in person 33. v6.11 had 33/35/31/33, and v6.12 adds the opt-in, group text, recipe and dashboard landmark at about the same length.

## 4. Visuals: always show how you arrived
- A person change uses a fade, a caption and the subtitle "Now you're seeing …".
- The same person changing app uses a window switch with the window title.
- Every new page starts at its top (nav and title), then scrolls to the target with the spotlight anchored.
- "arrivedVia" names the previous action. At a rejoin it says "Both paths meet here".
- A small "Your path: Email / Group text / Online / In person" pill shows in the subtitle bar while a fork is in effect.

## 5. Options and where they live
- **Card page "Who has their gift"**: one action, "Remind the N still shopping" (a once-only email), plus "Copy a message for your group text". No paid text.
- **Card page texts panel**: per-guest texts as before, plus one-click "Text the party-day reminder to N" on party day only.
- **Invitation**: the reply, the opt-in checkbox (unchanged), the gift exchange, and the wish catalog with filters.
- **Giver view**: the person's wishes, "More ideas in budget" (filterable, "Show all"), and Amazon links that say "Search on Amazon". Prices are bands, never live.
- **Top nav (signed in)**: Cards, Contacts, **Demo**. **/demo** lists the full tour and the 8 refreshers, each with a sentence and its length.
- **Dashboard (first sign-in)**: a dismissible "Want a 9-minute tour?" card. Never forced, and never shown again once dismissed, started or finished (stored in the database).

## 6. What to cut
- The extra clicks after fork choices: copy-link (main story), send-invites/send-all, and reply-send.
- own and own-invite.
- Splitting shop-list and open-store.
- The "texts for anyone who said texts are OK" claim.
- The placeholder Santa panel.
- Any copy promising texts that aren't registered.
