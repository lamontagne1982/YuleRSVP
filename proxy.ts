import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

/**
 * Next.js 16 session refresh (this file must sit next to `app/`, not inside it).
 *
 * On Next.js 15 or earlier, rename this file to `middleware.ts` and change the
 * export below to: `export async function middleware(request: NextRequest)`.
 * The rest of the code stays the same. A `proxy.ts` file is ignored on Next 15,
 * so sessions will not refresh until you rename it.
 */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Skip static assets. Run on pages, route handlers, and the rest.
     * - _next/static, _next/image
     * - favicon.ico and common image files
     * - v6.17: /tour and everything under it (the public demos and their link-preview
     *   pictures). They need no session and must never call Supabase, so the session
     *   refresh does not run for them at all.
     */
    "/((?!_next/static|_next/image|favicon.ico|tour(?:/|$)|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
