import type { Picture } from "@/lib/game/themes";

/** Small holiday pictures for the answer tiles (original drawings, 32×32). */
const ART: Record<Picture, React.ReactNode> = {
  ornament: (
    <>
      <rect x="13" y="3.5" width="6" height="4" rx="1" fill="#c9a227" />
      <circle cx="16" cy="18" r="10" fill="#b8323a" />
      <path d="M6.6 15.5c3 1.6 15.8 1.6 18.8 0M6.6 20.5c3 1.6 15.8 1.6 18.8 0" stroke="#f2d97a" strokeWidth="1.6" fill="none" />
      <circle cx="12" cy="13.5" r="2" fill="#fff" opacity=".45" />
    </>
  ),
  star: <path d="M16 3.2l3.6 7.6 8.3 1-6.1 5.7 1.6 8.2L16 21.7l-7.4 4 1.6-8.2-6.1-5.7 8.3-1z" fill="#d9b13a" stroke="#8a6d10" strokeWidth="1.2" strokeLinejoin="round" />,
  bell: (
    <>
      <path d="M16 4.5c-5 0-8 3.8-8 9v5.2L5.5 23h21L24 18.7v-5.2c0-5.2-3-9-8-9z" fill="#d9b13a" stroke="#8a6d10" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="16" cy="25.6" r="2.4" fill="#8a6d10" />
      <path d="M12.5 3.6c1.5 1 5.5 1 7 0" stroke="#b8323a" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  snowflake: (
    <g stroke="#3f6f8c" strokeWidth="2" strokeLinecap="round">
      <path d="M16 3v26M4.7 9.5l22.6 13M4.7 22.5l22.6-13" />
      <path d="M12.8 5.6L16 8.6l3.2-3M12.8 26.4l3.2-3 3.2 3M5.3 14l4.3-1-1.3-4.2M26.7 18l-4.3 1 1.3 4.2M8.3 23.2l1.3-4.2-4.3-1M23.7 8.8l-1.3 4.2 4.3 1" fill="none" />
    </g>
  ),
  dreidel: (
    <>
      <rect x="14.5" y="2.5" width="3" height="5" rx="1" fill="#8a6d10" />
      <path d="M8 8h16v10l-8 11-8-11z" fill="#3f6f8c" stroke="#1f4359" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M13 12h6M16 12v6" stroke="#f7f1e3" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  candle: (
    <>
      <path d="M16 3.5c2.2 2.6 2.6 4.6 0 7-2.6-2.4-2.2-4.4 0-7z" fill="#f2a93b" />
      <rect x="12" y="11.5" width="8" height="16" rx="1.6" fill="#f7f1e3" stroke="#c5b89a" strokeWidth="1.2" />
      <rect x="9" y="27" width="14" height="2.5" rx="1.2" fill="#c9a227" />
    </>
  ),
  coin: (
    <>
      <circle cx="16" cy="16" r="11.5" fill="#d9b13a" stroke="#8a6d10" strokeWidth="1.4" />
      <circle cx="16" cy="16" r="7.5" fill="none" stroke="#8a6d10" strokeWidth="1.2" strokeDasharray="2 2" />
      <circle cx="12.5" cy="11.5" r="1.6" fill="#fff" opacity=".5" />
    </>
  ),
  diya: (
    <>
      <path d="M16 5c2 2.4 2.4 4.4 0 6.6-2.4-2.2-2-4.2 0-6.6z" fill="#f2a93b" />
      <path d="M4.5 16.5h23c-1 6.5-5.8 10-11.5 10S5.5 23 4.5 16.5z" fill="#b8572f" stroke="#7a3318" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M9 20.5h14" stroke="#f2d97a" strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),
  lotus: (
    <g strokeWidth="1.2" strokeLinejoin="round">
      <path d="M16 6c3 3.5 3.5 9 0 15-3.5-6-3-11.5 0-15z" fill="#e58aa5" stroke="#a84868" />
      <path d="M5 12c4.5.5 9 4 11 9-5.5.5-10-3-11-9zM27 12c-4.5.5-9 4-11 9 5.5.5 10-3 11-9z" fill="#f0b3c4" stroke="#a84868" />
      <path d="M7 24.5c4 2 14 2 18 0" stroke="#2d8a5f" strokeWidth="2" strokeLinecap="round" fill="none" />
    </g>
  ),
  flower: (
    <>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="16" cy="9" rx="4.2" ry="6" fill="#f2a93b" stroke="#b86d10" strokeWidth="1" transform={"rotate(" + a + " 16 16)"} />
      ))}
      <circle cx="16" cy="16" r="3.6" fill="#b8323a" />
    </>
  ),
  lantern: (
    <>
      <path d="M16 2.5v3" stroke="#8a6d10" strokeWidth="1.6" />
      <rect x="11" y="5" width="10" height="2.6" rx="1" fill="#c9a227" />
      <ellipse cx="16" cy="16" rx="9.5" ry="8.5" fill="#c8323a" />
      <path d="M16 7.6v16.8M11 8.5c-2 4.5-2 10.5 0 15M21 8.5c2 4.5 2 10.5 0 15" stroke="#f2a93b" strokeWidth="1.1" fill="none" />
      <rect x="11" y="24" width="10" height="2.6" rx="1" fill="#c9a227" />
      <path d="M16 26.6v3.4" stroke="#c9a227" strokeWidth="1.6" />
    </>
  ),
  corn: (
    <>
      <path d="M16 4c4 0 6 5 6 11s-2.5 11-6 11-6-5-6-11 2-11 6-11z" fill="#f2c94c" stroke="#b88a10" strokeWidth="1.2" />
      <path d="M12 12h8M11.5 16h9M12 20h8M16 6v18" stroke="#b88a10" strokeWidth=".9" />
      <path d="M10 15c-3 4-3 9 1 13 2-3 3-7 3-9M22 15c3 4 3 9-1 13-2-3-3-7-3-9" fill="#2d8a5f" />
    </>
  ),
  cup: (
    <>
      <path d="M8 6h16c0 7-3 11-8 11S8 13 8 6z" fill="#c9a227" stroke="#8a6d10" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M16 17v6M10 27c0-2.4 2.6-4 6-4s6 1.6 6 4z" fill="#c9a227" stroke="#8a6d10" strokeWidth="1.2" strokeLinejoin="round" />
    </>
  ),
  firework: (
    <g strokeLinecap="round" strokeWidth="2">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => (
        <path key={a} d="M16 9.5V4" stroke={i % 2 ? "#3f6f8c" : "#b8323a"} transform={"rotate(" + a + " 16 16)"} />
      ))}
      <circle cx="16" cy="16" r="3" fill="#d9b13a" stroke="none" />
    </g>
  ),
  sparkle: (
    <g fill="#d9b13a" stroke="#8a6d10" strokeWidth="1" strokeLinejoin="round">
      <path d="M14 4l2.2 6.8L23 13l-6.8 2.2L14 22l-2.2-6.8L5 13l6.8-2.2z" />
      <path d="M24 18l1.1 3.4 3.4 1.1-3.4 1.1L24 27l-1.1-3.4-3.4-1.1 3.4-1.1z" />
    </g>
  ),
  envelope: (
    <>
      <rect x="6" y="5" width="20" height="23" rx="2.5" fill="#c8323a" stroke="#7a1f1f" strokeWidth="1.2" />
      <path d="M6 10.5l10 6 10-6" stroke="#f2c94c" strokeWidth="1.4" fill="none" />
      <circle cx="16" cy="18" r="3.4" fill="#f2c94c" />
    </>
  ),
  blossom: (
    <>
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx="16" cy="9.5" r="5" fill="#f3b8c8" stroke="#b5566f" strokeWidth="1" transform={"rotate(" + a + " 16 16)"} />
      ))}
      <circle cx="16" cy="16" r="3" fill="#f2c94c" />
    </>
  ),
  knot: (
    <g stroke="#c8323a" strokeWidth="2.4" fill="none" strokeLinejoin="round">
      <path d="M16 6l6 6-6 6-6-6z" />
      <path d="M10 12l-4 4 4 4M22 12l4 4-4 4M16 18v10M13 28l3-3 3 3" />
    </g>
  ),
  sparkler: (
    <>
      <path d="M8 28L19 13" stroke="#8a8f94" strokeWidth="2.4" strokeLinecap="round" />
      <g stroke="#f2a93b" strokeWidth="1.6" strokeLinecap="round">
        <path d="M21 11l3-5M22 12l6-2M19 9l-1-5M23 15l5 2M17 10l-4-3" />
      </g>
      <circle cx="20" cy="11.5" r="2.6" fill="#ffe28a" />
    </>
  ),
  basket: (
    <>
      <path d="M10 13c0-5 12-5 12 0" stroke="#8a5a2b" strokeWidth="2" fill="none" />
      <path d="M5 13h22l-3 14H8z" fill="#c98a4b" stroke="#8a5a2b" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M6.5 18h19M7.5 23h17" stroke="#b8323a" strokeWidth="1.6" />
    </>
  ),
  gift: (
    <>
      <rect x="5" y="12" width="22" height="15" rx="2" fill="#2d8a5f" stroke="#1d5c40" strokeWidth="1.2" />
      <rect x="4" y="9" width="24" height="5" rx="1.5" fill="#34a06e" stroke="#1d5c40" strokeWidth="1.2" />
      <path d="M16 9v18" stroke="#d9b13a" strokeWidth="3" />
      <path d="M16 9c-2-4-7-5-7-2s5 2 7 2zM16 9c2-4 7-5 7-2s-5 2-7 2z" fill="#d9b13a" stroke="#8a6d10" strokeWidth="1" />
    </>
  ),
  balloon: (
    <>
      <ellipse cx="16" cy="12.5" rx="8" ry="9.5" fill="#c8323a" stroke="#7a1f1f" strokeWidth="1.2" />
      <path d="M14.5 22h3l-1.5 2z" fill="#7a1f1f" />
      <path d="M16 24c-2 2 2 3 0 6" stroke="#6b7c85" strokeWidth="1.2" fill="none" />
      <ellipse cx="13" cy="9" rx="2" ry="3" fill="#fff" opacity=".4" />
    </>
  ),
  confetti: (
    <g strokeLinecap="round" strokeWidth="2.4">
      <path d="M6 8l3 2M24 6l-2 3M14 5l1 3M9 18l3-1M23 16l3 2M15 25l2-3M6 26l3-1M26 26l-2-2" stroke="#c8323a" />
      <circle cx="12" cy="12" r="1.8" fill="#d9b13a" stroke="none" />
      <circle cx="20" cy="21" r="1.8" fill="#3f6f8c" stroke="none" />
      <circle cx="19" cy="11" r="1.6" fill="#2d8a5f" stroke="none" />
      <circle cx="10" cy="23" r="1.6" fill="#d9b13a" stroke="none" />
    </g>
  ),
  sprig: (
    <g stroke="#2d5c45" strokeWidth="1.8" strokeLinecap="round" fill="none">
      <path d="M6 27C12 20 18 13 27 5" />
      <path d="M10 22l-4-1M10 22l1 4M14 18l-5-2M14 18l2 5M18 14l-5-2M18 14l2 5M22 10l-4-2M22 10l2 4" />
      <circle cx="12" cy="25" r="2" fill="#b8323a" stroke="none" />
      <circle cx="15" cy="26" r="2" fill="#b8323a" stroke="none" />
    </g>
  ),
  leaf: (
    <>
      <path d="M6 26C6 13 13 6 27 5c-1 14-8 21-21 21z" fill="#5c9a6e" stroke="#2d5c45" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M6 26C11 19 16 14 23 9" stroke="#2d5c45" strokeWidth="1.3" fill="none" />
    </>
  ),
  feather: (
    <>
      <path d="M25 4C14 6 8 13 7 24l2 2c11-1 17-8 16-22z" fill="#cfd8dc" stroke="#6b7c85" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M5 28L21 9" stroke="#6b7c85" strokeWidth="1.3" strokeLinecap="round" />
    </>
  ),
};

export function GamePicture({ name, className = "h-8 w-8" }: { name: Picture; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {ART[name]}
    </svg>
  );
}

/** The ribbon bow: the game's mark (dock button, countdown, rosettes). */
export function Bow({ className = "h-6 w-6", color = "currentColor" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      <path d="M16 15c-3-4-9-7-11-5s1 8 11 5zM16 15c3-4 9-7 11-5s-1 8-11 5z" />
      <path d="M14.5 16.5L10 27l3.5-1.5L15.5 28 16 17M17.5 16.5L22 27l-3.5-1.5L16.5 28" />
      <circle cx="16" cy="15.5" r="2" fill={color} />
    </svg>
  );
}

/** The rosette on a tile that got the answer right (bigger for the fastest). */
export function Rosette({ big = false, label }: { big?: boolean; label: string }) {
  return (
    <span className={"game-rosette inline-flex items-center justify-center " + (big ? "h-11 w-11" : "h-8 w-8")} role="img" aria-label={label}>
      <svg viewBox="0 0 40 40" className="h-full w-full drop-shadow">
        <path d="M14 24l-5 13 5-2 3 4 3-13zM26 24l5 13-5-2-3 4-3-13z" fill="#b8323a" />
        {Array.from({ length: 12 }, (_, i) => (
          <circle key={i} cx={20 + 12 * Math.cos((i / 12) * Math.PI * 2)} cy={17 + 12 * Math.sin((i / 12) * Math.PI * 2)} r="4.2" fill="#e3c976" />
        ))}
        <circle cx="20" cy="17" r="11" fill="#c9a227" stroke="#f7f1e3" strokeWidth="1.5" />
        {big ? <path d="M20 10.5l2 4.1 4.5.6-3.3 3.1.8 4.4-4-2.2-4 2.2.8-4.4-3.3-3.1 4.5-.6z" fill="#f7f1e3" /> : <path d="M15.5 17.5l3 3 6-6.5" stroke="#f7f1e3" strokeWidth="2.4" fill="none" strokeLinecap="round" />}
      </svg>
    </span>
  );
}
