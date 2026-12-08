"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { UsernameField, type UsernameState } from "@/components/auth/username-field";
import { toast } from "@/components/toaster";
import { Icon } from "@/components/icons";
import { changeEmailAction, deleteAccountAction, setTutorialDoneAction, updateProfileAction } from "./actions";

function Note({ ok, text }: { ok: boolean; text: string }) {
  return (
    <p role={ok ? "status" : "alert"} className={`rounded-xl px-3.5 py-2.5 text-sm ${ok ? "bg-pine/10 text-pine" : "bg-berry/10 text-berry"}`}>
      {text}
    </p>
  );
}

function previewName(first: string, last: string): string {
  const f = first.trim();
  if (!f) return "your name";
  const l = last.trim();
  return `“${l ? `${f} ${l.charAt(0).toUpperCase()}.` : f}”`;
}

export function ProfileForm({
  firstName,
  lastName,
  username,
  usernamesReady,
}: {
  firstName: string;
  lastName: string;
  username: string;
  usernamesReady: boolean;
}) {
  const router = useRouter();
  const [first, setFirst] = useState(firstName);
  const [last, setLast] = useState(lastName);
  const [handle, setHandle] = useState(username);
  const [state, setState] = useState<UsernameState>(username ? "available" : "idle");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = first !== firstName || last !== lastName || handle !== username;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (state === "taken" || state === "invalid") return;
        start(async () => {
          const r = await updateProfileAction({ firstName: first, lastName: last, username: usernamesReady ? handle : username });
          setResult(r);
          if (r.ok) {
            toast("Profile saved");
            router.refresh();
          }
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field-label">
          First name
          <input value={first} onChange={(e) => setFirst(e.target.value)} maxLength={40} autoComplete="given-name" required className="input" />
        </label>
        <label className="field-label">
          Last name
          <input value={last} onChange={(e) => setLast(e.target.value)} maxLength={40} autoComplete="family-name" className="input" />
        </label>
      </div>
      <p className="-mt-1 text-xs text-muted">
        Guests see {previewName(first, last)} on link previews and your full name on their own invitation.
      </p>
      {usernamesReady ? (
        <UsernameField value={handle} onChange={setHandle} onStateChange={setState} current={username || null} />
      ) : (
        <p className="rounded-xl bg-gold/15 px-3.5 py-2.5 text-sm text-gold-900">
          Usernames aren&apos;t available yet. You can still sign in with your email.
        </p>
      )}
      {result && <Note ok={result.ok} text={result.message} />}
      <button type="submit" disabled={pending || !dirty || state === "checking"} className="btn btn-primary">
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}

export function EmailForm({ current }: { current: string }) {
  const [email, setEmail] = useState(current);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => setResult(await changeEmailAction(email)));
      }}
    >
      <label className="field-label">
        Email address
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="input" />
      </label>
      {result && <Note ok={result.ok} text={result.message} />}
      <button type="submit" disabled={pending || email.trim().toLowerCase() === current.toLowerCase()} className="btn btn-outline">
        {pending ? "Sending…" : "Change email"}
      </button>
    </form>
  );
}

export function DeleteAccountForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();

  if (result?.ok) {
    return <Note ok text={result.message} />;
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn btn-outline w-full text-berry">
        Delete my account…
      </button>
    );
  }
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const r = await deleteAccountAction(text);
          setResult(r);
          if (r.ok) {
            toast("Account deleted");
            window.setTimeout(() => {
              router.replace("/");
              router.refresh();
            }, 1800);
          }
        });
      }}
    >
      <p className="text-sm text-muted">
        This permanently deletes every card, guest list, reply, Secret Santa draw and contact, then your sign-in. Guests&apos;
        links stop working. This can&apos;t be undone.
      </p>
      <label className="field-label">
        Type DELETE to confirm
        <input value={text} onChange={(e) => setText(e.target.value)} className="input" autoComplete="off" />
      </label>
      {result && !result.ok && <Note ok={false} text={result.message} />}
      <div className="flex gap-2">
        <button type="submit" disabled={pending || text.trim().toUpperCase() !== "DELETE"} className="btn btn-primary">
          {pending ? "Deleting…" : "Delete forever"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}

export function ReplayTourButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setTutorialDoneAction(false);
          router.push("/dashboard?tour=1");
        })
      }
      className="btn btn-outline w-full"
    >
      <Icon name="play" className="h-4 w-4" />
      {pending ? "Starting…" : "Replay the quick tour"}
    </button>
  );
}
