import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";
import { MAX_MESSAGES_PER_EVENT } from "@/lib/messaging/sms-copy";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  const contact = LEGAL.contact();
  return (
    <LegalPage title="Privacy Policy" updated={LEGAL.updated}>
      <p>
        {LEGAL.brand} ({LEGAL.site}) is operated by {LEGAL.operator}. It lets hosts send party invitations and collect
        RSVPs. This policy explains what we collect, why, and the choices you have.
      </p>
      <LegalSection title="What we collect">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Hosts:</strong> your email, optional username and display name, and the cards, guest lists and contacts you create.</li>
          <li><strong>Guests:</strong> the name, email or phone your host entered; your RSVP and note; a mobile number your host enters to text you the invitation; and, only if you add them, a Secret Santa wishlist and a mailing address for gifts.</li>
          <li><strong>Video rooms:</strong> audio and video are relayed live to other guests and are not recorded by {LEGAL.brand}.</li>
          <li><strong>Technical:</strong> sign-in cookies and basic server logs needed to run the service.</li>
        </ul>
      </LegalSection>
      <LegalSection title="How we use it">
        <p>
          Only to run invitations: delivering them, showing your reply to your host, Secret Santa draws, reminders you
          asked for, and keeping the service secure. We do not sell personal information or use it for advertising.
        </p>
      </LegalSection>
      <LegalSection title="Text messages">
        <p>
          {LEGAL.brand} texts are started by your host. When a host enters your mobile number and chooses to text you
          the invitation, {LEGAL.brand} sends one message asking you to reply YES. Nothing else is sent unless you reply
          YES. After you reply YES, you get your invitation link, and then only the messages or reminders the host
          chooses to send for that party (such as a party-day reminder or a Secret Santa notice). Message frequency
          varies, up to {MAX_MESSAGES_PER_EVENT} messages per event. Msg &amp; data rates may apply. Reply STOP to any
          text to opt out, or HELP for help. Your host can resend the YES request at most twice, never after you reply
          STOP. See the <a href="/sms-terms" className="font-semibold text-berry">SMS Terms</a>.
        </p>
      </LegalSection>
      <LegalSection title="Who we share it with">
        <p>
          Your host sees your reply and note. Secret Santa matches are seen only by the giver; a mailing address you add
          is shown only to the person who drew you, never to the host. We use service providers to run {LEGAL.brand}:
          Vercel (hosting), Supabase (database and sign-in), Resend (email), Twilio (texts) and LiveKit (video). They
          process data on our behalf. We may disclose information if required by law.
        </p>
        <p>
          No mobile information will be shared with third parties or affiliates for marketing or promotional purposes.
          All the above categories exclude text messaging originator opt-in data and consent; this information won&apos;t be
          shared with any third parties.
        </p>
      </LegalSection>
      <LegalSection title="Your choices">
        <ul className="list-disc space-y-1 pl-5">
          <li>Guests can unsubscribe from emails, turn off texts or erase their details from the “Email preferences &amp; your data” link on any invitation.</li>
          <li>Hosts can delete their account, cards and contacts at any time from Account.</li>
          <li>Ask us for a copy or deletion of your data at {contact}.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Retention">
        <p>
          Cards and replies stay until the host deletes them or their account. Opt-out records (your email or number and
          the date) are kept so we can keep honoring them.
        </p>
      </LegalSection>
      <LegalSection title="Children">
        <p>
          Host accounts are for people {LEGAL.minAge} or older. We do not knowingly collect information from children
          under {LEGAL.minAge}; if you believe we have, contact us and we will delete it.
        </p>
      </LegalSection>
      <LegalSection title="Contact">
        <p>{LEGAL.operator} · {contact}</p>
      </LegalSection>
    </LegalPage>
  );
}
