const TONES = [
  "bg-pine text-cream",
  "bg-berry text-cream",
  "bg-gold text-pine-950",
  "bg-pine-600 text-cream",
  "bg-parchment text-pine ring-1 ring-line",
];

export function Avatar({ name, className = "h-9 w-9 text-sm" }: { name: string; className?: string }) {
  const parts = name.trim().split(/\s+/);
  const initials = ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${TONES[hash % TONES.length]} ${className}`}
    >
      {initials || "?"}
    </span>
  );
}
