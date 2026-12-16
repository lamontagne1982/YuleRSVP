import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { affiliateOn } from "@/lib/affiliate";
import { amazonWishlistOn } from "@/lib/amazon-server";
import { AMAZON_DISCLOSURE } from "@/lib/affiliate-shared";
import { LEGAL } from "@/lib/legal";
import { MAX_MESSAGES_PER_EVENT } from "@/lib/messaging/sms-copy";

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
          <li>Hosts can&apos;t sign guests up for texts. Only text guests marked Gets texts (they ticked the box themselves), and only about your party.</li>
          <li>You&apos;re responsible for what you write on your cards and for keeping your password safe.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Text messages and privacy">
        <p>
          Hosts send invitations by email first. On the invitation page a guest may tick an optional, unchecked box to
          join {LEGAL.brand} texts and enter their mobile number. Joining is one-time and covers every {LEGAL.brand}
          party: after that, any {LEGAL.brand} host who has that number may text party invitation links and optional
          reminders. Ticking the box is never required to RSVP. Message frequency varies per party: typically up to {MAX_MESSAGES_PER_EVENT} texts per party (the invitation link, a party-day reminder and a Secret Santa notice), plus one confirmation when you opt in. Msg &amp; data
          rates may apply. Reply STOP to cancel (this stops texts from every {LEGAL.brand} host), HELP for help. The full rules (what we send, how often, rates, STOP and HELP) are in our{" "}
          <a href="/sms-terms" className="font-semibold text-berry">SMS Terms</a>.
          How we handle personal information is in our <a href="/privacy" className="font-semibold text-berry">Privacy Policy</a>.
          Both are part of these terms.
        </p>
        <p>
          No mobile information will be shared with third parties or affiliates for marketing or promotional purposes.
          All the above categories exclude text messaging originator opt-in data and consent; this information won&apos;t be
          shared with any third parties.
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
      {affiliateOn() && (
        <LegalSection title="Shopping links">
          <p>
            When a guest views their match&apos;s wish list, some gift ideas may link to a store&apos;s search page. We may earn a
            small commission if you buy through those links. It never changes your price. {AMAZON_DISCLOSURE} Shopping
            links are never put in emails or text messages.
          </p>
        </LegalSection>
      )}
      {amazonWishlistOn() && (
        <LegalSection title="Amazon gift links">
          <p>
            Hosts can suggest Amazon products on a party, guests can add Amazon links to their wish lists, and invitations show a
            short list of popular gift ideas that open an Amazon search. These links open Amazon, where Amazon&apos;s own terms
            apply. As an Amazon Associate, {LEGAL.brand} earns from qualifying purchases. Your price is the same. Hosts and guests
            don&apos;t earn anything from these links. Prices shown on{" "}
            {LEGAL.brand} were typed by the person who added the gift and may have changed; Amazon shows the current price.
            Amazon links are never put in emails or text messages.
          </p>
        </LegalSection>
      )}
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
