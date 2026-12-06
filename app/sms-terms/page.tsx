import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";
import { consentLabel, MAX_MESSAGES_PER_EVENT } from "@/lib/messaging/sms-copy";

export const metadata: Metadata = { title: "SMS Terms" };

export default function SmsTermsPage() {
  const contact = LEGAL.contact();
  return (
    <LegalPage title="SMS Terms" updated={LEGAL.updated}>
      <LegalSection title="Program">
        <p>
          <strong>{LEGAL.brand} party texts.</strong> Guests who opt in on their own invitation receive texts about
          that party: a sign-up confirmation, a party-day reminder (with the video-room link for virtual guests) and, if
          they join the Secret Santa, a match message and a reminder. Nothing else is sent. Texts go to mobile numbers in
          the United States and Canada.
        </p>
      </LegalSection>
      <LegalSection title="How you opt in">
        <p>
          On your invitation page, enter your mobile number and tick the unchecked box that reads:
        </p>
        <blockquote className="rounded-xl border-l-4 border-gold bg-white/70 px-4 py-3 text-sm">{consentLabel()}</blockquote>
        <p>
          Consent is not a condition of RSVPing or of any purchase. Hosts cannot sign you up for texts; they can only
          share a link with you from their own phone.
        </p>
      </LegalSection>
      <LegalSection title="Frequency and cost">
        <p>
          Message frequency varies, up to {MAX_MESSAGES_PER_EVENT} messages per event. Message and data rates may apply.
          Carriers are not liable for delayed or undelivered messages.
        </p>
      </LegalSection>
      <LegalSection title="Opting out and help">
        <p>
          Reply <strong>STOP</strong> (or UNSUBSCRIBE, CANCEL, END or QUIT) to any message to stop all texts; we&apos;ll
          send one final confirmation. Reply <strong>START</strong> to resubscribe. Reply <strong>HELP</strong> for help,
          or contact {contact}. You can also turn texts off on your invitation page.
        </p>
      </LegalSection>
      <LegalSection title="Privacy">
        <p>
          No mobile information will be shared with third parties or affiliates for marketing or promotional purposes.
          Text messaging originator opt-in data and consent won&apos;t be shared with any third parties. See our <a href="/privacy" className="font-semibold text-berry">Privacy Policy</a>.
        </p>
      </LegalSection>
      <LegalSection title="Sender">
        <p>{LEGAL.operator} · {LEGAL.site}</p>
      </LegalSection>
    </LegalPage>
  );
}
