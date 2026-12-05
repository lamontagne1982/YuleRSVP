"use client";

import { useEffect, useRef } from "react";
import type { EffectId, EffectIntensity } from "@/lib/occasions";

/**
 * One-shot celebration drawn on a single <canvas> with requestAnimationFrame:
 * no DOM nodes per particle, so it stays smooth on phones. Skipped entirely
 * for prefers-reduced-motion. `playKey` changes → plays again.
 */

type P = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  vr: number;
  color: string;
  life: number;
  max: number;
  shape: number;
  phase: number;
};

const COUNTS: Record<EffectIntensity, number> = { soft: 0.45, medium: 1, full: 1.9 };
const CONFETTI = ["#ff6b8b", "#ffd166", "#06d6a0", "#4cc9f0", "#9b5de5", "#f15bb5", "#f2d97a"];
const BALLOONS = ["#ff6b8b", "#ffd166", "#4cc9f0", "#9b5de5", "#06d6a0", "#f97316"];
const PETALS = ["#f4a7b9", "#f7c6d4", "#ffd9c2", "#e8a0a8", "#fff0f3"];
const GOLD = ["#f6dc8a", "#f2c14e", "#e6b84a", "#fff3c4"];
const DURATION = 5200;

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function spawn(effect: EffectId, w: number, h: number, origin: { x: number; y: number }, i: number, n: number): P {
  const rnd = Math.random;
  const base: P = { x: rnd() * w, y: -20, vx: 0, vy: 0, r: 3, rot: rnd() * Math.PI * 2, vr: 0, color: "#fff", life: 0, max: DURATION, shape: 0, phase: rnd() * Math.PI * 2 };
  const delay = (i / n) * 1400;
  switch (effect) {
    case "snow":
      return { ...base, y: -10 - rnd() * h * 0.6, vx: (rnd() - 0.5) * 0.25, vy: 0.5 + rnd() * 1.1, r: 1.2 + rnd() * 3.2, color: "#ffffff", life: -delay * 0.3 };
    case "petals":
      return { ...base, y: -10 - rnd() * h * 0.5, vx: (rnd() - 0.3) * 0.8, vy: 0.7 + rnd() * 0.9, r: 4 + rnd() * 4, vr: (rnd() - 0.5) * 0.06, color: PETALS[i % PETALS.length], life: -delay * 0.3 };
    case "confetti": {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 1.9;
      const sp = 6 + rnd() * 9;
      return { ...base, x: origin.x, y: origin.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 3 + rnd() * 3.5, vr: (rnd() - 0.5) * 0.3, color: CONFETTI[i % CONFETTI.length], shape: i % 3, life: -(i % 3) * 90 };
    }
    case "balloons":
      return { ...base, x: (0.08 + rnd() * 0.84) * w, y: h + 40 + rnd() * h * 0.5, vx: (rnd() - 0.5) * 0.3, vy: -(1.4 + rnd() * 1.4), r: 16 + rnd() * 12, color: BALLOONS[i % BALLOONS.length], life: -delay * 0.4 };
    case "gold_dust":
      return { ...base, x: origin.x + (rnd() - 0.5) * w * 0.5, y: origin.y + (rnd() - 0.5) * 80, vx: (rnd() - 0.5) * 1.2, vy: -(0.3 + rnd() * 1.2), r: 0.8 + rnd() * 2, color: GOLD[i % GOLD.length], life: -delay * 0.6 };
    case "sparkles":
    default:
      return { ...base, x: rnd() * w, y: rnd() * h * 0.85, r: 4 + rnd() * 8, color: i % 4 === 0 ? "#fff3c4" : "#ffffff", life: -delay, max: 1100 + rnd() * 900 };
  }
}

function drawStar(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const rad = k % 2 === 0 ? r : r * 0.22;
    const a = (Math.PI / 4) * k;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
}

function draw(ctx: CanvasRenderingContext2D, effect: EffectId, p: P, alpha: number) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(p.x, p.y);
  ctx.fillStyle = p.color;
  switch (effect) {
    case "snow":
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "petals":
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "confetti":
      ctx.rotate(p.rot);
      if (p.shape === 0) {
        ctx.scale(1, Math.cos(p.phase + p.life / 120));
        ctx.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9);
      } else if (p.shape === 1) {
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.scale(Math.cos(p.phase + p.life / 140), 1);
        drawStar(ctx, p.r * 1.1);
      }
      break;
    case "balloons": {
      ctx.rotate(Math.sin(p.phase + p.life / 600) * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 0.82, p.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha *= 0.45;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(-p.r * 0.3, -p.r * 0.38, p.r * 0.18, p.r * 0.28, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha)) * 0.7;
      ctx.strokeStyle = "#9a8f80";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, p.r);
      ctx.quadraticCurveTo(6, p.r * 1.8, -2, p.r * 2.6);
      ctx.stroke();
      break;
    }
    case "gold_dust":
      ctx.shadowColor = "#f6dc8a";
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "sparkles":
    default: {
      const t = p.life / p.max;
      const s = Math.sin(Math.PI * t);
      ctx.rotate(t * 1.2);
      ctx.shadowColor = "#fff3c4";
      ctx.shadowBlur = 10;
      drawStar(ctx, p.r * s);
      break;
    }
  }
  ctx.restore();
}

/** A short synthesized chime or pop (no audio files). Only after a user gesture. */
export function playOpeningSound(effect: EffectId) {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    const master = ac.createGain();
    master.gain.value = 0.16;
    master.connect(ac.destination);
    const now = ac.currentTime;
    if (effect === "confetti" || effect === "balloons") {
      const buf = ac.createBuffer(1, ac.sampleRate * 0.12, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
      const src = ac.createBufferSource();
      src.buffer = buf;
      const f = ac.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 1400;
      src.connect(f).connect(master);
      src.start(now);
    }
    const notes = effect === "snow" ? [1318.5, 1568, 1975.5] : [1046.5, 1318.5, 1568, 2093];
    notes.forEach((freq, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = "sine";
      o.frequency.value = freq;
      const t = now + 0.08 + i * 0.09;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.7, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 1.2);
    });
    window.setTimeout(() => void ac.close(), 1800);
  } catch {
    // Sound is decorative; ignore failures.
  }
}

export function OpeningEffect({
  effect,
  intensity = "medium",
  playKey,
  origin,
  contained = false,
  durationMs = DURATION,
  onDone,
}: {
  effect: EffectId;
  intensity?: EffectIntensity;
  /** Increment to play (0 = idle). */
  playKey: number;
  /** Burst origin as a fraction of the canvas (default center, a little high). */
  origin?: { x: number; y: number };
  /** Fill the positioned parent instead of the whole viewport (previews). */
  contained?: boolean;
  durationMs?: number;
  onDone?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  const ox = origin?.x ?? 0.5;
  const oy = origin?.y ?? 0.42;

  useEffect(() => {
    if (!playKey || effect === "none") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (prefersReducedMotion()) {
      doneRef.current?.();
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const area = Math.min(1.4, Math.max(0.5, (w * h) / (900 * 700)));
    const baseCount = { snow: 120, petals: 60, confetti: 140, balloons: 16, gold_dust: 110, sparkles: 46, none: 0 }[effect];
    const n = Math.round(baseCount * COUNTS[intensity] * (effect === "balloons" ? 1 : area));
    const o = { x: w * ox, y: h * oy };
    const parts = Array.from({ length: n }, (_, i) => spawn(effect, w, h, o, i, n));

    let raf = 0;
    let last = performance.now();
    const start = last;
    const tick = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      const elapsed = now - start;
      const k = dt / 16.67;
      ctx.clearRect(0, 0, w, h);
      const fadeAll = elapsed > durationMs - 900 ? Math.max(0, (durationMs - elapsed) / 900) : 1;
      for (const p of parts) {
        p.life += dt;
        if (p.life < 0) continue;
        switch (effect) {
          case "confetti":
            p.vy += 0.22 * k;
            p.vx *= Math.pow(0.985, k);
            p.vy *= Math.pow(0.985, k);
            p.x += (p.vx + Math.sin(p.phase + p.life / 300) * 0.6) * k;
            p.y += p.vy * k;
            p.rot += p.vr * k;
            break;
          case "snow":
          case "petals":
            p.x += (p.vx + Math.sin(p.phase + p.life / (effect === "petals" ? 520 : 900)) * (effect === "petals" ? 0.9 : 0.35)) * k;
            p.y += p.vy * k;
            p.rot += p.vr * k;
            break;
          case "balloons":
            p.x += (p.vx + Math.sin(p.phase + p.life / 700) * 0.4) * k;
            p.y += p.vy * k;
            break;
          case "gold_dust":
            p.x += (p.vx + Math.sin(p.phase + p.life / 400) * 0.3) * k;
            p.y += p.vy * k;
            p.vy -= 0.004 * k;
            break;
          default:
            if (p.life > p.max) {
              p.life = -Math.random() * 600;
              p.x = Math.random() * w;
              p.y = Math.random() * h * 0.85;
            }
        }
        const alpha = effect === "gold_dust" ? Math.min(1, p.life / 300) * (0.5 + 0.5 * Math.sin(p.life / 90 + p.phase)) : 1;
        draw(ctx, effect, p, alpha * fadeAll);
      }
      if (elapsed < durationMs) {
        raf = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
        doneRef.current?.();
      }
    };
    const onVisibility = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      ctx.clearRect(0, 0, w, h);
    };
  }, [playKey, effect, intensity, ox, oy, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-effect={effect}
      className={`pointer-events-none ${contained ? "absolute inset-0 h-full w-full" : "fixed inset-0 z-40 h-dvh w-screen"}`}
    />
  );
}
