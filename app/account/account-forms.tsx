"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { UsernameField, type UsernameState } from "@/components/auth/username-field";
import { toast } from "@/components/toaster";
import { changeEmailAction, updateProfileAction } from "./actions";

function Note({ ok, text }: { ok: boolean; text: string }) {
  return (
    <p role={ok ? "status" : "alert"} className={`rounded-xl px-3.5 py-2.5 text-sm ${ok ? "bg-pine/10 text-pine" : "bg-berry/10 text-berry"}`}>
      {text}
    </p>
  );
}

export function ProfileForm({
  displayName,
  username,
  usernamesReady,
}: {
  displayName: string;
  username: string;
  usernamesReady: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(displayName);
  const [handle, setHandle] = useState(username);
  const [state, setState] = useState<UsernameState>(username ? "available" : "idle");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = name !== displayName || handle !== username;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (state === "taken" || state === "invalid") return;
        start(async () => {
          const r = await updateProfileAction({ displayName: name, username: usernamesReady ? handle : username });
          setResult(r);
          if (r.ok) {
            toast("Profile saved");
            router.refresh();
          }
        });
      }}
    >
      <label className="field-label">
        Display name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" className="input" />
      </label>
      {usernamesReady ? (
        <UsernameField value={handle} onChange={setHandle} onStateChange={setState} current={username || null} />
      ) : (
        <p className="rounded-xl bg-gold/15 px-3.5 py-2.5 text-sm text-gold-900">
          Usernames turn on after you run <code>migrations/003_v5.sql</code> in Supabase.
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
