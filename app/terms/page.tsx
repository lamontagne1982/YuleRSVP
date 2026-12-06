import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  const contact = LEGAL.contact();
  return (
    <LegalPage title="Terms of Service" updated={LEGAL.updated}>
      <p>
        These terms govern your use of {LEGAL.brand} ({LEGAL.site}), operated by {LEGAL.operator}. By creating an
        account or using an invitation, you agree to them.
      </p>
      <LegalSection title="Who can use it">
        <p>
          You must be at least {LEGAL.minAge} years old to create a host account. If you are under the age of majority
          where you live, a parent or guardian must agree to these terms.
        </p>
      </LegalSection>
      <LegalSection title="Hosts' responsibilities">
        <ul className="list-disc space-y-1 pl-5">
          <li>Only add people you know and who would expect to hear from you about your event.</li>
          <li>Don&apos;t use {LEGAL.brand} for spam, marketing, or anything unlawful, harassing or hateful.</li>
          <li>Texts from {LEGAL.brand} go only to guests who opt in themselves; don&apos;t ask us to text anyone else.</li>
          <li>You&apos;re responsible for what you write on your cards and for keeping your password safe.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Text messages and privacy">
        <p>
          Texts are sent only to guests who opt in on their own invitation. The rules for those texts (what we send,
          how often, rates, STOP and HELP) are in our <a href="/sms-terms" className="font-semibold text-berry">SMS Terms</a>.
          How we handle personal information is in our <a href="/privacy" className="font-semibold text-berry">Privacy Policy</a>.
          Both are part of these terms.
        </p>
      </LegalSection>
      <LegalSection title="Video rooms">
        <p>Be kind. Hosts can mute or remove participants. Don&apos;t record others without their permission.</p>
      </LegalSection>
      <LegalSection title="Your content">
        <p>
          You keep ownership of what you add. You give us permission to store and display it only to run the service
          for you and your guests.
        </p>
      </LegalSection>
      <LegalSection title="The service">
        <p>
          {LEGAL.brand} is provided “as is”, without warranties. We may change or discontinue features. To the extent
          the law allows, we are not liable for indirect or consequential damages, and our total liability is limited to
          the amount you paid us in the last 12 months (if any).
        </p>
      </LegalSection>
      <LegalSection title="Ending things">
        <p>
          You can delete your account at any time from Account. We may suspend accounts that break these terms.
        </p>
      </LegalSection>
      <LegalSection title="Contact">
        <p>{LEGAL.operator} · {contact}</p>
      </LegalSection>
    </LegalPage>
  );
}
