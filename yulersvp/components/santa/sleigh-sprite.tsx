import { useId } from "react";

/**
 * Original flat illustration of Santa's sleigh and team, facing right.
 * Used for the loading screen, the 2D map and the "Track Santa" link.
 * Shows Santa, the sleigh, four pairs of reindeer and Rudolph out front.
 */
export function SleighSprite({
  className = "",
  animated = true,
  title,
  width,
  height,
}: {
  className?: string;
  animated?: boolean;
  title?: string;
  width?: number;
  height?: number;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 260 96"
      width={width}
      height={height}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <radialGradient id={`nose-${id}`}>
          <stop offset="0" stopColor="#ff6b5a" stopOpacity="0.95" />
          <stop offset="0.35" stopColor="#ff2d1f" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ff2d1f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`sleigh-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2343c" />
          <stop offset="1" stopColor="#a5151f" />
        </linearGradient>
        <linearGradient id={`fur-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b07446" />
          <stop offset="1" stopColor="#80502d" />
        </linearGradient>
      </defs>
      {animated && (
        <style>{`
          @keyframes sp-gallop-${id} { 0%,100% { transform: rotate(-14deg) } 50% { transform: rotate(16deg) } }
          @keyframes sp-gallop2-${id} { 0%,100% { transform: rotate(14deg) } 50% { transform: rotate(-18deg) } }
          @keyframes sp-bob-${id} { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-2.2px) } }
          @keyframes sp-glow-${id} { 0%,100% { opacity: .65 } 50% { opacity: 1 } }
          .sp-f-${id} { transform-box: fill-box; transform-origin: 0% 0%; animation: sp-gallop-${id} .42s ease-in-out infinite; }
          .sp-b-${id} { transform-box: fill-box; transform-origin: 100% 0%; animation: sp-gallop2-${id} .42s ease-in-out infinite; }
          .sp-bob-${id} { animation: sp-bob-${id} .42s ease-in-out infinite; }
          .sp-glow-${id} { animation: sp-glow-${id} 1.3s ease-in-out infinite; }
          @media (prefers-reduced-motion: reduce) {
            .sp-f-${id}, .sp-b-${id}, .sp-bob-${id}, .sp-glow-${id} { animation: none; }
          }
        `}</style>
      )}

      {/* sparkle trail */}
      <g fill="#ffd36b">
        <path d="M6 70l1.2 3 3 1.2-3 1.2L6 78.6l-1.2-3.2-3-1.2 3-1.2Z" opacity="0.9" />
        <circle cx="16" cy="64" r="1.4" opacity="0.8" />
        <circle cx="3" cy="58" r="1" opacity="0.6" />
        <circle cx="22" cy="78" r="1.1" opacity="0.7" fill="#fff" />
      </g>

      {/* traces */}
      <path d="M78 58 C120 56 170 50 226 42" stroke="#e3c976" strokeWidth="1.3" fill="none" opacity="0.9" />

      {/* reindeer: back pairs are smaller/darker to suggest depth */}
      {[
        { x: 98, y: 54, s: 0.86, o: 0.75, d: "0s" },
        { x: 130, y: 51, s: 0.88, o: 0.8, d: ".1s" },
        { x: 162, y: 48, s: 0.9, o: 0.86, d: ".2s" },
        { x: 194, y: 45, s: 0.92, o: 0.93, d: ".3s" },
      ].map((r, i) => (
        <g key={i} opacity={r.o}>
          <Deer x={r.x - 6} y={r.y - 3} s={r.s * 0.92} id={id} delay={r.d} dark animated={animated} />
          <Deer x={r.x} y={r.y} s={r.s} id={id} delay={r.d} animated={animated} />
        </g>
      ))}
      <Deer x={232} y={40} s={0.98} id={id} delay=".4s" rudolph animated={animated} />

      {/* sleigh */}
      <g className={animated ? `sp-bob-${id}` : undefined}>
        {/* sack */}
        <ellipse cx="30" cy="44" rx="14" ry="13" fill="#2d6b4a" />
        <rect x="24" y="27" width="10" height="9" rx="1.5" fill="#e0313a" transform="rotate(-12 29 31)" />
        <rect x="33" y="29" width="8" height="8" rx="1.5" fill="#fff3d6" transform="rotate(10 37 33)" />
        <path d="M28 27.5v9M24 31.5h10" stroke="#f0c24b" strokeWidth="1.4" transform="rotate(-12 29 31)" />
        {/* santa */}
        <circle cx="52" cy="44" r="11" fill="#d4262c" />
        <circle cx="55" cy="30" r="6.4" fill="#f4c7a1" />
        <path d="M49 31c1 7 4 10 7 10s6-3 7-9c-3 2-11 2-14-1Z" fill="#fbf7ef" />
        <path d="M49 28c1-8 9-10 13-6l6 2-3 3Z" fill="#d4262c" />
        <circle cx="68.5" cy="24.5" r="2.4" fill="#fbf7ef" />
        <rect x="48" y="25.5" width="14" height="3.6" rx="1.8" fill="#fbf7ef" />
        <path d="M60 44l10 6" stroke="#d4262c" strokeWidth="5" strokeLinecap="round" />
        <circle cx="71" cy="50.5" r="2.8" fill="#1c1512" />
        {/* body */}
        <path
          d={`M12 46c-3 8 0 16 8 18h46c10 0 15-4 17-12 1-4-1-8-5-8-3 0-4 3-2 5-3 3-8 4-14 4H30c-6 0-9-3-10-8-1-4-5-4-8 1Z`}
          fill={`url(#sleigh-${id})`}
        />
        <path d="M22 58h40" stroke="#f0c24b" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M30 54c3-4 8-4 10 0" stroke="#f0c24b" strokeWidth="1.3" fill="none" />
        {/* runners */}
        <path
          d="M14 72h68c6 0 9-3 9-7 0-3-3-4-5-2"
          stroke="#f0c24b"
          strokeWidth="2.8"
          fill="none"
          strokeLinecap="round"
        />
        <path d="M26 64v8M46 64v8M66 64v8" stroke="#f0c24b" strokeWidth="2" />
      </g>
    </svg>
  );
}

function Deer({
  x,
  y,
  s,
  id,
  delay,
  dark = false,
  rudolph = false,
  animated,
}: {
  x: number;
  y: number;
  s: number;
  id: string;
  delay: string;
  dark?: boolean;
  rudolph?: boolean;
  animated: boolean;
}) {
  const fur = dark ? "#6e4024" : `url(#fur-${id})`;
  const leg = dark ? "#4f2e19" : "#6e4024";
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={animated ? `sp-bob-${id}` : undefined} style={{ animationDelay: delay }}>
        {/* legs */}
        <g className={animated ? `sp-f-${id}` : undefined} style={{ animationDelay: delay }}>
          <path d="M7 4l6 6-3 5" stroke={leg} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g className={animated ? `sp-b-${id}` : undefined} style={{ animationDelay: delay }}>
          <path d="M-8 3l-8 5-6 0" stroke={leg} strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        {/* body */}
        <ellipse cx="0" cy="0" rx="13" ry="7" fill={fur} />
        <ellipse cx="1" cy="3" rx="9" ry="3.2" fill="#efd9b4" opacity={dark ? 0.35 : 0.9} />
        <circle cx="-13" cy="-3" r="2.4" fill="#efd9b4" />
        {/* neck + head */}
        <path d="M7 -3c2-6 6-10 10-11l3 4c-3 1-5 5-6 9Z" fill={fur} />
        <ellipse cx="20" cy="-13" rx="5.6" ry="3.8" transform="rotate(18 20 -13)" fill={fur} />
        <ellipse cx="24.5" cy="-11.5" rx="2.6" ry="2" fill="#efd9b4" opacity={dark ? 0.4 : 1} />
        <circle cx="19.5" cy="-14.5" r="0.9" fill="#140d09" />
        <path d="M16 -15l-4 -3" stroke={fur} strokeWidth="2" strokeLinecap="round" />
        {/* antlers */}
        <path
          d="M18 -17c-1-5-4-8-8-9M14 -22l-1-4M12 -24l-4 0M19 -17c1-5 0-9-3-11M17 -24l3-3"
          stroke="#e8cf9c"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
        />
        {/* harness */}
        <path d="M5 -6c1 4 1 9 0 12" stroke="#c8282e" strokeWidth="2.4" fill="none" />
        <circle cx="5.2" cy="7" r="1.5" fill="#f0c24b" />
        {rudolph ? (
          <>
            <circle cx="27" cy="-11" r="9" fill={`url(#nose-${id})`} className={animated ? `sp-glow-${id}` : undefined} />
            <circle cx="27" cy="-11" r="2.1" fill="#ff3b30" />
          </>
        ) : (
          <circle cx="27" cy="-11.5" r="1.3" fill="#24140f" />
        )}
      </g>
    </g>
  );
}
