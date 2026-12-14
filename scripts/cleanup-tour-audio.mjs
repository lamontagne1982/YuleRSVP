#!/usr/bin/env node
/**
 * v6.21: optional clean-up of tour recordings. Only deletes MP3s in public/tour/audio that no line of
 * the current tours uses, and only after you type "yes". Nothing else in the project deletes recordings.
 *
 *   npm run tour:audio:cleanup             list unused recordings and ask before deleting
 *   npm run tour:audio:cleanup -- --dry-run   only list them
 *
 * Keep a copy of v6.20 (the git tag v6.20) before cleaning up, because older versions may use some of these.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import readline from "node:readline";
import { collectTourLines, ROOT } from "./tour-lines.mjs";
import { AUDIO_TAG } from "./tour-ssml.mjs";

const AUDIO_DIR = path.join(ROOT, "public", "tour", "audio");
const keyOf = (text) => crypto.createHash("sha256").update(AUDIO_TAG + text.trim(), "utf8").digest("hex").slice(0, 12);
const dryRun = process.argv.includes("--dry-run");

const used = new Set(collectTourLines().map((l) => keyOf(l.text) + ".mp3"));
const files = fs.existsSync(AUDIO_DIR) ? fs.readdirSync(AUDIO_DIR).filter((f) => f.endsWith(".mp3")) : [];
const unused = files.filter((f) => !used.has(f));
console.log(files.length + " recordings, " + (files.length - unused.length) + " used by the current tours, " + unused.length + " not used.");
for (const f of unused) console.log("  " + f);
if (!unused.length || dryRun) {
  console.log(dryRun ? "Dry run: nothing was deleted." : "Nothing to clean up.");
  process.exit(0);
}
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.question('Delete these ' + unused.length + ' unused recordings? Type "yes" to delete: ', (answer) => {
  rl.close();
  if (answer.trim().toLowerCase() !== "yes") {
    console.log("Nothing was deleted.");
    return;
  }
  for (const f of unused) fs.unlinkSync(path.join(AUDIO_DIR, f));
  console.log("Deleted " + unused.length + " unused recordings.");
});
