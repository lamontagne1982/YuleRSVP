"use client";

import { publicHostName } from "@/lib/host-name";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { eraseMyDetails, setEmailOptOut, setSmsConsent } from "@/app/invite/[token]/actions";

export type GuestPreferences = {
  recipient_name: string;
  host_name: string | null;
  title: string | null;
  has_email: boolean;
  email_hint: string | null;
  email_opted_out: boolean;
  sms_opted_in: boolean;
  sms_phone_last4: string | null;
  erased: boolean;
};

export function PreferencesForm({ token, prefs }: { token: string; prefs: GuestPreferences }) {
  const [emailOff, setEmailOff] = useState(prefs.email_opted_out);
  const [smsOn, setSmsOn] = useState(prefs.sms_opted_in);
  const [erased, setErased] = useState(prefs.erased);
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const from = publicHostName(prefs.host_name) ? `${publicHostName(prefs.host_name)}'s` : "this";

  function toggleEmail() {
    start(async () => {
      const r = await setEmailOptOut(token, !emailOff);
      if (r.error) return void toast(r.error, "error");
      setEmailOff(!emailOff);
      toast(!emailOff ? "You're unsubscribed from YuleRSVP emails" : "Emails are back on");
    });
  }
  function textsOff() {
    start(async () => {
      const r = await setSmsConsent(token, false, "");
      if (r.error) return void toast(r.error, "error");
      setSmsOn(false);
      toast("Texts are off");
    });
  }
  function erase() {
    start(async () => {
      const r = await eraseMyDetails(token);
      if (r.error) return void toast(r.error, "error");
      setErased(true);
      setEmailOff(true);
      setSmsOn(false);
      toast("Your details were erased");
    });
  }

  return (
    <div className="mt-8 space-y-4">
      <div>
        <p className="text-xs font-semibold tracking-[0.24em] text-berry uppercase">Your preferences</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Hi {prefs.recipient_name}</h1>
        <p className="mt-1 text-sm text-muted">
          For {from} invitation{prefs.title ? `: ${prefs.title}` : ""}.{" "}
          <Link href={`/invite/${token}`} className="font-semibold text-berry hover:underline">
            Back to the invitation
          </Link>
        </p>
      </div>

      <section className="surface p-5" aria-labelledby="pref-email">
        <h2 id="pref-email" className="flex items-center gap-2 font-display text-lg font-semibold">
          <Icon name="mail" className="h-4 w-4 text-berry" />
          Email
        </h2>
        <p className="mt-1 text-sm text-muted">
          {emailOff
            ? `You won't get emails from YuleRSVP${prefs.email_hint ? ` at ${prefs.email_hint}` : ""}, from any host.`
            : prefs.has_email
              ? `Invitations and Secret Santa emails go to ${prefs.email_hint}.`
              : "Your host hasn't added an email for you."}
        </p>
        {(prefs.has_email || emailOff) && (
          <button type="button" onClick={toggleEmail} disabled={pending} className="btn btn-sm btn-outline mt-3">
            {emailOff ? "Resubscribe" : "Unsubscribe from all YuleRSVP emails"}
          </button>
        )}
      </section>

      <section className="surface p-5" aria-labelledby="pref-sms">
        <h2 id="pref-sms" className="flex items-center gap-2 font-display text-lg font-semibold">
          <Icon name="phone" className="h-4 w-4 text-berry" />
          Texts
        </h2>
        <p className="mt-1 text-sm text-muted">
          {smsOn
            ? `YuleRSVP texts are on${prefs.sms_phone_last4 ? ` for •••${prefs.sms_phone_last4}` : ""}. Turning them off (or replying STOP to any text) stops texts from every YuleRSVP host.`
            : "You're not getting YuleRSVP texts on this invitation. To join, tick the \u201cGet texts about parties\u201d box on your invitation page. It's optional."}
        </p>
        {smsOn && (
          <button type="button" onClick={textsOff} disabled={pending} className="btn btn-sm btn-outline mt-3">
            Turn off texts
          </button>
        )}
      </section>

      <section className="surface p-5" aria-labelledby="pref-erase">
        <h2 id="pref-erase" className="flex items-center gap-2 font-display text-lg font-semibold">
          <Icon name="shield" className="h-4 w-4 text-berry" />
          Erase my details
        </h2>
        {erased ? (
          <p className="mt-1 text-sm text-muted">
            Done. Your note, wishlist, mailing address and phone were removed, and you won&apos;t get emails or texts from
            YuleRSVP. Your host still sees your name and reply on their guest list; ask them to remove you entirely.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">
              Removes your note, Secret Santa wishlist, mailing address and phone number, and stops all emails and texts.
              Your name and reply stay with your host (they added you), and they can remove you.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {confirming ? (
                <>
                  <button type="button" onClick={erase} disabled={pending} className="btn btn-sm btn-primary">
                    {pending ? "Erasing…" : "Yes, erase my details"}
                  </button>
                  <button type="button" onClick={() => setConfirming(false)} className="btn btn-sm btn-ghost">
                    Cancel
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirming(true)} className="btn btn-sm btn-outline">
                  Erase my details
                </button>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
