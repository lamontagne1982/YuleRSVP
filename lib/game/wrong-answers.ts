/** "Suggest three wrong answers": nearby numbers, nearby years, other months or nearby dates. No outside service. */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function pick<T>(list: T[], n: number, random: () => number): T[] {
  const copy = [...list];
  const out: T[] = [];
  while (copy.length && out.length < n) out.push(copy.splice(Math.floor(random() * copy.length), 1)[0]);
  return out;
}

export function canSuggest(right: string): boolean {
  return suggestWrong(right, () => 0.5) !== null;
}

export function suggestWrong(right: string, random: () => number = Math.random): [string, string, string] | null {
  const t = right.trim();
  if (!t) return null;
  // A month, with or without a day: "December", "December 26"
  const md = t.match(/^([A-Za-z]+)(?:\s+(\d{1,2}))?$/);
  if (md) {
    const m = MONTHS.findIndex((x) => x.toLowerCase() === md[1].toLowerCase() || x.slice(0, 3).toLowerCase() === md[1].toLowerCase());
    if (m >= 0) {
      if (md[2]) {
        const day = Number(md[2]);
        const days = [-7, -3, -2, -1, 1, 2, 3, 5, 7].map((d) => day + d).filter((d) => d >= 1 && d <= 28 && d !== day);
        return pick(days, 3, random).map((d) => MONTHS[m] + " " + d) as [string, string, string];
      }
      const others = [-2, -1, 1, 2, 3, 6].map((d) => MONTHS[(m + d + 12) % 12]);
      return pick([...new Set(others)], 3, random) as [string, string, string];
    }
  }
  // A number (or a year), with an optional word after it: "14", "1843", "14 years"
  const num = t.match(/^(\d[\d,]*)(\s+[A-Za-z ]+)?$/);
  if (num) {
    const n = Number(num[1].replace(/,/g, ""));
    const unit = num[2] ?? "";
    const year = n >= 1000 && n <= 2100 && !num[1].includes(",");
    const steps = year ? [-25, -10, -5, -2, 2, 5, 10, 20] : n < 10 ? [-3, -2, -1, 1, 2, 3, 4] : n < 50 ? [-6, -4, -2, 2, 3, 5, 8] : [-0.3, -0.2, -0.1, 0.1, 0.2, 0.4].map((f) => Math.round(n * f) || 1);
    const values = [...new Set(steps.map((s) => n + s).filter((v) => v >= 0 && v !== n))];
    const fmt = (v: number) => (year || !num[1].includes(",") ? String(v) : v.toLocaleString("en-US"));
    const out = pick(values, 3, random).map((v) => fmt(v) + unit);
    return out.length === 3 ? (out as [string, string, string]) : null;
  }
  return null;
}
