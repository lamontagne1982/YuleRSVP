import { Icon } from "@/components/icons";

/**
 * Shown instead of a crash when the database is behind the app
 * (a migration in migrations/ hasn't been run yet).
 */
export function SchemaNotice({ tone = "light" }: { tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  return (
    <div
      role="alert"
      className={`mx-auto w-full max-w-xl rounded-3xl p-6 sm:p-8 ${
        dark ? "bg-cream text-pine shadow-lift" : "surface"
      }`}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold/15 text-gold-900">
        <Icon name="settings" className="h-6 w-6" />
      </span>
      <h2 className="mt-4 font-display text-2xl font-semibold">One more step: update the database</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        This version of YuleRSVP needs the latest database changes. In Supabase, open <strong>SQL Editor</strong> and run
        these files from the <code className="rounded bg-parchment px-1.5 py-0.5 text-xs">migrations/</code> folder, in
        order. Each one is safe to run again.
      </p>
      <ol className="mt-4 space-y-2 text-sm">
        <li className="flex items-center gap-3 rounded-xl bg-parchment/60 px-4 py-2.5">
          <span className="font-display font-semibold text-berry">1</span>
          <code>002_v4.sql</code>
          <span className="text-muted">(skip if you already ran it)</span>
        </li>
        <li className="flex items-center gap-3 rounded-xl bg-parchment/60 px-4 py-2.5">
          <span className="font-display font-semibold text-berry">2</span>
          <code>003_v5.sql</code>
        </li>
      </ol>
      <p className="mt-4 text-xs text-muted">Then reload this page.</p>
    </div>
  );
}
