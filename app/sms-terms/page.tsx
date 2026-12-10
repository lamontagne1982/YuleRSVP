import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";
import { CONSENT_LABEL, invitationSms, MAX_MESSAGES_PER_EVENT, optInWelcomeSms, reminderSms, santaSms } from "@/lib/messaging/sms-copy";

export const metadata: Metadata = { title: "SMS Terms" };

const SAMPLE_TOKEN = "your-private-link";
/** v6.12: the registered samples are signed with a host's name; texts use the party host's name. */
const SAMPLE_HOST = "Daniel LaMontagne";

export default function SmsTermsPage() {
  const contact = LEGAL.contact();
  const quote = "rounded-xl border-l-4 border-gold bg-white/70 px-4 py-3 text-sm break-words";
  return (
    <LegalPage title="SMS Terms" updated={LEGAL.updated}>
      <LegalSection title="Program">
        <p>
          <strong>{LEGAL.brand} party texts.</strong> Party invitation links and optional reminders from hosts who use{" "}
          {LEGAL.brand}, sent only to people who opted in. No marketing. Texts go to mobile numbers in the United States
          and Canada.
        </p>
      </LegalSection>
      <LegalSection title="How you opt in">
        <p>
          Your host emails you the invitation. On the invitation page, under the RSVP buttons, there&apos;s an optional
          “Get texts about parties” box. It starts unchecked. To join, tick it, enter your mobile number and tap Join
          texts. The checkbox reads:
        </p>
        <blockquote className={quote}>{CONSENT_LABEL}</blockquote>
        <p>
          Opting in is not required to RSVP, attend or buy anything. It&apos;s one-time and site-wide: after you opt in,
          any {LEGAL.brand} host who has your number may text you party invitations and optional reminders until you
          reply STOP.
        </p>
      </LegalSection>
      <LegalSection title="What we send">
        <p>Once, right after you opt in:</p>
        <blockquote className={quote}>{optInWelcomeSms(SAMPLE_HOST)}</blockquote>
        <p>Then, only when a host chooses to send them:</p>
        <blockquote className={quote}>{invitationSms(SAMPLE_TOKEN, SAMPLE_HOST)}</blockquote>
        <blockquote className={quote}>{reminderSms("7pm", SAMPLE_TOKEN, SAMPLE_HOST)}</blockquote>
        <blockquote className={quote}>{santaSms(SAMPLE_TOKEN, SAMPLE_HOST)}</blockquote>
        <p>These are the only texts {LEGAL.brand} sends, apart from the standard replies to STOP, START and HELP.</p>
      </LegalSection>
      <LegalSection title="Frequency and cost">
        <p>
          Message frequency varies per party: typically up to {MAX_MESSAGES_PER_EVENT} texts per party (the invitation
          link, a party-day reminder and a Secret Santa notice), plus one confirmation when you opt in. Msg &amp; data
          rates may apply. Carriers are not liable for delayed or undelivered messages.
        </p>
      </LegalSection>
      <LegalSection title="Opting out and help">
        <p>
          Reply <strong>STOP</strong> (or STOPALL, UNSUBSCRIBE, CANCEL, END or QUIT) to any message to stop all texts
          from {LEGAL.brand}, from every host; you&apos;ll get one final confirmation. Reply <strong>START</strong> to
          resubscribe. Reply <strong>HELP</strong> for help, or contact {contact}. You can also turn texts off on your
          invitation page or from the “Email preferences &amp; your data” link.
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
