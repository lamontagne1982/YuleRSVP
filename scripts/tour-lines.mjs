/**
 * v6.18: every line the tour speaks, found from the tour code itself (the single source of truth).
 *
 * The player speaks exactly narrationOf(step, data) (lib/tour/types.ts). The text of a line can depend
 * on the story's path (email or group chat, online or in person, how the guest joins, the occasion),
 * so this walks every part, every fork choice and every step, on every path, and collects each
 * distinct spoken string. Run with Node 22.6+ (it reads the TypeScript tour files directly).
 */
import { register } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, "..");

// Let Node load the app's "@/..." imports and extensionless ".ts" files.
const loader = `
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const ROOT = ${JSON.stringify(ROOT)};
export async function resolve(spec, ctx, next) {
  let s = spec;
  if (s.startsWith("@/")) s = pathToFileURL(path.join(ROOT, s.slice(2))).href;
  if ((s.startsWith(".") || s.startsWith("file:")) && ctx.parentURL) {
    const base = s.startsWith("file:") ? fileURLToPath(s) : path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), s);
    for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
      if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) return { url: pathToFileURL(base + ext).href, shortCircuit: true };
    }
  }
  return next(spec, ctx);
}
`;
register("data:text/javascript," + encodeURIComponent(loader));

const tours = await import(pathToFileURL(path.join(ROOT, "lib/tour/tours/index.ts")).href);
const types = await import(pathToFileURL(path.join(ROOT, "lib/tour/types.ts")).href);
const { narrationOf } = types;

/** A fixed day, so lines never depend on when the script runs. */
const DAY = new Date(2026, 10, 2, 12);

function choicesOf(step) {
  return step.advanceOn && step.advanceOn.on === "choice" ? step.advanceOn.options : [];
}

/**
 * Returns [{ text, steps: [step ids], parts: [part ids] }], one entry per distinct spoken line,
 * in the order the tour first says them.
 */
export function collectTourLines() {
  const found = new Map();
  const note = (text, stepId, partId) => {
    const t = String(text ?? "").trim();
    if (!t) return;
    if (!found.has(t)) found.set(t, { text: t, steps: [], parts: [] });
    const e = found.get(t);
    if (!e.steps.includes(stepId)) e.steps.push(stepId);
    if (!e.parts.includes(partId)) e.parts.push(partId);
  };

  for (const tour of tours.TOURS) {
    const base = tour.initialData(DAY);
    const runs = [{ id: "full", steps: tour.steps, data: { ...base } }];
    for (const part of tour.parts ?? []) {
      let steps = part.steps;
      if (!steps) {
        const from = tour.steps.findIndex((s) => s.id === part.from);
        const to = tour.steps.findIndex((s) => s.id === part.to);
        steps = from >= 0 && to >= from ? tour.steps.slice(from, to + 1) : [];
      }
      runs.push({ id: part.id, steps, data: { ...base, ...part.data(base) } });
    }
    for (const run of runs) {
      // Explore every combination of fork choices: a state is the data so far plus the step index.
      const seen = new Set();
      const stack = [{ i: 0, data: run.data }];
      while (stack.length) {
        const { i, data } = stack.pop();
        if (i >= run.steps.length) continue;
        const key = i + "|" + JSON.stringify(data);
        if (seen.has(key)) continue;
        seen.add(key);
        const step = run.steps[i];
        if (step.when && !step.when(data)) {
          stack.push({ i: i + 1, data });
          continue;
        }
        note(narrationOf(step, data), step.id, run.id);
        const options = choicesOf(step);
        if (options.length) {
          for (const o of options) stack.push({ i: i + 1, data: { ...data, ...o.set } });
        } else if (step.id === "guests" && data.guestIds.length === 0) {
          // The visitor picks the guests on this screen. Every non-empty pick is possible; picking none
          // carries on with the first four example contacts (new-card.tsx).
          const ids = data.contacts.map((c) => c.id);
          for (let mask = 1; mask < 1 << ids.length; mask++) {
            stack.push({ i: i + 1, data: { ...data, guestIds: ids.filter((_, k) => mask & (1 << k)) } });
          }
          stack.push({ i: i + 1, data: { ...data, guestIds: ids.slice(0, 4) } });
        } else {
          stack.push({ i: i + 1, data });
        }
      }
    }
  }
  return [...found.values()];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const lines = collectTourLines();
  console.log(lines.length + " distinct spoken lines, " + lines.reduce((n, l) => n + l.text.length, 0) + " characters");
  if (process.argv.includes("--list")) lines.forEach((l, i) => console.log(String(i + 1).padStart(3) + " [" + l.steps.join(",") + "] " + l.text));
  void fs;
}
