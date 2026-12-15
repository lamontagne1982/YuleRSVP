/** v6.23: fill-in prompts for questions about the guest of honor (spec section 5). {name} is the honoree's first name. */
const PROMPTS: Record<string, string[]> = {
  graduation: ["Where is {name} going next?", "What was {name}'s favorite class?"],
  retirement: ["How many years did {name} work there?", "What was {name}'s very first job?"],
  baby_shower: ["What month is the baby due?", "What was {name}'s childhood nickname?"],
  birthday: ["What year was {name} born?", "What's {name}'s go-to snack?"],
  celebration_of_life: ["Do you remember where {name} grew up?", "Do you remember {name}'s favorite song?", "Do you remember what {name} always cooked for holidays?"],
};

export function honoreePrompts(category: string | null | undefined, name: string | null | undefined): string[] {
  const list = PROMPTS[category ?? ""] ?? [];
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  if (!first) return list.filter((p) => !p.includes("{name}"));
  return list.map((p) => p.replaceAll("{name}", first));
}
