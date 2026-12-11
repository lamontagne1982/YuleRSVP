# YuleRSVP 6.17.1: a tour link on the sign-in page, the logo goes home, and signing out lands on the home page

A small follow-up to 6.17. If you haven't installed 6.17 yet, this zip contains it too.

## What you need to do

1. **No database update.** There is no new migration.
2. Install with the command at the bottom.
3. No new settings and no new keys.

## What changed

- **A tour link on the sign-in page (`/login`).**
  - On a laptop or desktop, the dark green left panel has a subtle outlined pill under the three checkmark bullets: **Not sure yet? Take a little tour →**. It opens the public demos at `/tour`.
  - On a phone the left panel is hidden, so the same pill sits under the "Guests never need an account. This sign-in is for hosts only." line, below the sign-in card.
  - The "Forgot password" page uses the same frame, so it gets the pill too. The password page (where you are already signed in) does not.
- **The YuleRSVP logo goes to the home page.** On `/login` and the other sign-in pages it already did. Two places did not, and now do: the logo on the "This page wandered off" (not found) page, and the logo in the footer of the home page. The signed-in logo in the app still goes to the dashboard.
- **Signing out now lands on the home page (`/`), not `/login`.** The home page has the "Take a little tour" button. Nothing else about sign-in changed.

## Why a logged-out visitor could land on /login

- The home page `/` is public and never redirects to `/login`.
- The **Sign out** button ran the server action in `app/dashboard/actions.ts`, which ended with `redirect("/login")`. That is the usual way to end up on the sign-in page while logged out. It now ends with `redirect("/")`.
- Two other things still send people to `/login`, on purpose, because they protect the app:
  - Opening a host page while signed out (`/dashboard`, `/cards`, `/contacts`, `/account`) is redirected to `/login` by `proxy.ts`.
  - Host pages and server actions call `requireUser()` (`lib/auth.ts`), which sends a signed-out visitor to `/login`.
- So a visitor who typed the site address and saw `/login` had either just signed out, opened a host page or a bookmark to one, or opened `/login` directly.

## Texts (Twilio)

- Unchanged. `lib/messaging/sms-copy.ts` is byte-for-byte the same as 6.13.

## Install command (Mac Terminal)

Put `yulersvp-v6.17.1.zip` in Downloads, then paste this:

```
bash <<'SH'
set -euo pipefail
APP=~/Documents/yulersvp; ZIP=~/Downloads/yulersvp-v6.17.1.zip; STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP"
rsync -a --exclude node_modules --exclude .next "$APP/" ~/Documents/yulersvp-backup-$STAMP/
TMP=$(mktemp -d); unzip -q "$ZIP" -d "$TMP"
test -f "$TMP/proxy.ts" || { echo "Unexpected zip layout"; exit 1; }
grep -q "Not sure yet?" "$TMP/components/auth-layout.tsx" || { echo "This doesn't look like the 6.17.1 zip"; exit 1; }
rsync -a --exclude '.env*' --exclude .git --exclude node_modules "$TMP/" "$APP/"; rm -rf "$TMP"
npm install
npm run build
git add -A
if git diff --cached --name-only | grep -qE '(^|/)\.env'; then echo "STOP: an .env file is staged"; exit 1; fi
git commit -m "YuleRSVP v6.17.1: tour link on the sign-in page, logo goes home, sign-out lands on the home page"
git push
echo "Done. No database update this time."
SH
```
