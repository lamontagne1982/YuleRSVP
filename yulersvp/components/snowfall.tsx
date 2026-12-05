import type { CSSProperties } from "react";

type Flake = {
  x: number;
  s: number;
  d: number;
  delay: number;
  drift: number;
  o: number;
  b: number;
  ys: number;
};

// Deterministic pseudo-random flakes so server HTML is stable.
function makeFlakes(count: number): Flake[] {
  let seed = 1225;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  return Array.from({ length: count }, () => {
    const d = 9 + rand() * 12;
    return {
      x: rand() * 100,
      s: 2 + rand() * 4,
      d,
      delay: -rand() * d,
      drift: -30 + rand() * 60,
      o: 0.35 + rand() * 0.5,
      b: rand() < 0.3 ? 1 : 0,
      ys: rand() * 100,
    };
  });
}

const FLAKES = makeFlakes(60);

/** Gentle CSS snowfall. Fills its positioned parent; static flakes for reduced motion. */
export function Snowfall({
  count = 36,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={`snow-layer ${className}`}>
      {FLAKES.slice(0, count).map((f, i) => (
        <span
          key={i}
          className="snowflake"
          style={
            {
              "--x": `${f.x}%`,
              "--s": `${f.s}px`,
              "--d": `${f.d}s`,
              "--delay": `${f.delay}s`,
              "--drift": `${f.drift}px`,
              "--o": f.o,
              "--b": `${f.b}px`,
              "--ys": `${f.ys}%`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** A few twinkling gold sparkles for dark hero areas. */
export function Sparkles({ className = "" }: { className?: string }) {
  const spots = [
    { left: "8%", top: "18%", size: 14, delay: "0s" },
    { left: "22%", top: "70%", size: 10, delay: "1.1s" },
    { left: "46%", top: "12%", size: 9, delay: "0.6s" },
    { left: "88%", top: "24%", size: 12, delay: "1.7s" },
    { left: "78%", top: "78%", size: 10, delay: "2.3s" },
  ];
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`}>
      {spots.map((s, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className="absolute text-gold-300 motion-safe:animate-twinkle"
          style={{
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            animationDelay: s.delay,
          }}
        >
          <path
            d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0Z"
            fill="currentColor"
          />
        </svg>
      ))}
    </div>
  );
}
