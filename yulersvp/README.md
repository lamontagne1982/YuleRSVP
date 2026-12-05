# YuleRSVP: full app files (update 3)

Drop these files into `~/Documents/yulersvp`, keeping the same folder layout, and
let them overwrite the files that already exist. Starting with update 3 they **do**
replace `app/layout.tsx`, `app/page.tsx` and `app/globals.css`, and they add
`app/icon.svg` and `app/not-found.tsx`. They never touch `.env.local`.

## Before you run the app

1. Packages. Nothing new since update 2:

   ```bash
   npm install @supabase/supabase-js @supabase/ssr
   ```

   Fonts (Fraunces, Inter, Parisienne) come from `next/font/google`, which is
   built into Next.js. It downloads the fonts once at build time, so the first
   `npm run dev` or `npm run build` needs an internet connection.

2. Tailwind CSS v4, as set up by `create-next-app`. `app/globals.css` starts with
   `@import "tailwindcss";` and defines the design tokens (`bg-pine`,
   `text-berry`, `bg-cream`, `text-gold`, `border-line`, `text-muted`...).

3. Optional: delete `app/favicon.ico` so browsers use the new `app/icon.svg` logo.

4. `.env.local` needs only these two (public) values. Never use the service role key:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://bapsufrleeiguwilihog.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
   # Optional: used for invite links only if the request has no host header
   # NEXT_PUBLIC_SITE_URL=https://your-domain.example
   ```

5. No SQL changes are needed. Run `schema.sql` once if you have not already.

6. Supabase > Authentication > URL Configuration:

   - Site URL: `http://localhost:3000` (and later your production URL)
   - Redirect URLs: `http://localhost:3000/auth/callback` and
     `https://YOUR_DOMAIN/auth/callback`

## proxy.ts vs middleware.ts

`proxy.ts` is for **Next.js 16** (`export async function proxy`). On **Next.js 15
or earlier**, rename it to `middleware.ts` and export `middleware` instead. Leave
`lib/supabase/proxy.ts` alone. The proxy already protects `/dashboard`,
`/contacts` and `/cards/*`, and leaves `/`, `/invite`, `/login` and `/auth` public.

## Pages

| Route | What it does |
| --- | --- |
| `/` | Landing page: hero with a live invitation mockup and snowfall, how it works, designs, features, FAQ, sign-up call to action. Signed-in hosts see "Open dashboard" |
| `/login` | Sign in, create an account (with the name guests see), or get an emailed sign-in link. `/login?mode=signup` opens on Create account |
| `/dashboard` | Totals (invited, coming, maybe, awaiting), a "Get your party ready" checklist for new hosts, your cards |
| `/contacts` | Add contacts (form on the left), searchable list with delete |
| `/cards` | All your cards with reply bars |
| `/cards/new` | Create a card with a **live preview**, and optionally pick guests (searchable) |
| `/cards/[id]` | Card summary (art, greeting, When, Where), replies chart, guest list with one compact Copy · Open · Email · Text group per guest, add or remove guests, Preview as guest, delete card |
| `/invite/[token]` | Public guest page: wax-sealed envelope that opens to the real card (or the card directly), Accept / Maybe / Decline with a note, changeable later |

## Behavior worth knowing

- **Email and Text links** are percent-encoded with `encodeURIComponent`, so spaces
  are `%20`. There are no more `+` signs in Mail. Greeting names are friendly:
  "Aunt Mabel Henderson" becomes "Hi Aunt Mabel!". The Text link uses the
  iOS/macOS Messages form `sms:NUMBER&body=...`.
- **Nothing is sent automatically.** Email and Text open your own Mail or Messages
  app with a prefilled note. Copy puts the private link on your clipboard.
- **The envelope animation:** the seal pops, the flap swings open in 3D, then the
  real invitation (art, greeting, date and place) slides up out of the pocket and
  the envelope drops away. Visitors with "reduce motion" turned on skip straight
  to the card. Snowfall and sparkles also respect that setting.
- **Toasts** confirm actions (link copied, contact saved, guest removed, card
  created or deleted, reply sent). Messages from server actions arrive as
  `?notice=...` and are removed from the address bar after they show.
- **Deleting a contact** who is still on a card is blocked by the database
  (`invitations.contact_id` is `ON DELETE RESTRICT`). The app shows which cards
  they are on. Remove them from those cards first.
- **Removing a guest** deletes their invitation and reply, and their link stops
  working ("Invitation not found").
- **Deleting a card** deletes its invitations and replies (cascade). Contacts stay.
- **Invite links** use the request host (`x-forwarded-host`/`x-forwarded-proto`
  behind a proxy), falling back to `NEXT_PUBLIC_SITE_URL`.
- Pages wrap their data access in `<Suspense>`, and `lib/supabase/server.ts` calls
  `await connection()`, so the app builds under Next.js 16 Cache Components. Both
  are harmless on Next.js 15.
