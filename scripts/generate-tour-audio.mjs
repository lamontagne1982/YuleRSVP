#!/usr/bin/env node
/**
 * v6.19: make the tour's recorded narration with Microsoft Azure AI Speech, voice Ava Dragon HD
 * (en-US-Ava:DragonHDLatestNeural), at a relaxed pace.
 *
 *   npm run tour:audio -- --dry-run   show every spoken line, no Azure call, nothing written
 *   npm run tour:audio -- --sample    make just the opening line, to listen to first
 *   npm run tour:audio                make every line that isn't recorded yet, then write the manifest
 *
 * v6.21: recordings that already exist are never overwritten, and nothing is deleted automatically.
 *   npm run tour:audio:cleanup        (asks first) removes only recordings no current tour line uses
 *
 * Settings (environment, or asked in the terminal):
 *   AZURE_SPEECH_KEY      your Azure Speech key. If it isn't set, it is typed hidden and never saved.
 *   AZURE_SPEECH_REGION   default eastus
 *   AZURE_SPEECH_VOICE    default en-US-Ava:DragonHDLatestNeural
 *
 * Needs Node 22.6 or newer (it reads the tour's TypeScript files directly). No extra packages.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import readline from "node:readline";
import { collectTourLines, ROOT } from "./tour-lines.mjs";
import { AUDIO_TAG, DEFAULT_VOICE, buildSsml } from "./tour-ssml.mjs";

const AUDIO_DIR = path.join(ROOT, "public", "tour", "audio");
const MANIFEST = path.join(ROOT, "lib", "tour", "audio-manifest.json");
const SAMPLE_DIR = path.join(ROOT, "tour-audio-sample");
const OUTPUT_FORMAT = "audio-24khz-96kbitrate-mono-mp3";
const PACE_MS = 3200; // Azure's free tier allows 20 requests a minute.

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const sample = args.has("--sample");

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 6)) {
  console.error("This needs Node 22.6 or newer (yours is " + process.versions.node + "). Update Node from https://nodejs.org and try again.");
  process.exit(1);
}

// v6.19: the name of a recording is the hash of AUDIO_TAG + the line, exactly as lib/tour/audio.ts computes it.
// The tag means every line is made again for the new voice, and the old recordings are pruned.
const keyOf = (text) => crypto.createHash("sha256").update(AUDIO_TAG + text.trim(), "utf8").digest("hex").slice(0, 12);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fileFor = (dir, text) => path.join(dir, keyOf(text) + ".mp3");
const exists = (f) => fs.existsSync(f) && fs.statSync(f).size > 0;

function ask(question, { hidden = false, fallback = "" } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (chunk) => {
        if (rl.stdoutMuted) {
          if (chunk.includes("\n")) rl.output.write("\n");
          return;
        }
        rl.output.write(chunk);
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer.trim() || fallback);
    });
    if (hidden) rl.stdoutMuted = true;
  });
}

async function synthesize(text, { key, region, voice }) {
  const ssml = buildSsml(text, voice);
  for (let attempt = 1; attempt <= 6; attempt++) {
    let res;
    try {
      res = await fetch("https://" + region + ".tts.speech.microsoft.com/cognitiveservices/v1", {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": key,
          "Content-Type": "application/ssml+xml",
          "X-Microsoft-OutputFormat": OUTPUT_FORMAT,
          "User-Agent": "yulersvp-tour-audio",
        },
        body: ssml,
      });
    } catch (e) {
      if (attempt === 6) throw e;
      await sleep(attempt * 4000);
      continue;
    }
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    if (res.status === 429 || res.status >= 500) {
      const wait = Math.max(Number(res.headers.get("retry-after")) * 1000 || 0, attempt * 15000);
      console.log("   Azure asked us to slow down (HTTP " + res.status + "). Waiting " + Math.round(wait / 1000) + " s...");
      await sleep(wait);
      continue;
    }
    const detail = (await res.text().catch(() => "")).slice(0, 200);
    if (res.status === 401 || res.status === 403) throw new Error("Azure didn't accept the key or region (HTTP " + res.status + "). Check AZURE_SPEECH_KEY and AZURE_SPEECH_REGION.");
    throw new Error("Azure returned HTTP " + res.status + (detail ? ": " + detail : "") + (res.status === 400 ? " (Ava Dragon HD is offered in eastus, westeurope and southeastasia. Check AZURE_SPEECH_REGION.)" : ""));
  }
  throw new Error("Azure kept refusing the request. Try again in a few minutes.");
}

function writeManifest(lines) {
  // v6.21: keep entries earlier versions still point at, so going back to v6.20 keeps its recordings listed.
  const manifest = {};
  try {
    for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(MANIFEST, "utf8")))) {
      if (typeof v === "string" && exists(path.join(AUDIO_DIR, path.basename(v)))) manifest[k] = v;
    }
  } catch {}
  for (const line of lines) {
    if (exists(fileFor(AUDIO_DIR, line.text))) manifest[keyOf(line.text)] = "/tour/audio/" + keyOf(line.text) + ".mp3";
  }
  const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(MANIFEST, JSON.stringify(sorted, null, 2) + "\n");
  return Object.keys(sorted).length;
}

function prune(lines) {
  if (!fs.existsSync(AUDIO_DIR)) return 0;
  const keep = new Set(lines.map((l) => keyOf(l.text) + ".mp3"));
  let n = 0;
  for (const f of fs.readdirSync(AUDIO_DIR)) {
    if (f.endsWith(".mp3") && !keep.has(f)) {
      fs.unlinkSync(path.join(AUDIO_DIR, f));
      n++;
    }
  }
  return n;
}

async function main() {
  const lines = collectTourLines();
  const chars = lines.reduce((n, l) => n + l.text.length, 0);
  const voice = process.env.AZURE_SPEECH_VOICE || DEFAULT_VOICE;
  console.log("Tour narration: " + lines.length + " distinct spoken lines, " + chars.toLocaleString("en-US") + " characters. Voice: " + voice + ".");

  if (dryRun) {
    const todo = lines.filter((l) => !exists(fileFor(AUDIO_DIR, l.text)));
    console.log("Already recorded: " + (lines.length - todo.length) + ". Still to make: " + todo.length + ".");
    // v6.20: when only a few lines are new, list them all (so it's easy to see nothing else will be made again).
    if (todo.length > 0 && todo.length < lines.length && todo.length <= 40) {
      const est = Math.ceil((todo.length * PACE_MS) / 60000);
      console.log("\nStill to make (" + todo.length + ", about " + est + " min):");
      for (const l of todo) console.log("  [" + keyOf(l.text) + "] " + l.text);
    } else {
      console.log("\nSample lines:");
      for (const l of lines.slice(0, 5)) console.log("  [" + keyOf(l.text) + "] " + l.text);
    }
    console.log("\nDry run: nothing was sent to Azure and nothing was written.");
    return;
  }

  const targets = sample ? lines.slice(0, 1) : lines;
  const dir = sample ? SAMPLE_DIR : AUDIO_DIR;
  const todo = targets.filter((l) => sample || !exists(fileFor(dir, l.text)));
  if (!sample) console.log("Already recorded: " + (targets.length - todo.length) + ". To make now: " + todo.length + ".");

  if (todo.length) {
    let key = process.env.AZURE_SPEECH_KEY || "";
    if (!key) {
      if (!process.stdin.isTTY) throw new Error("AZURE_SPEECH_KEY isn't set, and there is no terminal to ask in.");
      key = await ask("Paste your Azure Speech key (it stays hidden and isn't saved): ", { hidden: true });
      if (!key) throw new Error("No key was entered.");
    }
    let region = process.env.AZURE_SPEECH_REGION || "";
    if (!region) region = process.stdin.isTTY ? await ask("Azure region [eastus]: ", { fallback: "eastus" }) : "eastus";
    region = region.toLowerCase();

    fs.mkdirSync(dir, { recursive: true });
    const totalMin = (todo.length * PACE_MS) / 60000;
    let lastCall = 0;
    for (let i = 0; i < todo.length; i++) {
      const line = todo[i];
      const left = ((todo.length - i) * PACE_MS) / 60000;
      console.log("[" + (i + 1) + "/" + todo.length + "] Generating... (~" + (i === 0 ? totalMin : left).toFixed(1) + " min " + (i === 0 ? "total" : "left") + ")  " + line.text.slice(0, 60) + (line.text.length > 60 ? "..." : ""));
      const wait = lastCall + PACE_MS - Date.now();
      if (lastCall && wait > 0) await sleep(wait);
      lastCall = Date.now();
      const mp3 = await synthesize(line.text, { key, region, voice });
      if (mp3.length < 500) throw new Error("Azure sent an empty recording for: " + line.text.slice(0, 60));
      fs.writeFileSync(fileFor(dir, line.text), mp3);
    }
  }

  if (sample) {
    console.log("\nSample ready: tour-audio-sample/" + keyOf(targets[0].text) + ".mp3");
    console.log("Listen to it, then run: npm run tour:audio");
    return;
  }

  // v6.21: never delete or overwrite recordings automatically. Old clips stay for going back to v6.20.
  void prune;
  const count = writeManifest(lines);
  console.log("\nDone. " + count + " recordings are listed. Existing recordings were kept as they were.");
  console.log("To remove recordings no tour uses any more, run: npm run tour:audio:cleanup");
  console.log("Next: git add -A public/tour/audio lib/tour/audio-manifest.json && git commit -m \"Add Ava Dragon HD tour audio\" && git push");
}

main().catch((e) => {
  console.error("\n" + (e && e.message ? e.message : e));
  process.exit(1);
});
