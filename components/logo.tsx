type Tone = "dark" | "light";

/**
 * The YuleRSVP mark: a holly-topped ornament with an RSVP check.
 * Pure SVG, so it is crisp at any size and safe in server components.
 */
export function LogoMark({
  className = "h-9 w-9",
  title,
  size,
}: {
  className?: string;
  title?: string;
  /** v6.23: a fixed size in px (for places without CSS classes, like the link-preview pictures). */
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className || undefined}
      width={size}
      height={size}
      style={size ? { flexShrink: 0 } : undefined}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {/* holly */}
      <path
        d="M20 9.5C16.5 5 11 4.6 7.2 6.8c2.6.6 3.4 3.1 5.6 3.8 2.2.8 4.6.6 7.2-1.1Z"
        fill="#3c8a5a"
      />
      <path
        d="M20 9.5C23.5 5 29 4.6 32.8 6.8c-2.6.6-3.4 3.1-5.6 3.8-2.2.8-4.6.6-7.2-1.1Z"
        fill="#2e6b45"
      />
      <circle cx="18.4" cy="8.6" r="1.8" fill="#d23c3a" />
      <circle cx="21.6" cy="8.6" r="1.8" fill="#b8312f" />
      {/* cap */}
      <rect x="16.8" y="10.4" width="6.4" height="3.6" rx="1" fill="#c9a227" />
      {/* ornament */}
      <circle cx="20" cy="25.5" r="12.5" fill="#7a1f1f" />
      <circle cx="18" cy="23.2" r="9.6" fill="#952a2a" />
      <circle cx="16.6" cy="21.8" r="5.6" fill="#a83434" />
      <ellipse
        cx="15.4"
        cy="20.2"
        rx="3.2"
        ry="1.8"
        fill="#fff"
        opacity="0.28"
        transform="rotate(-32 15.4 20.2)"
      />
      {/* RSVP check */}
      <path
        d="M14.4 26l3.8 3.8 7.6-7.8"
        fill="none"
        stroke="#f7f1e3"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Mark + wordmark. `tone="light"` for dark backgrounds. */
export function Logo({
  tone = "dark",
  size = "md",
  className = "",
}: {
  tone?: Tone;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const text = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-3xl",
    xl: "text-5xl",
  }[size];

  return (
    <span
      className={`inline-flex items-center gap-[0.35em] leading-none ${text} ${className}`}
    >
      <LogoMark className="h-[1.55em] w-[1.55em] shrink-0" />
      <span className="flex items-baseline">
        <span
          className={`font-display font-semibold tracking-tight ${
            tone === "light" ? "text-cream" : "text-pine"
          }`}
        >
          Yule
        </span>
        <span
          className={`ml-[0.12em] text-[0.62em] font-bold tracking-[0.2em] ${
            tone === "light" ? "text-gold-300" : "text-berry"
          }`}
        >
          RSVP
        </span>
      </span>
      <span className="sr-only">YuleRSVP</span>
    </span>
  );
}
