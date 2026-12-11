import manifestJson from "@/lib/tour/audio-manifest.json";

/**
 * v6.19: pre-recorded tour narration (Microsoft Azure AI Speech, en-US-Ava:DragonHDLatestNeural, a relaxed pace).
 * (v6.18 used en-US-AvaMultilingualNeural.)
 *
 * Every spoken line is named by a short hash of AUDIO_TAG plus its exact text (the text the player passes to speak(),
 * with "Yule R.S.V.P." as spoken). The tag changed in v6.19, so every line has a new name: `npm run tour:audio` makes all
 * of them again with the new voice and removes the old ones. lib/tour/audio-manifest.json maps that hash to the MP3 under
 * public/tour/audio/. scripts/generate-tour-audio.mjs writes both. Before it has run, the manifest is {}
 * and every line uses the browser's voice, exactly as before.
 *
 * The hash is SHA-256 of AUDIO_TAG + text, first 12 hex characters. It is computed here in plain TypeScript so the lookup
 * is instant and works the same in the browser and in tests. scripts/generate-tour-audio.mjs uses
 * Node's crypto and must give the same result (checked by the unit test).
 */

export type AudioManifest = Record<string, string>;

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256Hex(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const bitLen = bytes.length * 8;
  const padded = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 4, bitLen >>> 0);
  view.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000));
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
  }
  return Array.from(h, (x) => x.toString(16).padStart(8, "0")).join("");
}

/** Part of every recording's name: the voice and version. Must equal AUDIO_TAG in scripts/tour-ssml.mjs (a test checks it). */
export const AUDIO_TAG = "ava-hd-1:";

/** The name of a spoken line: first 12 hex characters of the SHA-256 of AUDIO_TAG + its exact text. */
export function audioKey(text: string): string {
  return sha256Hex(AUDIO_TAG + text.trim()).slice(0, 12);
}

/** Where a line's recording lives. */
export function audioPath(text: string): string {
  return "/tour/audio/" + audioKey(text) + ".mp3";
}

const manifest = manifestJson as AudioManifest;

/** The recorded MP3 for this spoken line, or null when there isn't one (then the browser voice speaks it). */
export function recordedAudioFor(text: string, table: AudioManifest = manifest): string | null {
  const src = table[audioKey(text)];
  return typeof src === "string" && src.startsWith("/tour/audio/") ? src : null;
}

/**
 * A safety net for a recording that never says it ended: its own length plus a margin, or an
 * estimate from the text (about 13 characters a second) until the length is known.
 */
export function audioSafetyMs(text: string, durationSeconds?: number): number {
  if (durationSeconds && Number.isFinite(durationSeconds) && durationSeconds > 0) return Math.ceil(durationSeconds * 1000) + 2500;
  return Math.max(8000, text.length * 130 + 4000);
}

/**
 * The automated walks replace the browser voice with a fast stand-in (a plain object with __spoken).
 * Recorded audio steps aside for it, so the walks stay fast and keep counting spoken lines and cuts.
 */
export function speechIsStandIn(): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  // The walks' stand-in is a plain object; the real one is a SpeechSynthesis instance.
  return typeof SpeechSynthesis === "undefined" || !(window.speechSynthesis instanceof SpeechSynthesis);
}
