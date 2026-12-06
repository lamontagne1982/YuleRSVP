/** Small grammar helpers shared by emails, texts and share messages. */

const DETERMINERS = new Set(["a", "an", "the", "our", "my", "your", "his", "her", "their", "this", "its"]);
const EVENT_NOUNS = new Set([
  "party", "dinner", "lunch", "brunch", "breakfast", "gathering", "celebration", "get-together", "swap", "exchange", "potluck",
  "bash", "reunion", "feast", "mixer", "social", "open", "house", "cookout", "barbecue", "bbq", "tea", "night", "evening",
  "shower", "ceremony", "party!", "event", "meetup", "hangout", "service", "game", "movie", "workshop", "decorating",
]);

/** "Christmas party" → "the Christmas party"; "Maya's 7th birthday", "Friendsgiving", "A birthday party" stay natural. */
export function inSentence(title: string): string {
  const t = title.trim().replace(/\s+/g, " ");
  if (!t) return "the party";
  const words = t.split(" ");
  const first = words[0].toLowerCase().replace(/[^a-z']/g, "");
  if (DETERMINERS.has(first)) return first.length ? first + t.slice(words[0].length) : t;
  if (/^[^\s]+'s?\s/i.test(t) || /^[^\s]+s'\s/i.test(t)) return t;
  if (/^\d/.test(t)) return t;
  const last = words[words.length - 1].toLowerCase().replace(/[^a-z-]/g, "");
  if (words.length > 1 && EVENT_NOUNS.has(last)) return `the ${t}`;
  return t;
}
