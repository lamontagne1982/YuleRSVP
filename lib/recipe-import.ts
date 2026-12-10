/**
 * v6.12 recipe import and clean-up (pure, runs in the browser and on the server).
 *  - recipeFromHtml: a recipe page's schema.org Recipe (JSON-LD), the format almost every
 *    recipe site publishes for search engines.
 *  - tidySteps: one action per step (long paragraphs split into sentences).
 *  - findTimers / amountParts: timers ("bake 10 minutes") and amounts ("3 cups") for the preview
 *    and the cook-together view.
 */

export type ImportedRecipe = { title: string; ingredients: string[]; steps: string[]; notes: string };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", deg: "°", frac12: "½", frac14: "¼", frac34: "¾", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function clean(s: unknown): string {
  if (typeof s !== "string") return "";
  return decodeEntities(s.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function isRecipe(node: unknown): node is Record<string, unknown> {
  if (!node || typeof node !== "object") return false;
  const t = (node as Record<string, unknown>)["@type"];
  return t === "Recipe" || (Array.isArray(t) && t.includes("Recipe"));
}

function findRecipe(node: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 6 || !node || typeof node !== "object") return null;
  if (isRecipe(node)) return node;
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipe(n, depth + 1);
      if (r) return r;
    }
    return null;
  }
  const o = node as Record<string, unknown>;
  for (const k of ["@graph", "mainEntity", "itemListElement"]) {
    const r = findRecipe(o[k], depth + 1);
    if (r) return r;
  }
  return null;
}

function instructionLines(x: unknown, depth = 0): string[] {
  if (depth > 5 || x == null) return [];
  if (typeof x === "string") return x.split(/\n+/).map(clean).filter(Boolean);
  if (Array.isArray(x)) return x.flatMap((i) => instructionLines(i, depth + 1));
  if (typeof x === "object") {
    const o = x as Record<string, unknown>;
    if (o.itemListElement) return instructionLines(o.itemListElement, depth + 1);
    return instructionLines(o.text ?? o.name ?? "", depth + 1);
  }
  return [];
}

/** The first schema.org Recipe in a page's JSON-LD, or null. */
export function recipeFromHtml(html: string): ImportedRecipe | null {
  const re = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    let data: unknown;
    try {
      data = JSON.parse(m[1].trim());
    } catch {
      continue;
    }
    const r = findRecipe(data);
    if (!r) continue;
    const ing = Array.isArray(r.recipeIngredient) ? r.recipeIngredient : Array.isArray(r.ingredients) ? r.ingredients : [];
    const ingredients = (ing as unknown[]).map(clean).filter(Boolean).slice(0, 80);
    const steps = instructionLines(r.recipeInstructions).slice(0, 80);
    if (ingredients.length === 0 && steps.length === 0) continue;
    return { title: clean(r.name).slice(0, 120), ingredients, steps, notes: clean(r.description).slice(0, 400) };
  }
  return null;
}

/**
 * One action per step: a paragraph with several sentences becomes several steps.
 * Very short sentences ("Stir.") stay with the step before so the list doesn't get choppy.
 */
export function tidySteps(lines: string[]): string[] {
  const out: string[] = [];
  for (const raw of lines) {
    const line = raw.replace(/^\s*(?:step\s*)?\d{1,2}[.):-]?\s+/i, "").trim();
    if (!line) continue;
    const parts = line.split(/(?<=[.!?])\s+(?=[A-Z])/).map((p) => p.trim()).filter(Boolean);
    for (const p of parts) {
      const words = p.split(/\s+/).length;
      if (words < 4 && out.length > 0 && parts.length > 1) out[out.length - 1] += " " + p;
      else out.push(p);
    }
  }
  return out.slice(0, 60);
}

export type Timer = { label: string; seconds: number };

const TIMER = /(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/gi;

/** Timers in a step: "Bake 10 to 12 minutes" → [{ label: "12 min", seconds: 720 }] (the longer end). */
export function findTimers(step: string): Timer[] {
  const out: Timer[] = [];
  for (const m of step.matchAll(TIMER)) {
    const n = Number(m[2] ?? m[1]);
    const unit = m[3].toLowerCase();
    const mult = unit.startsWith("h") ? 3600 : unit.startsWith("m") ? 60 : 1;
    const seconds = Math.round(n * mult);
    if (seconds <= 0 || seconds > 24 * 3600) continue;
    const label = mult === 3600 ? n + (n === 1 ? " hour" : " hours") : mult === 60 ? n + " min" : n + " sec";
    out.push({ label, seconds });
  }
  return out;
}

const AMOUNT = /((?:\d+\s+)?\d+\/\d+|\d+(?:\.\d+)?|[½¼¾⅓⅔⅛])(?:\s*(?:-|–|to)\s*\d+(?:\.\d+)?)?(?:\s*(?:cups?|c\.|tablespoons?|tbsp\.?|teaspoons?|tsp\.?|grams?|g|kilograms?|kg|ml|millilit(?:er|re)s?|lit(?:er|re)s?|l|ounces?|oz\.?|pounds?|lbs?\.?|pinch(?:es)?|cloves?|sticks?|cans?|eggs?|large|medium|small|°\s?[FC]|degrees(?:\s[FC])?))?(?![\w/])/g;

/** Split text into plain and amount parts so amounts can be highlighted. */
export function amountParts(text: string): { text: string; amount: boolean }[] {
  const out: { text: string; amount: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(AMOUNT)) {
    const i = m.index ?? 0;
    if (!m[0].trim()) continue;
    if (i > last) out.push({ text: text.slice(last, i), amount: false });
    out.push({ text: m[0], amount: true });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), amount: false });
  return out;
}
