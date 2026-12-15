import type { CSSProperties } from "react";

/**
 * v6.21: optional animated backgrounds, off by default. Gentle and slow, CSS only.
 * prefers-reduced-motion shows the pieces standing still.
 * snow (Christmas), petals (Easter), lanterns (Ramadan and Eid), sparkles (New Year),
 * and a soft shimmer of stars for any other occasion.
 */
export type BackgroundKind = "snow" | "petals" | "lanterns" | "sparkles" | "stars";

export function backgroundFor(category: string | null | undefined): BackgroundKind {
  if (category === "christmas") return "snow";
  if (category === "easter") return "petals";
  if (category === "ramadan" || category === "eid_fitr" || category === "eid_adha" || category === "diwali") return "lanterns";
  if (category === "new_year") return "sparkles";
  return "stars";
}

function pieces(count: number, seed: number) {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  return Array.from({ length: count }, () => ({
    x: rnd() * 100,
    y: rnd() * 100,
    size: 0.6 + rnd() * 0.9,
    dur: 16 + rnd() * 18,
    delay: -rnd() * 24,
    drift: -24 + rnd() * 48,
    o: 0.35 + rnd() * 0.45,
  }));
}

const SETS: Record<BackgroundKind, ReturnType<typeof pieces>> = {
  snow: pieces(34, 1225),
  petals: pieces(22, 404),
  lanterns: pieces(14, 301),
  sparkles: pieces(30, 101),
  stars: pieces(30, 77),
};

export function AnimatedBackground({ kind, className = "" }: { kind: BackgroundKind; className?: string }) {
  return (
    <div aria-hidden="true" className={"yab yab-" + kind + " " + className} data-testid="animated-background" data-kind={kind}>
      {SETS[kind].map((p, i) => (
        <span
          key={i}
          className="yab-piece"
          style={{ "--x": p.x + "%", "--y": p.y + "%", "--s": p.size, "--d": p.dur + "s", "--delay": p.delay + "s", "--drift": p.drift + "px", "--o": p.o } as CSSProperties}
        />
      ))}
    </div>
  );
}
