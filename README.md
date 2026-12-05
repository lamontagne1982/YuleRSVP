# YuleRSVP: full app files

Drop these files into `~/Documents/yulersvp`, keeping the same folder layout, and
let them overwrite the files that already exist. They do not replace
`app/layout.tsx`, `app/page.tsx`, `app/globals.css`, or `.env.local`.

## Before you run the app

1. Packages (already installed if auth works):

   ```bash
   npm install @supabase/supabase-js @supabase/ssr
   ```

2. `.env.local` needs only these two (public) values. Never use the service role key:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://bapsufrleeiguwilihog.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
   # Optional: used for invite links only if the request has no host header
   # NEXT_PUBLIC_SITE_URL=https://your-domain.example
   ```

3. No SQL changes are needed. Run `schema.sql` once if you have not already.

4. Supabase > Authentication > URL Configuration:

   - Site URL: `http://localhost:3000` (and later your production URL)
   - Redirect URLs: `http://localhost:3000/auth/callback` and
     `https://YOUR_DOMAIN/auth/callback`

## proxy.ts vs middleware.ts

`proxy.ts` is for **Next.js 16** (`export async function proxy`). On **Next.js 15
or earlier**, rename it to `middleware.ts` and export `middleware` instead. Leave
`lib/supabase/proxy.ts` alone. The proxy already protects `/dashboard`,
`/contacts` and `/cards/*`, and leaves `/invite`, `/login` and `/auth` public.

## Pages

| Route | What it does |
| --- | --- |
| `/dashboard` | Your cards with RSVP tallies |
| `/contacts` | Add, list and delete contacts |
| `/cards` | All your cards |
| `/cards/new` | Create a card (design, delivery, greeting, address, date, optional time and instructions) and optionally pick guests |
| `/cards/[id]` | Card details with a clear When row, guest table with status and private links, Email / Text shortcuts (opens your Mail or Messages app; nothing is sent automatically), add or remove guests, delete card |
| `/invite/[token]` | Public guest page: animated envelope or direct card, Accept / Decline / Tentative with a note, changeable later |

## Behavior worth knowing

- **Deleting a contact** who is still on a card is blocked by the database
  (`invitations.contact_id` is `ON DELETE RESTRICT`). The app shows which cards
  they are on. Remove them from those cards first.
- **Removing a guest** deletes their invitation and reply, and their link stops
  working ("Invite not found").
- **Deleting a card** deletes its invitations and replies (cascade). Contacts stay.
- **Nothing is sent automatically.** Each guest has a private link you can copy.
  Email and Text buttons open your Mail or Messages app with a prefilled note
  (shown only if that contact has an email or phone). The Text link uses the
  iOS/macOS Messages form `sms:NUMBER&body=...` (an ampersand, not `?body=`,
  which is the Android / RFC 5724 form).
- **Invite links** use the request host (`x-forwarded-host`/`x-forwarded-proto`
  behind a proxy), falling back to `NEXT_PUBLIC_SITE_URL`.
- `lib/supabase/server.ts` now calls `await connection()` so per-user pages
  render at request time. Without it, Next.js 16 with Cache Components logs
  `Date.now()` prerender errors from the Supabase auth client.
- Pages wrap their data access in `<Suspense>` so they build under Next.js 16
  Cache Components. This is harmless on Next.js 15.
