"use client";

/**
 * Soft sounds for the game, all on this device only: the reveal plays the app's sparkle chime
 * (/tour/sparkle-chime.mp3, from the chime work); the ribbon "zip" and the finale's little roll are
 * gentle bell tones made right here. No buzzers, and nothing plays for a miss.
 */
let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    ctx = ctx ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function bell(a: AudioContext, freq: number, at: number, gain: number, decay: number) {
  const o = a.createOscillator();
  const o2 = a.createOscillator();
  const g = a.createGain();
  o.type = "sine";
  o2.type = "sine";
  o.frequency.value = freq;
  o2.frequency.value = freq * 2.76;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  o.connect(g);
  o2.connect(g);
  g.connect(a.destination);
  o.start(at);
  o2.start(at);
  o.stop(at + decay + 0.05);
  o2.stop(at + decay + 0.05);
}

let chime: HTMLAudioElement | null = null;
export function playRevealChime() {
  try {
    chime = chime ?? new Audio("/tour/sparkle-chime.mp3");
    chime.volume = 0.35;
    chime.currentTime = 0;
    void chime.play().catch(() => undefined);
  } catch {
    /* sound is a nicety */
  }
}

/** The ribbon "zip" as the clock starts: a quick run of soft high notes. */
export function playZip() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  [1568, 1760, 1976, 2349].forEach((f, i) => bell(a, f, t + i * 0.035, 0.03, 0.35));
}

/** Before "And the winner is…": a short rising roll of bells. */
export function playRoll() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  [523, 659, 784, 880, 1047, 1319].forEach((f, i) => bell(a, f, t + i * 0.12, 0.05, 1.2));
}

/** Read it to me: the question and its answers, on this device only. */
export function readAloud(text: string): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.95;
  u.volume = 0.9;
  window.speechSynthesis.speak(u);
  return true;
}
