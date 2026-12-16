"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDataChannel } from "@livekit/components-react";
import { Icon } from "@/components/icons";
import { teamNamesFor } from "@/lib/game/kinds";
import { makeTeams, teamCount, TEAM_RINGS } from "@/lib/game/teams";
import { assignmentsFrom, groupTeams, TEAMS_TOPIC, type TeamsState } from "@/lib/teams";

export type TeamPerson = { key: string; name: string };

/**
 * v6.24: the party's host-made teams. Guests learn only their own team. The room listens for the
 * server's "teams" message and also checks every few seconds, so nobody is left behind.
 */
export function useTeams({ cardId, inviteToken, isHost, enabled }: { cardId?: string; inviteToken?: string; isHost: boolean; enabled: boolean }) {
  const [teams, setTeams] = useState<TeamsState | null>(null);
  const [ready, setReady] = useState(false);
  const body = isHost ? { cardId } : { inviteToken };
  const bodyRef = useRef(body);
  useEffect(() => {
    bodyRef.current = body;
  });
  const call = useCallback(async (extra: Record<string, unknown>) => {
    const res = await fetch("/api/live/teams", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...bodyRef.current, ...extra }) });
    const out = (await res.json().catch(() => ({}))) as { teams?: TeamsState | null; error?: string };
    if (res.ok && out.teams !== undefined) setTeams(out.teams);
    return { ok: res.ok, error: out.error ?? null, teams: out.teams ?? null };
  }, []);
  const refresh = useCallback(async () => {
    try {
      await call({ action: "state" });
    } catch {
      /* offline for a moment; the next check tries again */
    } finally {
      setReady(true);
    }
  }, [call]);
  useEffect(() => {
    if (!enabled) return;
    void refresh();
    const id = window.setInterval(() => void refresh(), 6000);
    return () => window.clearInterval(id);
  }, [enabled, refresh]);
  useDataChannel(TEAMS_TOPIC, () => {
    if (enabled) void refresh();
  });
  return { teams, ready, refresh, call };
}

/** The host's Teams sheet: make teams evenly, move people, send the teams to their spaces, bring everyone back. */
export function TeamsSheet({
  category,
  people,
  teams,
  here,
  onSave,
  onApart,
  onTogether,
  onVisit,
  onClose,
  tour = false,
  initialActivity,
}: {
  category: string | null;
  /** Everyone in the party who can be on a team (not the party cam, not phone callers). */
  people: TeamPerson[];
  teams: TeamsState | null;
  /** The team space the host is in right now (null = with everyone). */
  here: number | null;
  onSave: (names: string[], assignments: Record<string, number>, activity: string) => Promise<string | null>;
  onApart: () => Promise<string | null>;
  onTogether: () => Promise<string | null>;
  onVisit: (team: number | null) => void;
  onClose: () => void;
  tour?: boolean;
  /** The tour fills in what the teams will do (it has no keyboard step). */
  initialActivity?: string;
}) {
  const keys = people.map((p) => p.key);
  const [draft, setDraft] = useState<string[][] | null>(() => (teams ? groupTeams(teams.names, teams.assignments ?? {}, keys) : null));
  const [activity, setActivity] = useState(teams?.activity ?? initialActivity ?? "");
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const apart = teams?.status === "apart";
  const names = draft ? teamNamesFor(category, draft.length) : [];
  const nameOf = (key: string) => people.find((p) => p.key === key)?.name ?? "Guest";
  const unplaced = draft ? keys.filter((k) => !draft.some((t) => t.includes(k))) : [];
  const changed = Boolean(draft) && (!teams || JSON.stringify(assignmentsFrom(draft ?? [])) !== JSON.stringify(Object.fromEntries(Object.entries(teams.assignments ?? {}).filter(([k]) => keys.includes(k)))) || (teams.activity ?? "") !== activity.trim());

  const make = () => {
    setDraft(makeTeams(keys, teamCount(keys.length)));
    setPicked(null);
  };
  const moveTo = (team: number) => {
    if (!picked || !draft) return;
    setDraft(draft.map((t, i) => (i === team ? [...t.filter((x) => x !== picked), picked] : t.filter((x) => x !== picked))));
    setPicked(null);
  };
  const run = async (fn: () => Promise<string | null>) => {
    setBusy(true);
    setError(null);
    const err = await fn();
    setBusy(false);
    if (err) setError(err);
  };
  const save = () => run(() => onSave(names, assignmentsFrom(draft ?? []), activity.trim()));
  const send = () =>
    run(async () => {
      if (changed || !teams) {
        const err = await onSave(names, assignmentsFrom(draft ?? []), activity.trim());
        if (err) return err;
      }
      return onApart();
    });

  return (
    <aside
      aria-label="Teams"
      data-testid="teams-sheet"
      data-tour="teams-sheet"
      className={
        "absolute z-50 flex flex-col bg-pine-950/95 text-cream ring-1 ring-white/10 backdrop-blur-xl motion-safe:animate-toast-in " +
        (tour
          ? "inset-x-2 top-[9.7rem] bottom-[calc(var(--yt-coach,0px)+1rem)] rounded-3xl shadow-lift sm:inset-x-auto sm:top-[3.6rem] sm:right-3 sm:bottom-[calc(var(--yt-coach,0px)+1.25rem)] sm:w-[var(--tp-w)]"
          : "inset-x-0 bottom-0 max-h-[70dvh] rounded-t-3xl shadow-[0_-20px_60px_-20px_rgb(0_0_0/0.9)] sm:inset-y-3 sm:right-3 sm:left-auto sm:max-h-none sm:w-[24rem] sm:rounded-3xl")
      }
    >
      <div className="flex items-center gap-2 border-b border-white/10 py-2.5 pr-2 pl-4">
        <h2 className="min-w-0 flex-1 font-display text-lg font-semibold">Teams</h2>
        <button type="button" onClick={onClose} aria-label="Close teams" className="min-h-11 min-w-11 rounded-xl p-2 text-cream/70 hover:bg-white/10 hover:text-cream">
          <Icon name="x" className="mx-auto h-4 w-4" />
        </button>
      </div>
      <div className="grid gap-3 overflow-y-auto p-4">
        <p className="text-[15px] leading-snug text-cream/90" data-testid="teams-intro">
          {apart
            ? "The teams are in their own video spaces now. Bring everyone back together whenever you're ready."
            : "Split everyone into teams for any activity. Each team gets its own video space, and you bring everyone back with one tap."}
        </p>
        {apart ? (
          <button type="button" className="btn btn-gold btn-lg w-full" disabled={busy} onClick={() => void run(onTogether)} data-testid="teams-together">
            {busy ? "Bringing everyone back…" : "Bring everyone back together"}
          </button>
        ) : (
          <button type="button" className="btn btn-gold btn-lg w-full" disabled={busy || !draft || people.length < 2} onClick={() => void send()} data-testid="teams-apart">
            {busy ? "Sending the teams…" : "Send each team to its own video space"}
          </button>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-gold-300" data-testid="teams-error">
            {error}
          </p>
        )}
        <label className="grid gap-1 text-sm font-semibold">
          What the teams will do (optional)
          <input
            value={activity}
            onChange={(e) => setActivity(e.target.value.slice(0, 60))}
            placeholder="Decorate cookies together"
            className="min-h-11 rounded-xl bg-white/10 px-3 text-[15px] font-normal text-cream ring-1 ring-white/15 placeholder:text-cream/50"
            data-testid="teams-activity"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-sm btn-pine min-h-11" onClick={make} disabled={people.length < 2} data-testid="teams-make">
            {draft ? "Make new teams" : "Make teams evenly"}
          </button>
          {changed && teams && (
            <button type="button" className="btn btn-sm btn-gold min-h-11" onClick={() => void save()} disabled={busy} data-testid="teams-save">
              {apart ? "Save and move people" : "Save these teams"}
            </button>
          )}
          {picked && <span className="text-xs text-cream/80">Now tap the team for {nameOf(picked)}.</span>}
        </div>
        {people.length < 2 && <p className="text-sm text-cream/75">Teams need at least two people in the party.</p>}
        {draft && (
          <div className="grid grid-cols-2 gap-2" data-testid="teams-grid">
            {draft.map((t, i) => (
              <div key={i} className={"rounded-2xl bg-white/[0.05] p-2 ring-1 " + (picked && !t.includes(picked) ? "ring-gold/70" : "ring-white/10")} data-testid={"teams-team-" + i}>
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center gap-1.5 rounded-lg px-1 text-left text-sm font-bold"
                  onClick={() => moveTo(i)}
                  disabled={!picked || t.includes(picked)}
                  aria-label={picked ? "Move " + nameOf(picked) + " to " + names[i] : names[i]}
                >
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: TEAM_RINGS[i % TEAM_RINGS.length] }} aria-hidden="true" />
                  {names[i]}
                </button>
                <ul className="mt-1 grid gap-1">
                  {t.map((key) => (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => setPicked(picked === key ? null : key)}
                        aria-pressed={picked === key}
                        className={"min-h-9 w-full truncate rounded-lg px-2 py-1.5 text-left text-sm " + (picked === key ? "bg-gold text-pine-950" : "hover:bg-white/10")}
                      >
                        {nameOf(key)}
                      </button>
                    </li>
                  ))}
                  {t.length === 0 && <li className="px-2 py-1.5 text-xs text-cream/60">No one yet</li>}
                </ul>
                {apart && !changed && (
                  <button type="button" className="btn btn-sm btn-pine mt-2 min-h-11 w-full" onClick={() => onVisit(here === i ? null : i)} data-testid={"teams-visit-" + i}>
                    {here === i ? "Back to the main room" : "Drop in on this team"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {draft && unplaced.length > 0 && (
          <p className="text-sm text-cream/80" data-testid="teams-unplaced">
            Not on a team yet: {unplaced.map(nameOf).join(", ")}. Tap a name, then a team.
            <span className="mt-1 flex flex-wrap gap-1">
              {unplaced.map((k) => (
                <button key={k} type="button" onClick={() => setPicked(picked === k ? null : k)} aria-pressed={picked === k} className={"min-h-9 rounded-lg px-2 text-sm " + (picked === k ? "bg-gold text-pine-950" : "bg-white/10")}>
                  {nameOf(k)}
                </button>
              ))}
            </span>
          </p>
        )}
        <p className="text-xs text-cream/70">Guests can&apos;t switch teams themselves. Yule Know It uses these same teams.</p>
      </div>
    </aside>
  );
}

/** Shown in a team's video space. Guests have no way out on their own; the host brings everyone back. */
export function TeamBar({ name, team, activity, count, isHost, onBack, onTogether }: { name: string; team: number; activity: string | null; count: number; isHost: boolean; onBack: () => void; onTogether: () => void }) {
  return (
    <div className="relative z-20 mx-auto mb-2 flex max-w-[calc(100vw-1rem)] flex-wrap items-center justify-center gap-2" data-testid="team-bar">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold text-cream ring-1 ring-white/15">
        <span className="h-3 w-3 rounded-full" style={{ background: TEAM_RINGS[team % TEAM_RINGS.length] }} aria-hidden="true" />
        {name} · {count} {count === 1 ? "person" : "people"}
      </span>
      {activity && <span className="rounded-full bg-gold/20 px-2.5 py-1 text-xs font-semibold text-gold-300" data-testid="team-activity">{activity}</span>}
      {isHost ? (
        <>
          <button type="button" onClick={onBack} className="btn btn-sm btn-pine min-h-11" data-testid="team-host-back">
            Back to the main room
          </button>
          <button type="button" onClick={onTogether} className="btn btn-sm btn-gold min-h-11" data-testid="team-together">
            Bring everyone back together
          </button>
        </>
      ) : (
        <span className="text-xs text-cream/75" data-testid="team-guest-note">
          Your host will bring everyone back together.
        </span>
      )}
    </div>
  );
}
