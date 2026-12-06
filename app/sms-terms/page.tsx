import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";
import { confirmRequestSms, invitationSms, MAX_MESSAGES_PER_EVENT, reminderSms, santaSms } from "@/lib/messaging/sms-copy";

export const metadata: Metadata = { title: "SMS Terms" };

const SAMPLE_TOKEN = "your-private-link";

export default function SmsTermsPage() {
  const contact = LEGAL.contact();
  const quote = "rounded-xl border-l-4 border-gold bg-white/70 px-4 py-3 text-sm break-words";
  return (
    <LegalPage title="SMS Terms" updated={LEGAL.updated}>
      <LegalSection title="Program">
        <p>
          <strong>{LEGAL.brand} party texts.</strong> A host who invites you to a party on {LEGAL.brand} can choose to
          text you the invitation. {LEGAL.brand} first sends one message asking you to reply YES. Nothing else is sent
          unless you reply YES. After you reply YES, you get your invitation link and then only the messages or
          reminders that host chooses to send about that party. No marketing. Texts go to mobile numbers in the United
          States and Canada.
        </p>
      </LegalSection>
      <LegalSection title="How you opt in">
        <p>When a host enters your mobile number and chooses to text you the invitation, you receive:</p>
        <blockquote className={quote}>{confirmRequestSms("[Host Name]")}</blockquote>
        <p>
          Reply <strong>YES</strong> to opt in. If you don&apos;t reply, you won&apos;t get anything else, except that
          the host may resend this same request (at most 3 requests in total, no more than once a day). Replying is not
          a condition of attending, RSVPing or any purchase.
        </p>
      </LegalSection>
      <LegalSection title="What we send after you reply YES">
        <p>Right away:</p>
        <blockquote className={quote}>{invitationSms(SAMPLE_TOKEN)}</blockquote>
        <p>Later, only if your host chooses to send them:</p>
        <blockquote className={quote}>{reminderSms("7pm", SAMPLE_TOKEN)}</blockquote>
        <blockquote className={quote}>{santaSms(SAMPLE_TOKEN)}</blockquote>
      </LegalSection>
      <LegalSection title="Frequency and cost">
        <p>
          Message frequency varies, up to {MAX_MESSAGES_PER_EVENT} messages per event. Msg &amp; data rates may apply.
          Carriers are not liable for delayed or undelivered messages.
        </p>
      </LegalSection>
      <LegalSection title="Opting out and help">
        <p>
          Reply <strong>STOP</strong> (or STOPALL, UNSUBSCRIBE, CANCEL, END or QUIT) to any message to stop all texts
          from {LEGAL.brand}; you&apos;ll get one final confirmation. Reply <strong>START</strong> to resubscribe. Reply{" "}
          <strong>HELP</strong> for help, or contact {contact}. You can also turn texts off on your invitation page.
        </p>
      </LegalSection>
      <LegalSection title="Privacy">
        <p>
          No mobile information will be shared with third parties or affiliates for marketing or promotional purposes.
          All the above categories exclude text messaging originator opt-in data and consent; this information won&apos;t be
          shared with any third parties. See our <a href="/privacy" className="font-semibold text-berry">Privacy Policy</a>.
        </p>
      </LegalSection>
      <LegalSection title="Sender">
        <p>{LEGAL.operator} · {LEGAL.site}</p>
      </LegalSection>
    </LegalPage>
  );
}
