import Link from "next/link";
import { Icon } from "@/components/icons";
import { displayContactPhone } from "@/lib/find-invitation";

/**
 * v6.20 host guest list: the email address and phone number on file for a guest, easy to
 * read at a glance (so the host can tell a guest which one their invitation went to).
 * Only on the host's own card page.
 */
export function GuestContact({ email, phone, textPhone }: { email: string | null | undefined; phone: string | null | undefined; textPhone?: string | null }) {
  const p = displayContactPhone(phone);
  const t = displayContactPhone(textPhone);
  const showText = Boolean(t && t !== p);
  if (!email && !p && !showText) {
    return (
      <p className="mt-0.5 text-xs text-muted" data-testid="guest-contact-none">
        No email or phone saved.{" "}
        <Link href="/contacts" className="font-semibold text-berry hover:underline">Add one in Contacts</Link>
      </p>
    );
  }
  return (
    <ul className="mt-1 flex flex-col gap-1 text-[13px] leading-snug text-pine/90 sm:flex-row sm:flex-wrap sm:gap-x-4" data-testid="guest-contact" aria-label="Email and phone on file">
      {email && (
        <li className="flex min-w-0 items-center gap-1.5" title="Email on file">
          <Icon name="envelope" className="h-3.5 w-3.5 shrink-0 text-berry/80" />
          <span className="sr-only">Email: </span>
          <span className="min-w-0 break-all select-all" data-testid="guest-email">{email}</span>
        </li>
      )}
      {p && (
        <li className="flex items-center gap-1.5" title="Phone on file">
          <Icon name="phone" className="h-3.5 w-3.5 shrink-0 text-berry/80" />
          <span className="sr-only">Phone: </span>
          <span className="whitespace-nowrap select-all" data-testid="guest-phone">{p}</span>
        </li>
      )}
      {showText && (
        <li className="flex items-center gap-1.5" title="The number this guest gave for texts">
          <Icon name="message" className="h-3.5 w-3.5 shrink-0 text-berry/80" />
          <span className="whitespace-nowrap select-all" data-testid="guest-text-phone">Texts: {t}</span>
        </li>
      )}
    </ul>
  );
}
