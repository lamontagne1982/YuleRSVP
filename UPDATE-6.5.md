# YuleRSVP v6.5: real host names, a "bootleg" sweep, and Share in the video room

Built on v6.4. Install the same way as before: copy these files over your project, then:

1. `npm install pdfjs-dist@6.5.438` (new: shows slides and PDFs in the video room).
2. In Supabase **SQL Editor**, run `migrations/008_v6.5.sql` (after 007). It is safe to run
   more than once. If 007 is missing it stops with "YuleRSVP: run migrations/007_v6.4.sql
   first, then run this file again." `schema.sql` (fresh installs) already includes it.
3. Redeploy. **No new environment variables.**

008 also creates the private Storage bucket `shared-items` (25 MB per file; JPEG, PNG,
WebP and PDF only) and two Storage policies. If your project has no Storage, it skips
that part with a notice: recipes, notes and links still work, but photos and PDFs don't.

## 1. Host names: never a username or email

**Why "lamontagne1982 invited you" happened.** An old v4 database default copied the
first part of the sign-up email into the profile's display name, and both the database and
the app fell back to the username when the name was missing. 008 fixes the data, and the
app no longer uses a username or email as anybody's name.

**What changes**
- Sign-up asks for first and last name ("Shown on your invitations, like 'Daniel L. invited
  you'"). The username hint now says "Only for signing in; guests never see it."
- Account has First name / Last name fields with a preview of what guests see.
- Accounts without a name see a short "What should guests call you?" form on the dashboard
  and the card page. Until a name is added, guests see neutral wording ("Your host", "You're
  invited", email from "YuleRSVP"), and sending invitation emails, texting invitations and
  copying invite links wait, each with a pointer to the form ("Add your name to copy").
- 008 backfills: first/last from the sign-up details where present; otherwise a real display
  name is split into first/last; handle-like names (an exact copy of the email's first part or
  the username, anything with @, digits, underscores, "d.lamontagne", links) are cleared so the
  host is asked once. A typed, capitalized "Daniel" is kept even if the email is daniel@….
- New contacts and add-me requests can't use an email as the name ("Use the person's name
  here. Their email goes in the Email field.").

**Where the host's name appears, and in which format**

| Place | Format | No name yet |
|---|---|---|
| Link preview image + title (/i/…; iMessage, WhatsApp, X) | Daniel L. invited you | You're invited |
| Invite-link page, confirm, no-match | Daniel L. | Your host |
| "Ask Daniel to add me", "Daniel will see your request" | Daniel | the host |
| Guest's private invitation ("from …"), envelope | Daniel Lamontagne | (left out) |
| Invitation email From | Daniel Lamontagne via YuleRSVP | YuleRSVP |
| Invitation email body / subject | Daniel invited you… | You're invited… |
| Secret Santa emails From / "Note from …" | Daniel Lamontagne | the host |
| Secret Santa email "Daniel's party" (untitled card) | Daniel | the party |
| Gift section "Daniel draws names soon" | Daniel | Your host |
| Countdown "Daniel hopes you had a merry time" | Daniel | We hope… |
| Virtual gathering "Daniel and the family" | Daniel | Everyone |
| Video room page title (untitled card) | Daniel L.'s party | The party |
| Video room name tag (host tile, host chat) | Daniel L. | Host |
| Shared items "Shared by …" | Daniel L. | The host |
| Email preferences page "Daniel's party" | Daniel | this party |
| App header chip (host only) | Daniel | Account |
| Dashboard welcome (host only) | Welcome back, Daniel | Welcome back |

The 4 registered SMS templates are unchanged (they never include the host's name).

Guests' names shown to hosts and other guests are the names the host typed for them
(for example "Aunt Mabel Henderson"); the invite-link chooser shows "Aunt Mabel H.". A
guest's email is never shown as their name.

Known limit: a two-word first name ("Mary Ann" Smith) shows as "Mary S." in short form.

## 2. "Bootleg" sweep

**Changed**
1. Header chip "@daniel" (or the email's first part): now the first name, or "Account".
2. Dashboard "Welcome back, lamontagne1982": first name, or "Welcome back".
3. Guest page header "Your invitation · Family in town" showed the internal invite-type name:
   now "Your invitation" (the plain sentence below it already says how they're invited).
4. Card page: the three internal-label chips (occasion, design, delivery style) under the
   details are gone; the honoree chip stays.
5. Replies legend now always lists "Maybe", matching the invite-type table.
6. Developer wording in the host UI, rewritten in plain language and kept host-only:
   "Run migrations/006_v6.3.sql in the Supabase SQL editor" (texts panel and text sends),
   "Run migrations/007…" (invite links), "Run migrations/004…" (email sends, account
   deletion), the generic database message, the video token error → "…needs the site's latest
   database update (see UPDATE-6.x.md)". "Add RESEND_API_KEY to your environment" → "Email
   sending isn't turned on for this site yet." "Video isn't set up yet (see README, 'Video')" →
   "Video calls aren't turned on for this site yet". The live page's three env-var names in
   code tags → one plain sentence pointing to the README's Video section.
7. The "Someone who loves you" placeholder for nameless hosts: removed (neutral wording now).
8. Live-room host label was the raw display name or "Host": now "Daniel L.".
9. Invite-link chooser "Aunt H." (dropped the first name): now "Aunt Mabel H.".
10. Guests never saw these setup notices; checked: guest pages show only friendly text.

**Left as is, with the reason**
1. "Draft for legal review. This page is a plain-language placeholder…" banner on the public
   Privacy, Terms and SMS Terms pages. **Recommendation:** have counsel review, then delete the
   `<p role="note">` in `components/legal-page.tsx` (one line). Not removed silently because
   the pages themselves are still drafts.
2. `components/schema-notice.tsx` (lists SQL files to run): host-only, only appears when the
   database is behind the app, and is the actionable step. Kept.
3. `/check` (video diagnostics) names `NEXT_PUBLIC_LIVEKIT_URL`: an owner-only setup tool.
4. Account → "Sign-in: Username @lamontagne1982 and password": the host's own sign-in
   settings, the one place a username belongs.
5. Input hints like "you@example.com": standard placeholders.
6. Two Secret Santa message controls, card page order and invite-type simplification:
   planned for v6.6 (not started, per instructions).
7. Card art ornaments (★ ✦ ❦) and live-room reaction emoji: intentional design.
8. Build warning "Dynamic filesystem access" from the link-preview font loader's fallback:
   pre-existing and harmless; left to avoid risking the preview fonts.
9. Checked and clean: brand spelling (always "YuleRSVP"), no TODO/lorem/placeholder copy,
   custom favicon/app icon and titles, no mock data in the app, no raw tokens/IDs/emails
   shown to guests, dates formatted everywhere checked.

## 3. Share in the video room

A **Share** button in the room's dock opens a sheet with **Recipe**, **Photo**, **Slides or
PDF** and **Link**:
- Recipe: name, ingredients, steps (one per line). Paste a whole recipe into Ingredients and
  it fills in the three fields (it spots "Ingredients" and "Steps/Directions/Method" headings,
  bullets and numbers).
- Photo: JPEG/PNG/WebP, shrunk in the browser to ~1600 px, 4 MB max.
- Slides or PDF: up to 25 MB, shown page by page with ‹ › buttons (and arrow keys). The
  person who shared it, or the host, turns the pages and everyone follows ("Following Daniel
  L."); late joiners open on the current page. Choosing a .pptx/.key explains how to export
  to PDF, or to share a link.
- Link: opens in a new tab ("Open slides", "Open recipe", "Open document" or "Open link",
  plus the site name), with an optional note.

Everyone sees new items at once: the panel opens by itself if nothing else is open,
otherwise a badge and a toast. On phones the sheet takes the lower 60% so faces stay in view;
on desktop it's a side panel that widens for slides. The host can remove anything; guests can
remove their own. Items are saved to the card: guests find them on their invitation under
**Shared during the party** (PDFs with their own page buttons), and the host sees them on the
card page with **Remove**.

**How it's built**
- Table `shared_items` (host-only read via RLS); guests use security-definer RPCs checked by
  their invitation token: only guests of that card with the video room in their invite can
  share; 10 shares per guest per hour; 100 active items per card.
- Text is cleaned (tags and control/bidi characters stripped) and shown as plain text; links
  must be http(s) with no credentials and open with `rel="noopener noreferrer nofollow"`.
- Files: the database issues a one-time, random path for that card (10 minutes, max 20 open);
  the Storage policy accepts uploads only to an issued path. Photos are checked by their bytes
  and streamed through the app after it checks the invitation (the storage path never reaches
  the browser). PDFs (too big for a server request) upload straight to Storage and open
  through a 10-minute signed link handed out after the same check; the app confirms the file
  really starts with %PDF before it's shared. PDFs are drawn on a canvas (no scripts or forms).
- Realtime: LiveKit data messages on topic "shared" (`add`, `remove`, `page`); receivers
  refetch from the database, which stays the source of truth.
- Erasing guest details also removes what that guest shared.
- Residual risks: files of removed items stay in the bucket (unreadable; the app has no admin
  key to delete them). Someone who saved a PDF's signed link could keep reading that file
  while the item is still shared. A removed item can't be read.

## Files
New: `lib/host-profile.ts`, `lib/name-input.ts`, `lib/shared-items.ts`,
`lib/shared-items-server.ts`, `components/host-name-form.tsx`,
`components/shared-items/{shared-item-card,shared-list,share-composer,pdf-viewer}.tsx`,
`components/live/shared-panel.tsx`, `app/api/shared/route.ts`,
`app/api/shared/upload/route.ts`, `app/api/shared/[id]/route.ts`,
`app/api/shared/[id]/photo/route.ts`, `app/api/shared/[id]/file/route.ts`,
`migrations/008_v6.5.sql`, `UPDATE-6.5.md`.
Changed: host-name, signup, account, dashboard, card page, invite page, live room, email,
texts, share-link, contacts, privacy page, README and others listed above.
