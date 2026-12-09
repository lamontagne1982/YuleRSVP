import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Snowfall } from "@/components/snowfall";
import { normalizeInvite } from "@/lib/invite";
import type { PublicInvite } from "@/lib/types";
import { DemoInviteCard } from "./demo-invite-card";

/**
 * Temporary public demo invitation for the Twilio A2P campaign review.
 * https://www.yulersvp.com/invite/demo
 *
 * A static route, so it wins over the dynamic /invite/[token] route. It is fully
 * static sample data: no database call, no login, and the RSVP and text opt-in
 * on it are demo-only (they never save anything or send a text).
 * To remove it later, delete the folder app/invite/demo/.
 */
export const metadata: Metadata = {
  title: "Demo invitation",
  robots: { index: false, follow: false },
};

const DEMO_INVITE: PublicInvite = normalizeInvite({
  recipient_name: "Alex",
  title: "Holiday Party",
  category: "christmas",
  design: "xmas_wreath",
  effect: "none",
  effect_intensity: "medium",
  effect_sound: false,
  honoree_name: null,
  honoree_age: null,
  delivery_style: "static_image",
  greeting: "Join us for a festive evening of good food, carols and holiday cheer!",
  party_address: "The Garden Room, 100 Example Street, Springfield",
  party_date: "2026-12-19",
  party_time: "18:00",
  party_end_time: "21:00",
  timezone: "America/New_York",
  special_instructions: "Ugly sweaters welcome. Please let us know about any food allergies in your note.",
  host_name: "Daniel",
  rsvp_status: "pending",
  rsvp_mode: null,
  rsvp_note: null,
  party_in_person: true,
  in_person: true,
  live_room_enabled: false,
  virtual_opens_minutes: 30,
  sms: { opted_in: false, phone_last4: null, opted_out: false },
  email_opted_out: false,
});

export default function DemoInvitePage() {
  return (
    <div
      className="relative flex min-h-screen flex-col overflow-hidden bg-pine-950 text-cream"
      data-category="christmas"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.55),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(122,31,31,0.3),transparent_60%)]" />
      <Snowfall count={30} />
      <main className="relative flex flex-1 flex-col items-center px-4 pt-8 pb-12">
        <div className="mt-4 w-full max-w-[32rem]">
          <DemoInviteCard invite={DEMO_INVITE} />
        </div>
      </main>
      <footer className="relative flex justify-center pb-6">
        <Link href="/" className="opacity-70 transition hover:opacity-100" aria-label="Made with YuleRSVP">
          <span className="flex items-center gap-2 text-xs text-cream/70">
            Made with <Logo tone="light" size="sm" />
          </span>
        </Link>
      </footer>
    </div>
  );
}
