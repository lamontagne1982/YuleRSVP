"use client";

/**
 * v6.11 background music for the guided tour. Made live in the browser with the Web Audio
 * API (no recordings, no licences): three original, gentle loops plus "Music off".
 * - Low volume, on by default; it dips while the narrator speaks and lifts for a celebration.
 * - Independent of the voice: Sound off stops the narration, the music has its own switch.
 * - The choice is remembered for the visit (sessionStorage) and starts on the first tap.
 */

export type TrackId = "fireside" | "snowfall" | "sleigh" | "off";
export const TRACKS: { id: TrackId; label: string }[] = [
  { id: "fireside", label: "Fireside" },
  { id: "snowfall", label: "Snowfall" },
  { id: "sleigh", label: "Sleigh bells" },
  { id: "off", label: "Music off" },
];

const KEY = "yt-music";
/** v6.19: the brand sparkle is a real recording (a warm music box and golden chord, 3.8 s). It lives outside public/tour/audio/ so the narration generator never prunes it. */
export const SPARKLE_CHIME_SRC = "/tour/sparkle-chime.mp3";
const CHIME_VOLUME = 0.6;
const BASE = 0.11;
const DUCK = 0.035;
const LIFT = 0.2;

/** Note number to frequency (A4 = 69). */
const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

// Progressions (MIDI root notes and chord tones), all original voicings of common chords.
const FIRESIDE = [
  [53, 57, 60, 64], // Fmaj7
  [50, 57, 60, 65], // Dm
  [46, 58, 62, 65], // Bb
  [48, 55, 60, 64], // C
];
const SNOW = [72, 74, 77, 79, 81, 84, 81, 79];
const SLEIGH = [
  [55, 59, 62, 67],
  [52, 59, 64, 67],
  [48, 60, 64, 67],
  [50, 57, 62, 66],
];

export function savedTrack(): TrackId {
  try {
    const v = window.sessionStorage.getItem(KEY) as TrackId | null;
    return v && TRACKS.some((t) => t.id === v) ? v : "fireside";
  } catch {
    return "fireside";
  }
}

export class TourMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private timer: number | null = null;
  private nextAt = 0;
  private beat = 0;
  private ducked = false;
  private chime: HTMLAudioElement | null = null;
  private chimeToken = 0;
  private lifted = 0;
  track: TrackId = "off";

  /** Call from a tap (browsers only allow sound after one). */
  start(track: TrackId) {
    this.setTrack(track);
  }

  setTrack(track: TrackId) {
    this.track = track;
    try {
      window.sessionStorage.setItem(KEY, track);
    } catch {
      /* private mode */
    }
    if (track === "off") {
      this.stopChime();
      return this.silence();
    }
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = "lowpass";
      this.filter.frequency.value = 2400;
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.filter.connect(this.master);
      this.master.connect(this.ctx.destination);
    }
    void this.ctx.resume();
    this.beat = 0;
    this.nextAt = this.ctx.currentTime + 0.1;
    this.level(1.2);
    if (this.timer === null) this.timer = window.setInterval(() => this.schedule(), 120);
  }

  /** The narrator is talking: dip under the voice. */
  duck(on: boolean) {
    this.ducked = on;
    this.level(on ? 0.5 : 1.4);
  }

  /** A celebration: lift for a few seconds, then settle back. */
  lift(ms = 5000) {
    this.lifted = Date.now() + ms;
    this.level(0.6);
    window.setTimeout(() => this.level(1.5), ms + 20);
  }

  /**
   * v6.19 the brand sparkle: plays the recorded chime (/tour/sparkle-chime.mp3). Its peak is about half a second in, so
   * starting it at OUTRO.chimeAt lands the peak on the logo's sparkle. The music switch and the tour's Sound off silence it
   * too, and the player calls it only when no line is being spoken. If the recording can't load or play, the old
   * Web Audio chime (sparkleSynth) plays instead.
   */
  sparkle(muted = false) {
    if (this.track === "off" || muted) return;
    this.stopChime(true);
    const token = ++this.chimeToken;
    const fallback = () => {
      if (token !== this.chimeToken) return; // stopped or replaced meanwhile (or already handled): stay quiet
      this.chimeToken++;
      this.chime = null;
      this.sparkleSynth();
    };
    try {
      const el = new Audio(SPARKLE_CHIME_SRC);
      el.volume = CHIME_VOLUME;
      el.preload = "auto";
      this.chime = el;
      el.addEventListener("error", fallback, { once: true });
      const started = el.play();
      if (started && typeof started.catch === "function") started.catch(fallback);
    } catch {
      fallback();
    }
  }

  /** Stops the recorded chime (with a very short fade, so it never clicks). Safe to call at any time. */
  stopChime(immediate = false) {
    this.chimeToken++;
    const el = this.chime;
    this.chime = null;
    if (!el) return;
    const finish = () => {
      el.pause();
      el.removeAttribute("src");
    };
    if (immediate || el.paused) return finish();
    const v0 = el.volume;
    let n = 0;
    const id = window.setInterval(() => {
      n++;
      el.volume = Math.max(0, v0 * (1 - n / 6));
      if (n >= 6) {
        window.clearInterval(id);
        finish();
      }
    }, 20);
  }

  /** The v6.13 Web Audio chime: the fallback when the recording can't be played. */
  private sparkleSynth() {
    const ctx = this.ctx;
    if (!ctx || this.track === "off") return;
    void ctx.resume();
    const bus = ctx.createGain();
    bus.gain.value = 0.9;
    bus.connect(ctx.destination);
    const t0 = ctx.currentTime + 0.05;
    [84, 88, 91, 96, 100, 103].forEach((n, i) => {
      const at = t0 + i * 0.085;
      for (const [type, vol, mult] of [["sine", 0.06, 1], ["triangle", 0.018, 2]] as const) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type;
        o.frequency.value = hz(n) * mult;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(vol, at + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
        o.connect(g);
        g.connect(bus);
        o.start(at);
        o.stop(at + 1.2);
      }
    });
    // A soft shimmer of noise above it.
    const len = Math.floor(ctx.sampleRate * 0.9);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7000;
    const ng = ctx.createGain();
    ng.gain.value = 0.012;
    src.connect(hp);
    hp.connect(ng);
    ng.connect(bus);
    src.start(t0 + 0.1);
    window.setTimeout(() => bus.disconnect(), 2500);
  }

  stop() {
    this.stopChime(true);
    this.silence();
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }

  private target() {
    if (this.track === "off") return 0;
    if (this.lifted > Date.now()) return this.ducked ? BASE : LIFT;
    return this.ducked ? DUCK : BASE;
  }

  private level(seconds: number) {
    if (!this.ctx || !this.master) return;
    const g = this.master.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(this.target(), t + seconds);
  }

  private silence() {
    if (!this.ctx || !this.master) return;
    const g = this.master.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + 0.6);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || this.track === "off") return;
    while (this.nextAt < ctx.currentTime + 0.5) {
      this.play(this.track, this.beat, this.nextAt);
      const step = this.track === "fireside" ? 0.5 : this.track === "snowfall" ? 0.42 : 0.3;
      this.nextAt += step;
      this.beat++;
    }
  }

  private play(track: TrackId, beat: number, at: number) {
    if (track === "fireside") {
      // A soft pad: one chord every 8 beats, a quiet melody note on some beats.
      const bar = Math.floor(beat / 8) % FIRESIDE.length;
      if (beat % 8 === 0) for (const n of FIRESIDE[bar]) this.tone(hz(n), at, 4.2, "triangle", 0.12, 0.9);
      if (beat % 2 === 1 && (beat * 7) % 5 < 3) this.tone(hz(FIRESIDE[bar][(beat >> 1) % 4] + 12), at, 0.9, "sine", 0.07, 0.02);
    } else if (track === "snowfall") {
      // A music box: a slow pentatonic figure over a held low note.
      const n = SNOW[(beat * 3 + Math.floor(beat / 8)) % SNOW.length];
      this.tone(hz(n), at, 1.4, "sine", 0.09, 0.005);
      this.tone(hz(n + 12), at, 0.5, "sine", 0.02, 0.005);
      if (beat % 16 === 0) this.tone(hz(53), at, 6.5, "triangle", 0.08, 1.5);
    } else if (track === "sleigh") {
      // Bell plucks on a gentle swing, a soft shaker underneath.
      const bar = Math.floor(beat / 8) % SLEIGH.length;
      const chord = SLEIGH[bar];
      if (beat % 8 === 0) for (const n of chord) this.tone(hz(n), at, 2.3, "triangle", 0.06, 0.3);
      if (beat % 2 === 0) this.tone(hz(chord[(beat >> 1) % 4] + 24), at, 0.6, "sine", 0.05, 0.003);
      this.shake(at, beat % 2 === 0 ? 0.025 : 0.012);
    }
  }

  private tone(freq: number, at: number, len: number, type: OscillatorType, vol: number, attack: number) {
    const ctx = this.ctx;
    if (!ctx || !this.filter) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g);
    g.connect(this.filter);
    o.start(at);
    o.stop(at + len + 0.05);
  }

  private noise: AudioBuffer | null = null;
  private shake(at: number, vol: number) {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.08), ctx.sampleRate);
      const ch = this.noise.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
    }
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 6000;
    const g = ctx.createGain();
    g.gain.value = vol;
    s.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    s.start(at);
  }
}
