"use client";

import { useState, useTransition } from "react";
import { sendGuestText } from "@/app/cards/[id]/actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { smsHref } from "@/lib/share";

/**
 * v6.8: the text button in a guest's row. v6.12: the label says which one it is
 * ("Text from YuleRSVP" or "Text from my phone"); before, both said "Text".
 * - Guest opted in to YuleRSVP texts (and texting is set up): sends the registered
 *   invitation text from YuleRSVP, after a confirm, with a clear success or error message.
 * - Otherwise: opens Messages on your phone, iPad or Mac with the note filled in.
 *   On a Windows or Linux computer, which can't send texts, it copies the note instead
 *   and says so (before, the button silently did nothing there).
 */
export function GuestTextLink({
  className,
  phone,
  body,
  name,
  twilio = null,
}: {
  className: string;
  phone: string | null;
  body: string;
  name: string;
  twilio?: { cardId: string; invitationId: string } | null;
}) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);

  if (twilio) {
    return (
      <button
        type="button"
        className={className}
        disabled={pending}
        aria-busy={pending}
        title={"Text " + name + " the invitation from YuleRSVP (they get texts from YuleRSVP)"}
        data-testid="guest-text-send"
        onClick={() => {
          if (!window.confirm("Text " + name + " the invitation link from YuleRSVP now?")) return;
          start(async () => {
            try {
              const result = await sendGuestText(twilio.cardId, twilio.invitationId, "invitation");
              if (result.error) toast(result.error, "error");
              else {
                setSent(true);
                toast(result.message ?? "Invitation text sent.", "success");
              }
            } catch {
              toast("Something went wrong. Please try again.", "error");
            }
          });
        }}
      >
        <Icon name={sent ? "check" : "message"} className="h-3.5 w-3.5 max-[400px]:hidden" />
        {pending ? "Sending…" : sent ? "Texted from YuleRSVP" : "Text from YuleRSVP"}
      </button>
    );
  }

  if (!phone) return null;
  const href = smsHref(phone, body);
  return (
    <a
      href={href}
      className={className}
      title={"Not opted in to YuleRSVP texts: opens Messages on your own phone to text " + phone}
      data-testid="guest-text-phone"
      onClick={async (event) => {
        const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
        const apple = /Macintosh|Mac OS X|iPhone|iPad/.test(navigator.userAgent);
        const android = /Android/.test(navigator.userAgent);
        if (coarse || apple || android) return; // Messages can open
        event.preventDefault();
        try {
          await navigator.clipboard.writeText(body);
          toast("This computer can't send texts, so we copied the message. Paste it into a text to " + phone + " from your phone.", "info");
        } catch {
          toast("This computer can't send texts. Open this page on your phone and tap Text there.", "info");
        }
      }}
    >
      <Icon name="phone" className="h-3.5 w-3.5 max-[400px]:hidden" />
      Text from my phone
    </a>
  );
}
