"use client";

import { useMediaDevices, usePreviewTracks } from "@livekit/components-react";
import { WhosIn, useWhosIn } from "@/components/party-day";
import { Track, type LocalAudioTrack, type LocalVideoTrack } from "livekit-client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { useNow } from "@/components/use-now";
import { firstName } from "@/lib/share";
import { DockButton, FrameDecor } from "./shared";

export type LobbyChoices = {
  camOn: boolean;
  micOn: boolean;
  videoDeviceId: string;
  audioDeviceId: string;
  /** Name-tag line, e.g. "Grandma · Boston". */
  from: string;
  /** Host only: this device shows the room. */
  partyCam: boolean;
};

function useMicLevel(track: LocalAudioTrack | undefined): number {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!track) return;
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(new MediaStream([track.mediaStreamTrack]));
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    let last = 0;
    const tick = (t: number) => {
      frame = requestAnimationFrame(tick);
      if (t - last < 80) return;
      last = t;
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (const v of data) sum += v;
      setLevel(Math.min(1, sum / data.length / 70));
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      source.disconnect();
      void ctx.close();
      setLevel(0);
    };
  }, [track]);
  return level;
}

function DevicePicker({
  icon,
  label,
  devices,
  value,
  onChange,
}: {
  icon: "video" | "mic";
  label: string;
  devices: MediaDeviceInfo[];
  value: string;
  onChange: (id: string) => void;
}) {
  const usable = devices.filter((d) => d.deviceId);
  return (
    <label className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white/[0.06] px-3.5 py-2.5 ring-1 ring-white/10 focus-within:ring-gold/60">
      <Icon name={icon} className="h-4 w-4 shrink-0 text-gold-300" />
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={usable.length === 0}
        className="min-w-0 flex-1 truncate bg-transparent text-sm text-cream outline-none [&>option]:text-pine"
      >
        {usable.length === 0 && <option value="">{label}: default</option>}
        {usable.map((d, i) => (
          <option key={d.deviceId} value={d.deviceId}>
            {d.label || `${label} ${i + 1}`}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Camera + mic preview state: device pickers, tracks, mic level. Used by the lobby and /check. */
export function useDevicePreview() {
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [videoDeviceId, setVideoDeviceId] = useState("");
  const [audioDeviceId, setAudioDeviceId] = useState("");
  const [camError, setCamError] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const videoOptions = useMemo(
    () => ({ video: camOn ? (videoDeviceId ? { deviceId: videoDeviceId } : { facingMode: "user" as const }) : false }),
    [camOn, videoDeviceId],
  );
  const audioOptions = useMemo(
    () => ({ audio: micOn ? (audioDeviceId ? { deviceId: audioDeviceId } : true) : false }),
    [micOn, audioDeviceId],
  );
  // Stable callbacks: usePreviewTracks restarts the devices whenever its onError changes.
  const onCamError = useCallback((e: Error) => setCamError(e.name === "NotAllowedError" ? "blocked" : "unavailable"), []);
  const onMicError = useCallback((e: Error) => setMicError(e.name === "NotAllowedError" ? "blocked" : "unavailable"), []);
  const videoTracks = usePreviewTracks(videoOptions, onCamError);
  const audioTracks = usePreviewTracks(audioOptions, onMicError);
  const videoTrack = videoTracks?.find((t) => t.kind === Track.Kind.Video) as LocalVideoTrack | undefined;
  const audioTrack = audioTracks?.find((t) => t.kind === Track.Kind.Audio) as LocalAudioTrack | undefined;
  const level = useMicLevel(audioTrack);

  const cameras = useMediaDevices({ kind: "videoinput" });
  const mics = useMediaDevices({ kind: "audioinput" });

  const videoEl = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = videoEl.current;
    if (!el || !videoTrack) return;
    videoTrack.attach(el);
    return () => {
      videoTrack.detach(el);
    };
  }, [videoTrack]);

  return {
    camOn, setCamOn, micOn, setMicOn, videoDeviceId, setVideoDeviceId, audioDeviceId, setAudioDeviceId,
    camError, setCamError, micError, setMicError, videoTrack, audioTrack, level, cameras, mics, videoEl,
  };
}

export type DevicePreviewState = ReturnType<typeof useDevicePreview>;

/** The mirrored camera preview with mic meter, toggles and device pickers. */
export function DevicePreview({ preview, displayName }: { preview: DevicePreviewState; displayName: string }) {
  const {
    camOn, setCamOn, micOn, setMicOn, videoDeviceId, setVideoDeviceId, audioDeviceId, setAudioDeviceId,
    camError, setCamError, micError, setMicError, videoTrack, audioTrack, level, cameras, mics, videoEl,
  } = preview;
  const showVideo = camOn && videoTrack && !camError;
  return (
      <div className="w-full max-w-md lg:max-w-xl lg:flex-1">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[1.6rem] bg-pine-900 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)] ring-1 ring-gold/30 sm:aspect-video">
          {showVideo ? (
            <video ref={videoEl} muted playsInline autoPlay className="h-full w-full -scale-x-100 object-cover" />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(45,92,69,0.55),transparent_70%)] text-center">
              <Avatar name={displayName} className="h-24 w-24 text-3xl ring-4 ring-gold/40" />
              <p className="mt-4 max-w-[16rem] text-sm text-cream/70">
                {camError === "blocked"
                  ? "Your browser blocked the camera. Allow it in site settings, or join without video."
                  : camError
                    ? "No camera found. You can still join with audio."
                    : camOn
                      ? "Starting camera…"
                      : "Camera is off"}
              </p>
            </div>
          )}
          <FrameDecor />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/60 to-transparent p-4 pt-12">
            <span className="flex min-w-0 items-center gap-2 rounded-full bg-black/35 py-1.5 pr-3.5 pl-2 text-sm font-semibold text-cream backdrop-blur-md">
              <span className="flex h-5 items-end gap-[3px]" aria-hidden="true">
                {[0.25, 0.5, 0.75].map((step) => (
                  <span
                    key={step}
                    className={`w-[3px] rounded-full transition-all duration-100 ${micOn && level > step - 0.2 ? "bg-gold-300" : "bg-white/30"}`}
                    style={{ height: `${6 + step * 12}px` }}
                  />
                ))}
              </span>
              <span className="truncate">{displayName}</span>
            </span>
            <div className="flex gap-2">
              <DockButton
                icon={micOn ? "mic" : "micOff"}
                label={micOn ? "Turn off microphone" : "Turn on microphone"}
                onClick={() => {
                  setMicError(null);
                  setMicOn((v) => !v);
                }}
                active={micOn}
                pressed={!micOn}
              />
              <DockButton
                icon={camOn ? "video" : "videoOff"}
                label={camOn ? "Turn off camera" : "Turn on camera"}
                onClick={() => {
                  setCamError(null);
                  setCamOn((v) => !v);
                }}
                active={camOn}
                pressed={!camOn}
              />
            </div>
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <DevicePicker icon="video" label="Camera" devices={cameras} value={videoDeviceId || videoTrack?.mediaStreamTrack.getSettings().deviceId || ""} onChange={setVideoDeviceId} />
          <DevicePicker icon="mic" label="Microphone" devices={mics} value={audioDeviceId || audioTrack?.mediaStreamTrack.getSettings().deviceId || ""} onChange={setAudioDeviceId} />
        </div>
        {micError && (
          <p className="mt-2 text-xs text-gold-300">
            {micError === "blocked" ? "Microphone blocked by your browser. Allow it in site settings." : "No microphone found."}
          </p>
        )}
      </div>
  );
}

export function Lobby({
  displayName,
  subtitle,
  opensAt,
  endsAt,
  isHost,
  joining,
  error,
  onJoin,
  welcome = "Welcome",
  notice = null,
  whoQuery = null,
}: {
  /** v6.11: "token=…" or "card=…" to show who's already in, warmly. */
  whoQuery?: string | null;
  /** v6.9: today's drop-in moments, the phone line, the leave-a-laptop-open tip. */
  notice?: React.ReactNode;
  /** "Merry Christmas" / "Happy birthday" / "Welcome". */
  welcome?: string;
  displayName: string;
  subtitle: string;
  opensAt: number | null;
  endsAt: number | null;
  isHost: boolean;
  joining: boolean;
  error: string | null;
  onJoin: (choices: LobbyChoices) => void;
}) {
  const preview = useDevicePreview();
  const { camOn, micOn, videoDeviceId, audioDeviceId, camError, micError } = preview;
  const [from, setFrom] = useState("");
  const [partyCam, setPartyCam] = useState(false);

  const now = useNow();
  const notOpenYet = !isHost && opensAt !== null && now !== null && now < opensAt;
  const ended = !isHost && endsAt !== null && now !== null && now >= endsAt;
  const wait = notOpenYet && opensAt !== null && now !== null ? opensAt - now : 0;
  const waitText =
    wait > 86_400_000
      ? `${Math.ceil(wait / 86_400_000)} days`
      : wait > 3_600_000
        ? `${Math.floor(wait / 3_600_000)}h ${Math.floor((wait / 60_000) % 60)}m`
        : `${Math.floor(wait / 60_000)}:${String(Math.floor((wait / 1000) % 60)).padStart(2, "0")}`;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-6 px-4 pb-[max(env(safe-area-inset-bottom),1.5rem)] lg:flex-row lg:items-center lg:gap-12">
      <DevicePreview preview={preview} displayName={displayName} />

      {/* Join */}
      <div className="w-full max-w-md text-center lg:max-w-sm lg:text-left">
        <p className="text-[11px] font-semibold tracking-[0.3em] text-gold-300 uppercase">{isHost ? "You're the host" : "Ready to join?"}</p>
        <h1 className="mt-2 font-display text-3xl leading-tight font-semibold text-cream sm:text-4xl">
          {isHost ? "Bring everyone together" : `${welcome}, ${firstName(displayName)}`}
        </h1>
        <p className="mt-2 text-sm text-cream/65">{subtitle}</p>
        <LobbyWhosIn query={whoQuery} />
        {notice}

        {isHost && (
          <fieldset className="mt-5 text-left">
            <legend className="text-xs font-semibold text-cream/70">This device is</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {[
                { v: false, t: "Me", h: "Join under your name" },
                { v: true, t: "Party cam", h: "Prop it up to show the room" },
              ].map((o) => (
                <button
                  key={o.t}
                  type="button"
                  aria-pressed={partyCam === o.v}
                  onClick={() => setPartyCam(o.v)}
                  className={`rounded-2xl px-3 py-2.5 text-left ring-1 transition ${partyCam === o.v ? "bg-gold text-pine-950 ring-gold" : "bg-white/[0.06] text-cream ring-white/10 hover:ring-gold/50"}`}
                >
                  <span className="block text-sm font-semibold">{o.t}</span>
                  <span className={`block text-[11px] ${partyCam === o.v ? "text-pine-950/75" : "text-cream/55"}`}>{o.h}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {!partyCam && (
          <label className="mt-5 block text-left">
            <span className="text-xs font-semibold text-cream/70">
              Name tag <span className="font-normal text-cream/50">(optional)</span>
            </span>
            <input
              value={from}
              onChange={(e) => setFrom(e.target.value.slice(0, 40))}
              maxLength={40}
              placeholder={isHost ? "Host · Maplewood" : "Grandma · Boston"}
              className="mt-1.5 w-full rounded-2xl bg-white/[0.06] px-4 py-2.5 text-sm text-cream ring-1 ring-white/10 placeholder:text-cream/35 focus:ring-gold/60 focus:outline-none"
            />
            <span className="mt-1 block text-[11px] text-cream/45">Shown under your name so everyone knows who&apos;s who.</span>
          </label>
        )}

        <button
          type="button"
          disabled={joining || notOpenYet || ended}
          onClick={() =>
            onJoin({ camOn: camOn && !camError, micOn: micOn && !micError, videoDeviceId, audioDeviceId, from: partyCam ? "" : from, partyCam })
          }
          className="btn btn-gold btn-lg mt-6 w-full"
        >
          {joining ? "Joining…" : notOpenYet ? `Opens in ${waitText}` : ended ? "The party has ended" : isHost ? "Open the room" : "Join the gathering"}
        </button>
        {notOpenYet && (
          <p className="mt-3 text-xs text-cream/55">
            The room opens at{" "}
            {opensAt !== null ? <ClockTime ms={opensAt} /> : "party time"}. Keep
            this page open.
          </p>
        )}
        {isHost && partyCam && (
          <p className="mt-3 text-xs text-cream/55">
            Guests see this camera big on screen. Use the rear camera, set it at eye level, and join again from your phone as yourself to
            chat and moderate.
          </p>
        )}
        {endsAt !== null && !ended && (
          <p className="mt-3 text-xs text-cream/55">
            The room closes at <ClockTime ms={endsAt} /> your time.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-berry/25 px-4 py-3 text-sm text-cream ring-1 ring-berry/50">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

const noSubscribe = () => () => {};

/** A clock time in the visitor's zone; blank on the server so hydration matches. */
/** v6.11 a warm arrival: who's already there, so the lobby never feels empty. */
function LobbyWhosIn({ query }: { query: string | null }) {
  const people = useWhosIn(query);
  if (!query || !people) return null;
  return (
    <div className="mt-4 rounded-2xl bg-white/[0.06] px-4 py-3 ring-1 ring-gold/25" data-testid="lobby-whos-in">
      <WhosIn people={people} />
      {people.length > 0 && <p className="mt-1.5 text-xs text-cream/60">They&apos;ll see you the moment you join.</p>}
    </div>
  );
}

function ClockTime({ ms }: { ms: number }) {
  const text = useSyncExternalStore(
    noSubscribe,
    () => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
    () => "",
  );
  return <time dateTime={new Date(ms).toISOString()}>{text || "…"}</time>;
}
