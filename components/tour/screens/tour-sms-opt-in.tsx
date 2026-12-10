"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { SMS_PRIVACY_URL, SMS_TERMS_URL } from "@/lib/messaging/sms-copy";
import { WalkHint } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";

/**
 * v6.12 tour copy of the invitation page's text opt-in (app/invite/[token]/sms-opt-in.tsx):
 * same wording, same unchecked box. Nothing is sent; ticking the box fills an example number.
 */
export function TourSmsOptIn({ data, update, act }: Pick<ScreenProps, "data" | "update" | "act">) {
  const [agreed, setAgreed] = useState(false);
  const [phone, setPhone] = useState("");
  const [on, setOn] = useState(Boolean(data.smsOptIn));
  if (on) {
    return (
      <section className="mt-6 rounded-2xl border-2 border-pine/30 bg-pine/5 p-4 sm:p-5" data-testid="sms-optin" data-tour="sms-optin">
        <h2 className="flex items-center gap-2 font-display text-lg text-pine">
          <Icon name="phone" className="h-5 w-5 text-berry" />
          Texts about parties are on
        </h2>
        <p className="mt-1 text-sm text-pine" role="status">
          You&apos;re in! A confirmation text is on its way (•••0147). Reply STOP to any text to cancel, or turn them off here.
        </p>
        <button type="button" className="btn btn-sm btn-outline mt-3">Turn off texts</button>
      </section>
    );
  }
  return (
    <section className="mt-6 rounded-2xl border-2 border-berry/40 bg-white p-3 shadow-sm sm:p-5" data-testid="sms-optin" data-tour="sms-optin">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg text-pine">
          <Icon name="phone" className="h-5 w-5 text-berry" />
          Get texts about parties
        </h2>
        <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold text-muted">Optional</span>
      </div>
      <p className="mt-1 text-sm text-muted">Your RSVP doesn&apos;t depend on this.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!agreed) return;
          setOn(true);
          update({ smsOptIn: true });
          act({ on: "click", target: "sms-join" });
          // A moment to read "Texts about parties are on" before the story moves on.
          window.setTimeout(() => act({ on: "event", target: "sms-opted-in" }), 1600);
        }}
        className="mt-3 grid gap-3"
        noValidate
      >
        <div className="flex items-start gap-2.5 rounded-xl bg-cream/60 p-2.5 sm:gap-3 sm:p-3" data-tour="sms-box">
          <input
            id="tour-sms-box"
            type="checkbox"
            checked={agreed}
            onChange={(e) => {
              setAgreed(e.target.checked);
              if (e.target.checked && !phone) setPhone("(802) 555-0147");
              act({ on: "click", target: "sms-box" });
            }}
            className="mt-0.5 h-5 w-5 shrink-0 accent-berry"
          />
          <label htmlFor="tour-sms-box" className="min-w-0 text-sm leading-relaxed text-pine [overflow-wrap:anywhere]">
            Join YuleRSVP texts to get party invitations and reminders. Msg &amp; data rates may apply. Reply STOP to cancel. Terms:{" "}
            <span className="font-medium text-berry underline">{SMS_TERMS_URL}</span> Privacy:{" "}
            <span className="font-medium text-berry underline">{SMS_PRIVACY_URL}</span>
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <label htmlFor="tour-sms-phone" className="grid gap-1 text-sm font-medium text-pine">
            Mobile number (US or Canada)
            <input id="tour-sms-phone" type="tel" placeholder="(555) 123-4567" value={phone} onChange={(e) => setPhone(e.target.value)} className="input w-full" maxLength={25} />
          </label>
          <button type="submit" disabled={!agreed} className="btn btn-primary w-full sm:w-auto" data-tour="sms-join">
            Join texts
          </button>
        </div>
        <WalkHint button="Join texts" />
      </form>
    </section>
  );
}
