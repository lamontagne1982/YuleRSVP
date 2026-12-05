import { CopyButton } from "@/components/copy-button";
import { Icon } from "@/components/icons";
import {
  inviteShareBody,
  inviteShareSubject,
  mailtoHref,
  smsHref,
} from "@/lib/share";

const segment =
  "inline-flex flex-1 items-center justify-center gap-1.5 lg:flex-none whitespace-nowrap px-3 py-1.5 text-xs font-semibold text-pine transition hover:bg-cream-50 hover:text-berry focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-gold";

/**
 * One compact, single-row group: Copy · Open · Email · Text.
 * Email/Text open the host's own Mail or Messages with a prefilled message. Nothing is sent automatically.
 */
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
    <div
      role="group"
      aria-label={`Share ${recipientName}'s invite`}
      className="flex min-w-0 flex-1 divide-x lg:inline-flex lg:flex-none divide-line/60 overflow-hidden rounded-full border border-line/80 bg-white shadow-sm"
    >
      <CopyButton text={url} label="Copy" className={segment} iconClassName="h-3.5 w-3.5 max-[400px]:hidden" />
      <a href={url} target="_blank" rel="noopener noreferrer" className={segment} title="Open the guest's invite">
        <Icon name="external" className="h-3.5 w-3.5 max-[400px]:hidden" />
        Open
      </a>
      {email && (
        <a href={mailtoHref(email, subject, body)} className={segment} title={`Email ${email}`}>
          <Icon name="mail" className="h-3.5 w-3.5 max-[400px]:hidden" />
          Email
        </a>
      )}
      {phone && (
        <a href={smsHref(phone, body)} className={segment} title={`Text ${phone}`}>
          <Icon name="message" className="h-3.5 w-3.5 max-[400px]:hidden" />
          Text
        </a>
      )}
    </div>
  );
}
