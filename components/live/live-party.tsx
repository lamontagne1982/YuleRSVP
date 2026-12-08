"use client";

import { LiveKitRoom } from "@livekit/components-react";
import { DisconnectReason } from "livekit-client";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { Lobby, type LobbyChoices } from "./lobby";
import { PartyRoom } from "./room";
import { LiveTopBar } from "./shared";

type Connection = { token: string; serverUrl: string; choices: LobbyChoices };
type Phase = { kind: "lobby" } | { kind: "room"; conn: Connection } | { kind: "left"; reason: "left" | "removed" | "ended" | "error" };

export type LivePartyProps = {
  mode: "guest" | "host";
  inviteToken?: string;
  cardId?: string;
  displayName: string;
  title: string;
  subtitle: string;
  opensAt: number | null;
  endsAt: number | null;
  locked: boolean;
  backHref: string;
  backLabel: string;
  /** Card category, for the greeting ("Merry Christmas", "Happy birthday"). */
  category?: string;
};

const WELCOME: Record<string, { hello: string; bye: string }> = {
  christmas: { hello: "Merry Christmas", bye: "Merry Christmas!" },
  birthday: { hello: "Welcome", bye: "Thanks for celebrating!" },
  new_year: { hello: "Happy New Year", bye: "Happy New Year!" },
  hanukkah: { hello: "Happy Hanukkah", bye: "Chag sameach!" },
  thanksgiving: { hello: "Welcome", bye: "Happy Thanksgiving!" },
};

export function LiveParty(props: LivePartyProps) {
  const [phase, setPhase] = useState<Phase>({ kind: "lobby" });
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isHost = props.mode === "host";

  async function join(choices: LobbyChoices) {
    setJoining(true);
    setError(null);
    try {
      const res = await fetch("/api/live/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isHost
            ? { cardId: props.cardId, partyCam: choices.partyCam, from: choices.from }
            : { inviteToken: props.inviteToken, from: choices.from },
        ),
      });
      const body = (await res.json().catch(() => ({}))) as { token?: string; serverUrl?: string; error?: string };
      if (!res.ok || !body.token || !body.serverUrl) {
        setError(body.error ?? "Couldn't open the room. Please try again.");
        return;
      }
      setPhase({ kind: "room", conn: { token: body.token, serverUrl: body.serverUrl, choices } });
    } catch {
      setError("You seem to be offline. Check your connection and try again.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div data-live-shell="" className="relative min-h-dvh overflow-hidden bg-pine-950 text-cream">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.45),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(122,31,31,0.22),transparent_65%)]" />

      {phase.kind === "room" ? (
        <LiveKitRoom
          serverUrl={phase.conn.serverUrl}
          token={phase.conn.token}
          connect
          video={
            phase.conn.choices.camOn
              ? phase.conn.choices.videoDeviceId
                ? { deviceId: phase.conn.choices.videoDeviceId }
                : phase.conn.choices.partyCam
                  ? { facingMode: "environment", resolution: { width: 1280, height: 720, frameRate: 30 } }
                  : { facingMode: "user" }
              : false
          }
          audio={phase.conn.choices.micOn ? (phase.conn.choices.audioDeviceId ? { deviceId: phase.conn.choices.audioDeviceId } : true) : false}
          // adaptiveStream: off-page and small tiles get low (or no) video; dynacast: senders stop unused layers.
          options={{ adaptiveStream: true, dynacast: true, publishDefaults: { simulcast: true } }}
          onDisconnected={(reason) =>
            setPhase({
              kind: "left",
              reason:
                reason === DisconnectReason.PARTICIPANT_REMOVED
                  ? "removed"
                  : reason === DisconnectReason.ROOM_DELETED
                    ? "ended"
                    : reason === DisconnectReason.CLIENT_INITIATED || reason === undefined
                      ? "left"
                      : "error",
            })
          }
          onError={() => setError("The connection dropped. Please rejoin.")}
          className="relative"
        >
          <PartyRoom
            title={props.title}
            isHost={isHost}
            cardId={props.cardId}
            inviteToken={props.inviteToken}
            locked={props.locked}
            partyCam={phase.conn.choices.partyCam}
            onLeave={() => setPhase({ kind: "left", reason: "left" })}
          />
        </LiveKitRoom>
      ) : (
        <div className="relative flex min-h-dvh flex-col">
          <LiveTopBar
            title={props.title}
            right={
              <Link href={props.backHref} className="btn btn-sm btn-ghost-light">
                <Icon name="chevronRight" className="h-3.5 w-3.5 rotate-180" />
                <span className="hidden sm:inline">{props.backLabel}</span>
              </Link>
            }
          />
          {phase.kind === "lobby" ? (
            <Lobby
              displayName={props.displayName}
              subtitle={props.subtitle}
              opensAt={props.opensAt}
              endsAt={props.endsAt}
              isHost={isHost}
              joining={joining}
              error={error}
              onJoin={join}
              welcome={WELCOME[props.category ?? ""]?.hello ?? "Welcome"}
            />
          ) : (
            <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/[0.06] ring-1 ring-gold/30">
                <Icon name={phase.reason === "removed" ? "lock" : "star"} className="h-7 w-7 text-gold-300" />
              </span>
              <h1 className="mt-5 font-display text-3xl font-semibold">
                {phase.reason === "removed"
                  ? "You were removed from the room"
                  : phase.reason === "ended"
                    ? "The room has closed"
                    : phase.reason === "error"
                      ? "You've been disconnected"
                      : "You left the party"}
              </h1>
              <p className="mt-2 text-sm text-cream/65">
                {phase.reason === "removed" ? "The host removed you. You can head back to your invitation." : `Thanks for stopping by. ${WELCOME[props.category ?? ""]?.bye ?? "See you next time!"}`}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {phase.reason !== "removed" && phase.reason !== "ended" && (
                  <button type="button" className="btn btn-gold" onClick={() => setPhase({ kind: "lobby" })}>
                    Rejoin
                  </button>
                )}
                <Link href={props.backHref} className="btn btn-outline-light">
                  {props.backLabel}
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Shown when LiveKit env vars are missing, or the room is off. */
export function LiveUnavailable({
  title,
  heading,
  message,
  backHref,
  backLabel,
}: {
  title: string;
  heading: string;
  message: React.ReactNode;
  backHref: string;
  backLabel: string;
}) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-pine-950 text-cream">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.45),transparent_60%)]" />
      <LiveTopBar title={title} />
      <div className="relative mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-6 pb-20 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/[0.06] ring-1 ring-gold/30">
          <Icon name="videoOff" className="h-7 w-7 text-gold-300" />
        </span>
        <h1 className="mt-5 font-display text-3xl font-semibold">{heading}</h1>
        <div className="mt-2 text-sm leading-relaxed text-cream/65">{message}</div>
        <Link href={backHref} className="btn btn-outline-light mt-6">
          {backLabel}
        </Link>
      </div>
    </div>
  );
}
