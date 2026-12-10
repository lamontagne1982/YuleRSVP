# YuleRSVP 6.15: a friendlier phone line, a real cell-phone scene, Grandma can speak, a sparkle finish, and safer Contacts and guest groups

If you haven't installed 6.13 or 6.14 yet, this zip contains them too (everything in 6.13, 6.14 and these changes).

## What you need to do

1. **No database update.** There is no migration 016. (If you haven't run 014 and 015 yet, run them: see UPDATE-6.12.md.)
2. Install with the command at the bottom.
3. No new settings. The phone line uses the same Twilio and LiveKit keys as before.

## Contacts and guest groups (the part you asked about)

You deleted contacts when you meant to take them out of a group. The two actions were both a small icon on the same row.
Now they can't be confused:

- **Inside a group** (Contacts > click a group chip), every row says **Remove from <group>**. The person stays in your list.
  There is **no Delete button at all** inside a group. A note under the heading says so. The toast says "They're still in your
  contacts" and has **Undo** (8 seconds).
- **Delete** exists only on the full list (**All**), as a red **Delete** button with a word on it. It opens a confirm right under
  that person (not a browser pop-up): "Delete Cousin Ben? This removes Cousin Ben from your contacts and from the Family group.
  No party's guest list changes. You'll have 10 seconds to undo." After **Yes, delete Cousin Ben**, a toast keeps **Undo** for
  **10 seconds**; Undo puts the person back with the same details and back into the groups they were in.
- **Guest lists are never touched.** (This was always true and is now said.) The database refuses to delete a contact who is
  on a card's guest list. The confirm says so first: "Aunt Mabel is on a guest list. Invited to "Christmas party". Take them off
  that guest list first, then you can delete them here. Nothing was changed." and offers no Delete button.
- **Make a group**: **New group** > name (or tap a suggestion) > tick people from your list (with Find, Pick everyone, None, and a
  live count) > or type someone who isn't in your list yet (**Add them**, name + email; they're saved to your contacts too, and
  someone with the same email is reused, not duplicated) > **Make the group with 4 people**. Way to join and household are tucked
  under **More options**.
- **Add people from the list**: tick rows (or **Select all**), the bar says **3 selected**, then **Add to group…** > a group >
  **Add 3 to Family**, or **＋ New group…** > a name > **Make group with 3**. Inside a group the bar also has **Remove 3 from Family**.
- No migration and no change to row security: Undo re-creates the contact (same id) as the signed-in host, and only into groups that host
  still owns. A new SQL test (smoke t615) checks that another host can't see, delete, add to or take over any of it.

## The demo

- New refresher **Make guest groups (and delete safely)** (`/tour/send-an-invitation?part=guest-groups`, 11 steps): dashboard, click
  **Contacts** in the menu, New group, name, pick people, add someone new, make it, add more from the list, open the group, Remove
  from Family, back to All, Delete (with the confirm), Undo. It is not in the main walkthrough (too long); it is on the Demo page and
  /tour list as refresher number 11.
- The dashboard menu in the demo is now clickable (it was a picture), so any refresher can start with a visible click on a menu item.

## Phone line

- **Waits 20 seconds** for the code (was 12), and **never hangs up on the first silence**. First silence: "Take your time. Please enter the
  seven digit party code from your invitation, then press pound." Second silence: "I'm not hearing a code, so I'll let you go for now. Whenever
  you're ready, call us back with the code from your invitation. Goodbye!"
- **Wrong code: three tries** (was two). Silence does not use up a try, and a wrong code does not use up a silence.
- Early opening (6.14) is unchanged. The Twilio signature check is unchanged.

## The tour

- **Phone scene (phone-dial, step 31 of 36 on the phone path)** is now a scene: a classic non-smart cell phone (earpiece, small screen with the
  number and what he types, soft keys, green and red keys, keypad where keys visibly press), sound arcs and ripples from the earpiece, and the
  voice's words in a speech bubble that appear word by word with the narration. Same look at 1920, 1440 and 390 wide.
- **Grandma is on a phone, so she speaks** (cook-host, step 34 of 36 on the phone path; 33 on the in-person path): her tile pulses, a caption
  bubble says "Grandma Rose: I'm ready, let's go to the group!", the counts update, and the host clicks Next. Phone tiles have nothing to press
  anywhere in the demo (checked).
- **Santa and the Easter Bunny come with the occasion, never with a recipe.** The real room already did this; it is now one tested rule
  (`lib/room-panels.ts`): a Christmas card with no recipe gets a Santa-only panel (no empty recipe tab); Easter gets the Bunny the same way.
- **Branded close**: after the last step (and after the voice finishes) the wordmark is revealed by a sweeping wand with a glitter trail
  and twinkling stars, the chime lands on the flash at the peak, then "Invite. Gift. Gather." and the sub-line hold; **Replay the tour** and **Done**
  appear after about 7 seconds (**Skip** is always there). It is above the caption box, and plays on every refresher, the /demo links and the
  first-sign-in tour (all use the same player).
- On a phone-width screen the fork buttons are now compact (one line each), so the third choice (his landline) is reachable.

## Texts (Twilio)

- Unchanged. Still only the 4 registered texts plus HELP. `lib/messaging/sms-copy.ts` is byte-for-byte the same as 6.13.

## Install command (Mac Terminal)

Put `yulersvp-v6.15.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.15.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
test -f "$TMP/lib/room-panels.ts" || { echo "This doesn't look like the 6.15 zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.15: phone retries, cell-phone tour scene, Grandma speaks, sparkle close, safer contacts and guest groups"
git push
echo "Done. No database update needed for 6.15."
SH
```
