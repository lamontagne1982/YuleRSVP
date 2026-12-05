"use client";

import { Room, Track } from "livekit-client";
import Link from "next/link";
import { useState } from "react";
import type { LiveTestResponse } from "@/app/api/live/test/route";
import { Icon } from "@/components/icons";
import { DevicePreview, useDevicePreview } from "@/components/live/lobby";
import { LiveTopBar } from "@/components/live/shared";

type StepState = "waiting" | "running" | "ok" | "fail";
type Step = { id: string; label: string; state: StepState; detail?: string };

const STEPS: Omit<Step, "state">[] = [
  { id: "settings", label: "Video settings found" },
  { id: "server", label: "Video service reachable and keys accepted" },
  { id: "connect", label: "Joined a private test room" },
  { id: "publish", label: "Sent your camera and mic" },
  { id: "leave", label: "Left the test room" },
];

function StatusDot({ state }: { state: StepState }) {
  if (state === "running") return <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-gold-300" />;
  if (state === "ok")
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pine-600 text-cream">
        <Icon name="check" className="h-3 w-3" strokeWidth={3} />
      </span>
    );
  if (state === "fail")
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-berry text-cream">
        <Icon name="x" className="h-3 w-3" strokeWidth={3} />
      </span>
    );
  return <span className="h-2.5 w-2.5 rounded-full bg-white/20" />;
}

function serverProblem(r: LiveTestResponse): string {
  if (r.missing.length) return `Missing: ${r.missing.join(", ")}. Add them to .env.local (and Vercel), then restart.`;
  if (!r.urlOk) return "NEXT_PUBLIC_LIVEKIT_URL should start with wss://";
  if (r.server === "rejected") return "The video service rejected the API key or secret. Copy them again.";
  if (r.server === "timeout") return "The video service didn't answer in time. Check the URL.";
  if (r.server === "unreachable") return "Couldn't reach the video service. Check NEXT_PUBLIC_LIVEKIT_URL.";
  return r.error ?? "Something went wrong.";
}

function ConnectionTest({ videoDeviceId, audioDeviceId }: { videoDeviceId: string; audioDeviceId: string }) {
  const [steps, setSteps] = useState<Step[]>(STEPS.map((s) => ({ ...s, state: "waiting" })));
  const [running, setRunning] = useState(false);
  const [verdict, setVerdict] = useState<"pass" | "fail" | null>(null);

  const mark = (id: string, state: StepState, detail?: string) =>
    setSteps((list) => list.map((s) => (s.id === id ? { ...s, state, detail } : s)));

  async function run() {
    setRunning(true);
    setVerdict(null);
    setSteps(STEPS.map((s) => ({ ...s, state: "waiting" })));
    const started = performance.now();
    let room: Room | null = null;
    try {
      mark("settings", "running");
      const res = await fetch("/api/live/test", { method: "POST" });
      const r = (await res.json()) as LiveTestResponse;
      if (!r.configured || !r.urlOk) {
        mark("settings", "fail", serverProblem(r));
        throw new Error("settings");
      }
      mark("settings", "ok");
      mark("server", "running");
      if (r.server !== "ok" || !r.token || !r.serverUrl) {
        mark("server", "fail", serverProblem(r));
        throw new Error("server");
      }
      mark("server", "ok");

      mark("connect", "running");
      room = new Room({ adaptiveStream: false, dynacast: false });
      const t0 = performance.now();
      await Promise.race([
        room.connect(r.serverUrl, r.token),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 15000)),
      ]);
      mark("connect", "ok", `Connected in ${Math.round(performance.now() - t0)} ms`);

      mark("publish", "running");
      const sent: string[] = [];
      const problems: string[] = [];
      try {
        await room.localParticipant.setCameraEnabled(true, videoDeviceId ? { deviceId: videoDeviceId } : undefined);
        if (room.localParticipant.getTrackPublication(Track.Source.Camera)) sent.push("camera");
      } catch {
        problems.push("camera");
      }
      try {
        await room.localParticipant.setMicrophoneEnabled(true, audioDeviceId ? { deviceId: audioDeviceId } : undefined);
        if (room.localParticipant.getTrackPublication(Track.Source.Microphone)) sent.push("mic");
      } catch {
        problems.push("mic");
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
      if (sent.length === 0) {
        mark("publish", "fail", "Connected, but your browser didn't share the camera or mic. Allow them and try again.");
        throw new Error("publish");
      }
      mark(
        "publish",
        problems.length ? "fail" : "ok",
        problems.length ? `Sent your ${sent.join(" and ")}, but not your ${problems.join(" or ")}.` : "Camera and mic both sent",
      );

      mark("leave", "running");
      await room.disconnect();
      room = null;
      mark("leave", "ok", `Whole test took ${((performance.now() - started) / 1000).toFixed(1)} s`);
      setVerdict(problems.length ? "fail" : "pass");
    } catch (error) {
      const msg = (error as Error)?.message;
      if (msg === "timeout" || (msg && !["settings", "server", "publish"].includes(msg))) {
        setSteps((list) =>
          list.map((s) =>
            s.state === "running"
              ? { ...s, state: "fail", detail: "Couldn't connect. A firewall or VPN may be blocking video. Try another network." }
              : s,
          ),
        );
      }
      setVerdict("fail");
    } finally {
      if (room) await room.disconnect().catch(() => {});
      setRunning(false);
    }
  }

  return (
    <div>
      <ol className="space-y-2.5">
        {steps.map((s) => (
          <li key={s.id} className="flex items-start gap-3">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
              <StatusDot state={s.state} />
            </span>
            <span className="min-w-0">
              <span className={`block text-sm ${s.state === "waiting" ? "text-cream/50" : "text-cream"}`}>{s.label}</span>
              {s.detail && (
                <span className={`block text-xs ${s.state === "fail" ? "text-gold-300" : "text-cream/55"}`}>{s.detail}</span>
              )}
            </span>
          </li>
        ))}
      </ol>
      {verdict === "pass" && (
        <p role="status" className="mt-4 rounded-xl bg-pine-600/40 px-4 py-3 text-sm text-cream ring-1 ring-pine-600">
          Video is working. Guests will be able to see and hear you.
        </p>
      )}
      <button type="button" onClick={run} disabled={running} className="btn btn-gold mt-5 w-full">
        {running ? "Testing…" : verdict ? "Run the test again" : "Start test room"}
      </button>
      <p className="mt-2 text-xs text-cream/50">Only you are in the test room. It closes by itself.</p>
    </div>
  );
}

export function CheckClient({
  backHref,
  isHost,
  configured,
}: {
  backHref: string | null;
  isHost: boolean;
  configured: boolean;
}) {
  const preview = useDevicePreview();
  const { camOn, camError, micOn, micError, videoTrack, audioTrack, level } = preview;

  const camStatus = !camOn
    ? { ok: false, text: "Camera is off" }
    : camError === "blocked"
      ? { ok: false, text: "Blocked. Allow the camera in your browser's site settings." }
      : camError
        ? { ok: false, text: "No camera found" }
        : videoTrack
          ? { ok: true, text: "Working. You should see yourself." }
          : { ok: false, text: "Starting…" };
  const micStatus = !micOn
    ? { ok: false, text: "Microphone is off" }
    : micError === "blocked"
      ? { ok: false, text: "Blocked. Allow the microphone in your browser's site settings." }
      : micError
        ? { ok: false, text: "No microphone found" }
        : audioTrack
          ? level > 0.15
            ? { ok: true, text: "We can hear you" }
            : { ok: true, text: "Say something: the bars should move" }
          : { ok: false, text: "Starting…" };

  return (
    <div className="relative min-h-dvh overflow-hidden bg-pine-950 text-cream">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.45),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(122,31,31,0.22),transparent_65%)]" />
      <LiveTopBar
        title="Test camera & mic"
        subtitle="Before the gathering"
        right={
          backHref ? (
            <Link href={backHref} className="btn btn-sm btn-ghost-light">
              <Icon name="chevronRight" className="h-3.5 w-3.5 rotate-180" />
              Back
            </Link>
          ) : null
        }
      />
      <main className="relative mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 pt-4 pb-12 lg:flex-row lg:items-start lg:gap-12">
        <div className="w-full lg:flex-1">
          <DevicePreview preview={preview} displayName="You" />
        </div>
        <div className="w-full space-y-5 lg:max-w-sm">
          <section className="rounded-3xl bg-white/[0.05] p-5 ring-1 ring-white/10">
            <h1 className="font-display text-2xl font-semibold">How do you look and sound?</h1>
            <p className="mt-1 text-sm text-cream/60">Nothing here is recorded or sent anywhere.</p>
            <dl className="mt-4 space-y-3">
              {[
                { label: "Camera", icon: "video" as const, ...camStatus },
                { label: "Microphone", icon: "mic" as const, ...micStatus },
              ].map((row) => (
                <div key={row.label} className="flex items-start gap-3">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${row.ok ? "bg-pine-600/60 text-cream" : "bg-white/10 text-gold-300"}`}
                  >
                    <Icon name={row.icon} className="h-4 w-4" />
                  </span>
                  <div>
                    <dt className="text-sm font-semibold">{row.label}</dt>
                    <dd className="text-xs text-cream/65">{row.text}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>

          {isHost ? (
            <section id="connection" className="scroll-mt-6 rounded-3xl bg-white/[0.05] p-5 ring-1 ring-white/10">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold">Connection test</h2>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${configured ? "bg-pine-600/50 text-cream" : "bg-gold/20 text-gold-300"}`}
                >
                  {configured ? "Video set up" : "Not set up"}
                </span>
              </div>
              <p className="mt-1 mb-4 text-sm text-cream/60">
                Joins a real video room on your own, sends your camera and mic, and leaves. Use it after setting up video.
              </p>
              <ConnectionTest videoDeviceId={preview.videoDeviceId} audioDeviceId={preview.audioDeviceId} />
            </section>
          ) : (
            <section className="rounded-3xl bg-white/[0.05] p-5 text-sm text-cream/70 ring-1 ring-white/10">
              <p>
                If you can see yourself and the bars move when you talk, you&apos;re ready. On the day, open your invitation
                and press <strong className="text-cream">Join the gathering</strong>.
              </p>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
