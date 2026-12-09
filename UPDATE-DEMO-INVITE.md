# YuleRSVP: public demo invitation for Twilio review

Built on v6.7. **One new page, no SQL, no new settings, no new packages.**

## What it is

A temporary, public sample invitation at:

**https://www.yulersvp.com/invite/demo**

It is for Twilio A2P campaign reviewers to see the text sign-up flow. Anyone can open it
without logging in. It looks like a real invitation: card art, "For Alex · from Daniel",
a greeting, the date and time (Saturday, December 19, 2026 at 6:00 PM, New York time), the
place (a made-up address), RSVP buttons, and the optional text opt-in right below them.

- The invitation is shown already open (no envelope to tap).
- The text opt-in has the **unchecked** checkbox with the exact registered wording:
  "Join YuleRSVP texts to get party invitations and reminders. Msg & data rates may apply.
  Reply STOP to cancel. Terms: https://www.yulersvp.com/terms Privacy: https://www.yulersvp.com/privacy"
  and the "Mobile number (US or Canada)" field next to it, always visible.
- It is **sample data only**. The page never reads the database, so it works even if a
  migration is missing. The RSVP buttons and "Join texts" only show a confirmation on the
  page ("demo" is noted there). Nothing is saved and no text or email is sent.
- The page is marked noindex.
- Real invitation links are unchanged: an unknown link such as /invite/not-a-real-token
  still says "Invitation not found".

## New files (nothing existing was changed)

- app/invite/demo/page.tsx: the page. A fixed "demo" folder wins over the dynamic
  /invite/[token] route in Next.js, which is why /invite/demo shows this page.
- app/invite/demo/demo-invite-card.tsx: a demo copy of the invitation card layout.
- app/invite/demo/demo-rsvp.tsx: demo-only RSVP buttons (no server action).
- app/invite/demo/demo-sms-opt-in.tsx: demo-only text opt-in (no server action). Its
  checkbox label is copied unchanged from app/invite/[token]/sms-opt-in.tsx.

The registered texts, the real opt-in checkbox wording (lib/messaging/sms-copy.ts and
app/invite/[token]/sms-opt-in.tsx) and the SMS sending code are untouched.

## Install

Same as before: copy these files over your project, then npm install, npm run build,
commit and push. **No SQL to run.**

## Remove later

Delete the folder app/invite/demo/ (and this note), then commit and push. Nothing else
depends on it.

## Install command (Mac Terminal)

Put `yulersvp-demo-invite.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-demo-invite.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
rsync -a --exclude .env.local --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env\.local$'; then echo "STOP: .env.local is staged"; exit 1; fi
git commit -m "YuleRSVP: public demo invitation for Twilio review"
git push
SH
```

Pushing deploys to Vercel as before. No SQL to run afterwards.
