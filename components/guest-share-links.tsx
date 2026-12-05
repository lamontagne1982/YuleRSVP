import { CopyButton } from "@/components/copy-button";
import {
  inviteShareBody,
  inviteShareSubject,
  mailtoHref,
  smsHref,
} from "@/lib/share";

const linkClass =
  "rounded-md border border-[#c5b89a] bg-white px-2.5 py-1 text-xs font-medium text-[#1a3a2a] hover:border-[#1a3a2a]";

/** Copy, open, and (when the contact has an address) Email / Text shortcuts. Nothing is sent automatically. */
export function GuestShareLinks({
  url,
  recipientName,
  cardTitle,
  when,
  email,
  phone,
}: {
  url: string;
  recipientName: string;
  cardTitle: string;
  when: string;
  email: string | null;
  phone: string | null;
}) {
  const body = inviteShareBody({ recipientName, cardTitle, when, url });
  const subject = inviteShareSubject(cardTitle);

  return (
    <div className="mt-1 flex flex-wrap gap-2">
      <CopyButton text={url} />
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        Open
      </a>
      {email && (
        <a href={mailtoHref(email, subject, body)} className={linkClass}>
          Email
        </a>
      )}
      {phone && (
        <a href={smsHref(phone, body)} className={linkClass}>
          Text
        </a>
      )}
    </div>
  );
}
