import { CopyButton } from "@/components/copy-button";
import { Icon } from "@/components/icons";
import { GuestTextLink } from "@/components/guest-text-link";
import { inviteShareBody } from "@/lib/share";

const segment =
  "inline-flex flex-auto items-center justify-center gap-1.5 lg:flex-none whitespace-nowrap px-3 py-1.5 text-xs font-semibold text-pine transition hover:bg-cream-50 hover:text-berry focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-gold";

/**
 * One compact, single-row group: Copy · Open · Text.
 * There is deliberately no mailto: segment: email goes out only through the
 * "Send invite" button (Resend), never through the host's own mail app.
 * Text opens Messages with a prefilled note. Nothing is sent automatically.
 * v6.8: for a guest who opted in to YuleRSVP texts, Text sends the registered
 * invitation text from YuleRSVP instead (after a confirm).
 */
export function GuestShareLinks({
  url,
  recipientName,
  cardTitle,
  when,
  phone,
  locked = false,
  twilio = null,
}: {
  locked?: boolean;
  /** Set when this guest opted in to YuleRSVP texts and texting is set up. */
  twilio?: { cardId: string; invitationId: string } | null;
  url: string;
  recipientName: string;
  cardTitle: string;
  when: string;
  phone: string | null;
}) {
  const body = inviteShareBody({ recipientName, cardTitle, when, url });

  return (
    <div
      role="group"
      aria-label={`Share ${recipientName}'s invite`}
      className="flex min-w-0 flex-1 divide-x lg:inline-flex lg:flex-none divide-line/60 overflow-hidden rounded-full border border-line/80 bg-white shadow-sm"
    >
      {locked ? (
        <span className={`${segment} cursor-not-allowed opacity-50`} title="Add your name above first, so guests know who's inviting them." aria-disabled="true">
          <Icon name="copy" className="h-3.5 w-3.5 max-[400px]:hidden" />
          Copy
        </span>
      ) : (
        <CopyButton text={url} label="Copy" className={segment} iconClassName="h-3.5 w-3.5 max-[400px]:hidden" />
      )}
      <a href={url} target="_blank" rel="noopener noreferrer" className={segment} title="Open the guest's invite">
        <Icon name="external" className="h-3.5 w-3.5 max-[400px]:hidden" />
        Open
      </a>
      {(phone || twilio) && !locked && <GuestTextLink className={segment} phone={phone} body={body} name={recipientName} twilio={twilio} />}
    </div>
  );
}
