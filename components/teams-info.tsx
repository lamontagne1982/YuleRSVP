/** v6.24: on an Online Party's card page, what teams are and where the host makes them. */
export function TeamsInfoRow() {
  return (
    <div className="mt-4 border-t border-line/50 pt-4" data-testid="teams-row">
      <p className="text-sm font-semibold">Teams</p>
      <p className="mt-0.5 text-xs leading-relaxed text-muted">
        During the party, you can split everyone into teams for a game or any activity. Each team gets its own video space, and one
        tap brings everyone back together. You make the teams from Teams in the party room, and guests never have to choose.
      </p>
    </div>
  );
}
