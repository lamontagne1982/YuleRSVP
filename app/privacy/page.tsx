import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { affiliateOn } from "@/lib/affiliate";
import { amazonWishlistOn } from "@/lib/amazon-server";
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
          <li><strong>Guests:</strong> the name, email or phone your host entered; your RSVP and note; a mobile number you give if you choose to join {LEGAL.brand} texts on an invitation page, with the date, time, wording and page of your opt-in; and, only if you add them, a Secret Santa wishlist and a mailing address for gifts.</li>
          <li><strong>Shared invite links:</strong> if a host shares one link for a party, the phone number or email you type to open it is used only to find your invitation on that host&apos;s guest list. If you ask to be added, your name and that phone or email go to the host as a request. To stop guessing, we keep a keyed one-way hash of your IP address with each try, deleted within a day, and count visits and replies that came through the link (without your IP).</li>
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
          You get {LEGAL.brand} texts only if you choose them: on an invitation page, tick the optional, unchecked
          “Join {LEGAL.brand} texts” box and enter your mobile number. It isn&apos;t required to RSVP. We send one
          confirmation text when you opt in. Your opt-in is one-time and site-wide: any {LEGAL.brand} host who has your
          number (because you gave it on their invitation, or they saved it for you) may then text you party invitation
          links and optional reminders, such as a party-day reminder or a Secret Santa notice. Hosts see only whether a
          number on their own guest list is opted in, never where or when you opted in. Message frequency varies per party: typically up to {MAX_MESSAGES_PER_EVENT} texts per party (the invitation link, a party-day reminder and a Secret Santa notice), plus one confirmation when you opt in. Msg &amp; data rates
          may apply. Reply STOP to any text to opt out of all {LEGAL.brand} texts, START to resubscribe, or HELP for
          help. See the <a href="/sms-terms" className="font-semibold text-berry">SMS Terms</a>.
        </p>
      </LegalSection>
      <LegalSection title="Things shared during a party">
        <p>
          In a virtual gathering, the host and guests can share recipes, notes, links, photos and PDFs (such as slides).
          They are saved with that party so its host and invited guests can see them later on the invitation; nobody else
          can. Photos and PDFs are stored privately and are only shown after we check the invitation. The host can remove
          anything, and you can remove what you shared. Erasing your details from an invitation also removes what you
          shared there. Please share only what you&apos;re happy for the whole party to see.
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
      {affiliateOn() && (
        <LegalSection title="Shopping links">
          <p>
            Gift idea shopping links go to a store&apos;s search page for the idea (for example &ldquo;Cozy socks&rdquo;). We
            don&apos;t send stores your name, email, phone, invitation or anything about you or your match. We count clicks
            per store and idea only, with no personal information.
          </p>
        </LegalSection>
      )}
      {amazonWishlistOn() && (
        <LegalSection title="Amazon gift links">
          <p>
            Amazon gift links carry only the product (or the search words) and {LEGAL.brand}&apos;s own Amazon Associates tag. We
            don&apos;t send Amazon your name, email, phone, invitation or anything about you or your match. We count clicks with
            no personal information. Once you&apos;re on Amazon, Amazon&apos;s privacy notice applies.
          </p>
        </LegalSection>
      )}
      <LegalSection title="Your choices">
        <ul className="list-disc space-y-1 pl-5">
          <li>Guests can unsubscribe from emails, turn off texts or erase their details from the “Email preferences &amp; your data” link on any invitation.</li>
          <li>Hosts can delete their account, cards and contacts at any time from Account.</li>
          <li>Ask us for a copy or deletion of your data at {contact}.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Retention">
        <p>
          Cards and replies stay until the host deletes them or their account. Opt-in and opt-out records (your email or number,
          the date and the wording you agreed to) are kept so we can prove consent and keep honoring opt-outs.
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
