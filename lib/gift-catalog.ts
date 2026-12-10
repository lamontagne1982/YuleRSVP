/**
 * v6.9 curated gift ideas (editorial, data-driven). Each idea is a well-known kind of
 * holiday gift with a typical price band, who it suits and what it's best for. They
 * open an Amazon search for the idea (with the site's tag), never a specific product,
 * so nothing goes stale and no price, rating or review count is ever made up.
 *
 * Bands are typical street prices for the kind of gift, shown as "about $15–25".
 * "popular" marks the evergreen best sellers of the season (editorial, not live data).
 * Departments lean to Kitchen, Cozy clothes, Home, and Toys & games.
 */
/** Catalog departments (v6.10 adds treats, self-care and gadgets). */
export type CatalogDept = "kitchen" | "treats" | "apparel" | "home" | "toys" | "selfcare" | "gadgets";

export const DEPTS: { id: CatalogDept; label: string }[] = [
  { id: "kitchen", label: "Kitchen" },
  { id: "treats", label: "Treats" },
  { id: "apparel", label: "Cozy clothes" },
  { id: "home", label: "Home" },
  { id: "toys", label: "Games & toys" },
  { id: "selfcare", label: "Self-care" },
  { id: "gadgets", label: "Gadgets" },
];

export type BudgetBand = "under15" | "15to25" | "25to50" | "50plus";
export type Recipient = "anyone" | "family" | "coworker" | "kid" | "teen";

export type CatalogIdea = {
  id: string;
  title: string;
  /** One short line: what it is. */
  blurb: string;
  /** Typical low and high price in US dollars (for the band and the limit filter). */
  low: number;
  high: number;
  dept: CatalogDept;
  recipients: Recipient[];
  /** "Best for" in everyday words. */
  bestFor: string;
  /** A seasonal favorite (shown first). */
  popular?: boolean;
  /** What to search for on Amazon. */
  search: string;
  /** Amazon department for the search (i=). */
  amazonDept: string;
  /** v6.12: ages it suits. Missing: worked out from recipients (kid, teen, adult). */
  ages?: AgeBand[];
};

/** v6.12: age filter. */
export type AgeBand = "0-2" | "3-5" | "6-8" | "9-12" | "teen" | "adult";
export const AGES: { id: AgeBand | "all"; label: string }[] = [
  { id: "all", label: "Any age" },
  { id: "0-2", label: "Baby (0–2)" },
  { id: "3-5", label: "Ages 3–5" },
  { id: "6-8", label: "Ages 6–8" },
  { id: "9-12", label: "Ages 9–12" },
  { id: "teen", label: "Teens" },
  { id: "adult", label: "Adults" },
];

/** The ages an idea suits. */
export function agesOf(idea: Pick<CatalogIdea, "ages" | "recipients">): AgeBand[] {
  if (idea.ages?.length) return idea.ages;
  const out: AgeBand[] = [];
  if (idea.recipients.includes("kid")) out.push("6-8", "9-12");
  if (idea.recipients.includes("teen")) out.push("teen");
  if (idea.recipients.some((r) => r === "anyone" || r === "family" || r === "coworker")) out.push("adult");
  return out;
}

export type CatalogSort = "best" | "low" | "high";
export const SORTS: { id: CatalogSort; label: string }[] = [
  { id: "best", label: "Best match" },
  { id: "low", label: "Price: low to high" },
  { id: "high", label: "Price: high to low" },
];

export const BANDS: { id: BudgetBand; label: string; min: number; max: number }[] = [
  { id: "under15", label: "Under $15", min: 0, max: 15 },
  { id: "15to25", label: "$15–25", min: 15, max: 25 },
  { id: "25to50", label: "$25–50", min: 25, max: 50 },
  { id: "50plus", label: "$50+", min: 50, max: Infinity },
];

export const RECIPIENTS: { id: Recipient; label: string }[] = [
  { id: "anyone", label: "Anyone" },
  { id: "family", label: "Family" },
  { id: "coworker", label: "Coworker" },
  { id: "kid", label: "Kid" },
  { id: "teen", label: "Teen" },
];

const K = "kitchen", A = "fashion", H = "garden", T = "toys-and-games", G = "grocery", B = "beauty", E = "electronics", BK = "stripbooks", SP = "sporting";

export const CATALOG: CatalogIdea[] = [
  // Kitchen
  { id: "cocoa-set", title: "Hot cocoa gift set", blurb: "Cocoa, marshmallows and a mug or two.", low: 15, high: 25, dept: "kitchen", recipients: ["anyone", "family", "coworker", "kid"], bestFor: "Cozy nights in", popular: true, search: "hot cocoa gift set", amazonDept: K },
  { id: "holiday-mug", title: "Holiday mug", blurb: "A cheerful mug for coffee, tea or cocoa.", low: 10, high: 15, dept: "kitchen", recipients: ["anyone", "coworker", "family", "teen"], bestFor: "Easy office swap", popular: true, search: "christmas mug", amazonDept: K },
  { id: "insulated-tumbler", title: "Insulated tumbler", blurb: "Keeps coffee hot on the commute.", low: 20, high: 35, dept: "kitchen", recipients: ["anyone", "coworker", "teen", "family"], bestFor: "People on the go", popular: true, search: "insulated tumbler with lid", amazonDept: K },
  { id: "cookie-cutters", title: "Holiday cookie cutter set", blurb: "Stars, trees and snowflakes for baking day.", low: 8, high: 15, dept: "kitchen", recipients: ["family", "kid", "anyone"], bestFor: "Bakers and families", search: "christmas cookie cutter set", amazonDept: K },
  { id: "pour-over", title: "Pour-over coffee set", blurb: "A simple dripper and filters for slow mornings.", low: 20, high: 35, dept: "kitchen", recipients: ["anyone", "coworker", "family"], bestFor: "Coffee lovers", search: "pour over coffee maker set", amazonDept: K },
  { id: "tea-sampler", title: "Tea sampler", blurb: "A box of loose teas or tea bags to try.", low: 12, high: 25, dept: "kitchen", recipients: ["anyone", "coworker", "family"], bestFor: "Tea drinkers", search: "tea sampler gift box", amazonDept: K },
  { id: "cast-iron", title: "Small cast iron skillet", blurb: "Lasts for decades with a little care.", low: 20, high: 30, dept: "kitchen", recipients: ["family", "anyone"], bestFor: "Home cooks", search: "cast iron skillet 8 inch", amazonDept: K },
  { id: "spice-set", title: "Spice gift set", blurb: "A handful of blends to try in new recipes.", low: 20, high: 40, dept: "kitchen", recipients: ["family", "anyone"], bestFor: "Home cooks", search: "spice gift set", amazonDept: K },
  { id: "milk-frother", title: "Handheld milk frother", blurb: "Cafe-style foam at home.", low: 10, high: 20, dept: "kitchen", recipients: ["anyone", "coworker", "family"], bestFor: "Latte fans", search: "handheld milk frother", amazonDept: K },
  { id: "dutch-oven", title: "Enameled Dutch oven", blurb: "For soups, stews and bread all winter.", low: 50, high: 90, dept: "kitchen", recipients: ["family"], bestFor: "Big family gifts", search: "enameled cast iron dutch oven", amazonDept: K },
  // Cozy clothes
  { id: "cozy-socks", title: "Cozy socks", blurb: "Soft, warm socks in a holiday pattern.", low: 10, high: 20, dept: "apparel", recipients: ["anyone", "coworker", "family", "teen", "kid"], bestFor: "A sure thing for anyone", popular: true, search: "christmas fuzzy socks women men", amazonDept: A },
  { id: "slippers", title: "Warm slippers", blurb: "Memory-foam or fleece-lined slippers.", low: 20, high: 40, dept: "apparel", recipients: ["family", "anyone"], bestFor: "Cold floors", popular: true, search: "memory foam slippers", amazonDept: A },
  { id: "beanie-gloves", title: "Knit hat and gloves", blurb: "A matching set for winter walks.", low: 15, high: 25, dept: "apparel", recipients: ["anyone", "teen", "family"], bestFor: "Winter walks", search: "knit beanie gloves set", amazonDept: A },
  { id: "scarf", title: "Soft winter scarf", blurb: "A warm, simple scarf that goes with everything.", low: 15, high: 30, dept: "apparel", recipients: ["anyone", "family", "coworker"], bestFor: "A classy safe bet", search: "soft winter scarf", amazonDept: A },
  { id: "family-pajamas", title: "Matching holiday pajamas", blurb: "For the Christmas morning photo.", low: 20, high: 45, dept: "apparel", recipients: ["family", "kid"], bestFor: "Family photos", popular: true, search: "matching family christmas pajamas", amazonDept: A },
  { id: "ugly-sweater", title: "Ugly holiday sweater", blurb: "The party favorite, the louder the better.", low: 25, high: 40, dept: "apparel", recipients: ["anyone", "coworker", "teen"], bestFor: "Office parties", popular: true, search: "ugly christmas sweater", amazonDept: A },
  { id: "plush-robe", title: "Plush robe", blurb: "A soft robe for slow weekend mornings.", low: 30, high: 50, dept: "apparel", recipients: ["family"], bestFor: "Someone who deserves a rest", search: "plush fleece robe", amazonDept: A },
  { id: "touch-gloves", title: "Touchscreen gloves", blurb: "Text without taking them off.", low: 10, high: 20, dept: "apparel", recipients: ["teen", "coworker", "anyone"], bestFor: "Phone in hand", search: "touchscreen winter gloves", amazonDept: A },
  // Home
  { id: "throw-blanket", title: "Sherpa throw blanket", blurb: "Big, soft and made for the couch.", low: 20, high: 40, dept: "home", recipients: ["anyone", "family", "teen"], bestFor: "Movie nights", popular: true, search: "sherpa fleece throw blanket", amazonDept: H },
  { id: "candle", title: "Scented candle", blurb: "Pine, cinnamon or vanilla for the season.", low: 12, high: 25, dept: "home", recipients: ["anyone", "coworker", "family"], bestFor: "Easy office swap", popular: true, search: "christmas scented candle", amazonDept: H },
  { id: "string-lights", title: "Fairy string lights", blurb: "Warm little lights for a room or a jar.", low: 10, high: 20, dept: "home", recipients: ["teen", "anyone", "family"], bestFor: "Dorm rooms and shelves", search: "fairy string lights battery", amazonDept: H },
  { id: "photo-frame", title: "Picture frame", blurb: "Add a favorite photo from this year.", low: 12, high: 25, dept: "home", recipients: ["family", "anyone"], bestFor: "Grandparents", search: "picture frame 5x7", amazonDept: H },
  { id: "digital-frame", title: "Digital photo frame", blurb: "The family can send photos to it from far away.", low: 50, high: 100, dept: "home", recipients: ["family"], bestFor: "Grandparents far away", popular: true, search: "wifi digital picture frame", amazonDept: H },
  { id: "succulent", title: "Little succulent planter", blurb: "Easy to keep alive on a desk or sill.", low: 12, high: 25, dept: "home", recipients: ["coworker", "anyone"], bestFor: "Desks and windowsills", search: "succulent planter gift", amazonDept: H },
  { id: "diffuser", title: "Essential oil diffuser", blurb: "A calm mist with a soft glow.", low: 20, high: 35, dept: "home", recipients: ["anyone", "coworker", "family"], bestFor: "Winding down", search: "essential oil diffuser", amazonDept: H },
  { id: "heated-throw", title: "Heated throw blanket", blurb: "Warm in seconds on chilly nights.", low: 40, high: 70, dept: "home", recipients: ["family"], bestFor: "People who are always cold", popular: true, search: "heated throw blanket", amazonDept: H },
  { id: "ornament", title: "Personalized ornament", blurb: "A name or a year on the tree for good.", low: 10, high: 20, dept: "home", recipients: ["family", "kid", "anyone"], bestFor: "Keepsakes", search: "personalized christmas ornament", amazonDept: H },
  // Toys & games
  { id: "card-game", title: "Party card game", blurb: "Quick to learn, good for a crowd.", low: 15, high: 25, dept: "toys", recipients: ["anyone", "teen", "family", "coworker"], bestFor: "Game night", popular: true, search: "party card game for adults and family", amazonDept: T },
  { id: "jigsaw", title: "1000-piece jigsaw puzzle", blurb: "A winter scene for long evenings.", low: 15, high: 25, dept: "toys", recipients: ["family", "anyone"], bestFor: "Slow afternoons", popular: true, search: "1000 piece jigsaw puzzle winter", amazonDept: T },
  { id: "family-board-game", title: "Family board game", blurb: "One everyone from 8 to 80 can play.", low: 20, high: 35, dept: "toys", recipients: ["family", "kid"], bestFor: "The whole family", search: "family board game", amazonDept: T },
  { id: "building-set", title: "Building brick set", blurb: "A small set to build on Christmas morning.", low: 15, high: 50, dept: "toys", recipients: ["kid", "teen"], bestFor: "Builders", popular: true, search: "building brick set kids", amazonDept: T },
  { id: "art-kit", title: "Kids' art kit", blurb: "Markers, crayons and paper in one case.", low: 15, high: 30, dept: "toys", recipients: ["kid"], bestFor: "Little artists", search: "kids art set case", amazonDept: T },
  { id: "plush", title: "Holiday plush toy", blurb: "A soft friend for the season.", low: 10, high: 20, dept: "toys", recipients: ["kid"], bestFor: "Little ones", search: "christmas plush toy", amazonDept: T },
  { id: "stem-kit", title: "Science kit", blurb: "Hands-on experiments for curious kids.", low: 20, high: 40, dept: "toys", recipients: ["kid", "teen"], bestFor: "Curious minds", search: "science kit for kids", amazonDept: T },
  { id: "fidget-puzzle", title: "Brain-teaser puzzles", blurb: "Metal or wooden puzzles to fiddle with.", low: 10, high: 20, dept: "toys", recipients: ["teen", "coworker", "anyone"], bestFor: "Puzzle fans", search: "brain teaser puzzles set", amazonDept: T },
  // Treats (v6.10)
  { id: "cookie-tin", title: "Butter cookie tin", blurb: "A classic blue tin of crisp butter cookies.", low: 10, high: 20, dept: "treats", recipients: ["anyone", "coworker", "family"], bestFor: "A sweet, easy win", popular: true, search: "danish butter cookies tin", amazonDept: G },
  { id: "chocolate-box", title: "Chocolate gift box", blurb: "An assortment of truffles to share or not.", low: 15, high: 30, dept: "treats", recipients: ["anyone", "coworker", "family"], bestFor: "Chocolate lovers", popular: true, search: "chocolate truffle gift box", amazonDept: G },
  { id: "popcorn-tin", title: "Gourmet popcorn tin", blurb: "Caramel, cheddar and kettle corn in one tin.", low: 20, high: 40, dept: "treats", recipients: ["family", "coworker", "anyone"], bestFor: "Office sharing", search: "gourmet popcorn tin", amazonDept: G },
  { id: "hot-sauce", title: "Hot sauce sampler", blurb: "A few small bottles from mild to wild.", low: 20, high: 35, dept: "treats", recipients: ["anyone", "coworker", "teen"], bestFor: "People who like it spicy", search: "hot sauce gift set", amazonDept: G },
  { id: "coffee-sampler", title: "Coffee sampler", blurb: "Small bags of beans from around the world.", low: 20, high: 35, dept: "treats", recipients: ["anyone", "coworker", "family"], bestFor: "Coffee lovers", search: "coffee sampler gift set", amazonDept: G },
  { id: "peppermint-bark", title: "Peppermint bark", blurb: "Layers of chocolate and crushed candy cane.", low: 12, high: 25, dept: "treats", recipients: ["anyone", "family", "coworker", "kid"], bestFor: "Holiday sweet tooth", search: "peppermint bark gift", amazonDept: G },
  // Self-care (v6.10)
  { id: "bath-set", title: "Bath and body gift set", blurb: "Bath salts, lotion and a fizzy bath bomb.", low: 15, high: 30, dept: "selfcare", recipients: ["anyone", "family", "coworker", "teen"], bestFor: "A night off", popular: true, search: "bath and body gift set", amazonDept: B },
  { id: "sleep-mask", title: "Silk sleep mask", blurb: "Soft, light and kind to tired eyes.", low: 10, high: 20, dept: "selfcare", recipients: ["anyone", "coworker", "family"], bestFor: "Light sleepers", search: "silk sleep mask", amazonDept: B },
  { id: "hand-cream", title: "Hand cream trio", blurb: "Three rich creams for dry winter hands.", low: 12, high: 25, dept: "selfcare", recipients: ["anyone", "coworker", "family"], bestFor: "Easy office swap", search: "hand cream gift set", amazonDept: B },
  { id: "neck-massager", title: "Neck and shoulder massager", blurb: "Gentle heat and kneading after a long day.", low: 30, high: 50, dept: "selfcare", recipients: ["family", "anyone"], bestFor: "Desk workers", search: "neck shoulder massager with heat", amazonDept: B },
  // Gadgets (v6.10)
  { id: "power-bank", title: "Portable phone charger", blurb: "A slim battery for long days out.", low: 20, high: 35, dept: "gadgets", recipients: ["anyone", "teen", "coworker", "family"], bestFor: "People on the go", popular: true, search: "slim portable charger power bank", amazonDept: E },
  { id: "mini-speaker", title: "Mini Bluetooth speaker", blurb: "Small, loud and splash-proof.", low: 25, high: 50, dept: "gadgets", recipients: ["teen", "anyone", "family"], bestFor: "Music in any room", search: "mini bluetooth speaker waterproof", amazonDept: E },
  { id: "phone-stand", title: "Phone stand", blurb: "Holds a phone up for calls and recipes.", low: 10, high: 20, dept: "gadgets", recipients: ["coworker", "anyone", "family"], bestFor: "Video calls", search: "adjustable phone stand desk", amazonDept: E },
  { id: "book-light", title: "Clip-on book light", blurb: "A warm light for reading in bed.", low: 10, high: 20, dept: "gadgets", recipients: ["anyone", "family", "teen", "kid"], bestFor: "Bedtime readers", search: "clip on book light rechargeable", amazonDept: E },
  { id: "wireless-charger", title: "Wireless charging pad", blurb: "Set the phone down and it charges.", low: 15, high: 30, dept: "gadgets", recipients: ["anyone", "coworker", "teen"], bestFor: "Nightstands and desks", search: "wireless charging pad", amazonDept: E },
  { id: "rc-car", title: "Remote control car", blurb: "Fast, sturdy and fun indoors or out.", low: 25, high: 50, dept: "toys", recipients: ["kid"], bestFor: "Kids with energy to spare", search: "remote control car kids", amazonDept: T, ages: ["6-8", "9-12"] },
  // v6.12: a wider catalog (pictures for these are simple illustrations of the kind of gift)
  { id: "waffle-maker", title: "Mini waffle maker", blurb: "Small, quick waffles for weekend mornings.", low: 10, high: 20, dept: "kitchen", recipients: ["family","anyone","teen"], bestFor: "Breakfast fans", search: "mini waffle maker", amazonDept: K },
  { id: "cheese-board", title: "Cheese board and knives", blurb: "A wooden board with a small knife set.", low: 20, high: 40, dept: "kitchen", recipients: ["family","anyone"], bestFor: "Hosts who love a spread", search: "cheese board knife set", amazonDept: K },
  { id: "french-press", title: "French press", blurb: "Rich coffee with no paper filters.", low: 20, high: 35, dept: "kitchen", recipients: ["anyone","coworker","family"], bestFor: "Coffee lovers", search: "french press coffee maker", amazonDept: K },
  { id: "apron", title: "Kitchen apron", blurb: "A sturdy apron with a pocket or two.", low: 12, high: 25, dept: "kitchen", recipients: ["family","anyone"], bestFor: "Home cooks", search: "kitchen apron with pockets", amazonDept: K },
  { id: "salt-pepper", title: "Salt and pepper grinders", blurb: "A matching pair for the table.", low: 15, high: 30, dept: "kitchen", recipients: ["family","anyone"], bestFor: "New homes", search: "salt and pepper grinder set", amazonDept: K },
  { id: "baking-mat", title: "Silicone baking mats", blurb: "Non-stick mats for cookies, reused for years.", low: 10, high: 18, dept: "kitchen", recipients: ["family","anyone"], bestFor: "Holiday bakers", search: "silicone baking mat set", amazonDept: K },
  { id: "cocktail-kit", title: "Cocktail shaker set", blurb: "A shaker, jigger and strainer.", low: 20, high: 40, dept: "kitchen", recipients: ["anyone","family"], bestFor: "Weekend hosts", search: "cocktail shaker set", amazonDept: K },
  { id: "water-bottle", title: "Insulated water bottle", blurb: "Cold all day, hot for hours.", low: 20, high: 40, dept: "kitchen", recipients: ["anyone","teen","coworker","kid"], bestFor: "Gym and school", search: "insulated water bottle", amazonDept: K, ages: ["6-8","9-12","teen","adult"] },
  { id: "kids-baking", title: "Kids' baking set", blurb: "Real tools sized for small hands.", low: 15, high: 30, dept: "kitchen", recipients: ["kid","family"], bestFor: "Little bakers", search: "kids baking set real", amazonDept: K, ages: ["3-5","6-8","9-12"] },
  { id: "pasta-maker", title: "Pasta maker", blurb: "Roll and cut fresh pasta at home.", low: 35, high: 60, dept: "kitchen", recipients: ["family"], bestFor: "Weekend projects", search: "manual pasta maker", amazonDept: K },
  { id: "knife", title: "Chef's knife", blurb: "One good knife makes cooking easier.", low: 30, high: 60, dept: "kitchen", recipients: ["family","anyone"], bestFor: "Serious home cooks", search: "chef knife 8 inch", amazonDept: K },
  { id: "cheese-sampler", title: "Cheese and cracker box", blurb: "A sampler to share at home.", low: 25, high: 45, dept: "treats", recipients: ["family","anyone"], bestFor: "Snack lovers", search: "cheese and cracker gift box", amazonDept: G },
  { id: "candy-cane-jar", title: "Candy jar", blurb: "A jar of old-fashioned holiday candy.", low: 10, high: 20, dept: "treats", recipients: ["anyone","kid","coworker","family"], bestFor: "Sweet tooth", search: "christmas candy jar gift", amazonDept: G, ages: ["3-5","6-8","9-12","teen","adult"] },
  { id: "nut-tin", title: "Roasted nut tin", blurb: "Mixed nuts in a reusable tin.", low: 15, high: 30, dept: "treats", recipients: ["anyone","coworker","family"], bestFor: "Office snacking", search: "holiday mixed nuts gift tin", amazonDept: G },
  { id: "maple-syrup", title: "Maple syrup gift set", blurb: "Pure maple syrup, a breakfast treat.", low: 15, high: 30, dept: "treats", recipients: ["family","anyone"], bestFor: "Pancake mornings", search: "maple syrup gift set", amazonDept: G },
  { id: "honey-set", title: "Honey sampler", blurb: "Several honeys to taste side by side.", low: 15, high: 30, dept: "treats", recipients: ["family","anyone","coworker"], bestFor: "Tea drinkers", search: "honey sampler gift set", amazonDept: G },
  { id: "fudge", title: "Fudge box", blurb: "Rich squares of classic fudge.", low: 15, high: 25, dept: "treats", recipients: ["anyone","coworker","family"], bestFor: "Sweet tooth", search: "fudge gift box", amazonDept: G },
  { id: "snack-box", title: "Snack variety box", blurb: "A big box of chips, cookies and bars.", low: 20, high: 35, dept: "treats", recipients: ["teen","kid","family","anyone"], bestFor: "Teens and dorms", search: "snack variety box", amazonDept: G, ages: ["6-8","9-12","teen","adult"] },
  { id: "gingerbread-kit", title: "Gingerbread house kit", blurb: "Build and decorate a gingerbread house.", low: 12, high: 25, dept: "treats", recipients: ["family","kid"], bestFor: "A family afternoon", search: "gingerbread house kit", amazonDept: G, ages: ["3-5","6-8","9-12","teen","adult"] },
  { id: "fleece-hoodie", title: "Fleece hoodie", blurb: "Soft, warm and worn every day.", low: 25, high: 45, dept: "apparel", recipients: ["teen","family","anyone"], bestFor: "Teens and lounging", search: "fleece hoodie", amazonDept: A, ages: ["teen","adult"] },
  { id: "sherpa-blanket-hoodie", title: "Wearable blanket hoodie", blurb: "A huge cozy hoodie that's half blanket.", low: 25, high: 45, dept: "apparel", recipients: ["teen","kid","family"], bestFor: "Movie nights", search: "wearable blanket hoodie", amazonDept: A, ages: ["6-8","9-12","teen","adult"] },
  { id: "kids-pajamas", title: "Kids' holiday pajamas", blurb: "Matching-style pajamas for little ones.", low: 15, high: 25, dept: "apparel", recipients: ["kid","family"], bestFor: "Christmas morning photos", search: "kids christmas pajamas", amazonDept: A, ages: ["0-2","3-5","6-8","9-12"] },
  { id: "wool-socks", title: "Wool hiking socks", blurb: "Warm, tough socks for cold days.", low: 15, high: 25, dept: "apparel", recipients: ["anyone","family","coworker"], bestFor: "Outdoor people", search: "merino wool hiking socks", amazonDept: A },
  { id: "earmuffs", title: "Earmuffs", blurb: "Warm ears without hat hair.", low: 10, high: 20, dept: "apparel", recipients: ["anyone","teen","kid"], bestFor: "Snowy commutes", search: "winter earmuffs", amazonDept: A, ages: ["6-8","9-12","teen","adult"] },
  { id: "mittens-kids", title: "Kids' snow mittens", blurb: "Waterproof mittens for snowball season.", low: 12, high: 20, dept: "apparel", recipients: ["kid"], bestFor: "Snow days", search: "kids waterproof mittens", amazonDept: A, ages: ["3-5","6-8","9-12"] },
  { id: "baby-booties", title: "Baby booties", blurb: "Soft booties that stay on.", low: 10, high: 20, dept: "apparel", recipients: ["kid","family"], bestFor: "New babies", search: "baby booties", amazonDept: A, ages: ["0-2"] },
  { id: "rain-jacket", title: "Packable rain jacket", blurb: "Folds into its own pocket.", low: 30, high: 60, dept: "apparel", recipients: ["family","teen","anyone"], bestFor: "Rainy climates", search: "packable rain jacket", amazonDept: A, ages: ["teen","adult"] },
  { id: "cozy-candle-set", title: "Candle trio", blurb: "Three small seasonal scents.", low: 15, high: 25, dept: "home", recipients: ["anyone","coworker","family"], bestFor: "An easy swap", search: "candle gift set", amazonDept: H },
  { id: "plant-kit", title: "Herb garden kit", blurb: "Grow basil and mint on a windowsill.", low: 15, high: 30, dept: "home", recipients: ["anyone","family","coworker"], bestFor: "Green thumbs", search: "indoor herb garden kit", amazonDept: H },
  { id: "coasters", title: "Stone coasters", blurb: "A set of four for the coffee table.", low: 12, high: 25, dept: "home", recipients: ["anyone","coworker","family"], bestFor: "New apartments", search: "stone coasters set", amazonDept: H },
  { id: "night-light", title: "Starry night light", blurb: "Projects soft stars on the ceiling.", low: 15, high: 30, dept: "home", recipients: ["kid","family"], bestFor: "Bedtime", search: "star projector night light kids", amazonDept: H, ages: ["0-2","3-5","6-8","9-12"] },
  { id: "photo-book", title: "Photo book", blurb: "A printed book of the year's photos.", low: 20, high: 50, dept: "home", recipients: ["family"], bestFor: "Grandparents", search: "photo book gift", amazonDept: H },
  { id: "doormat", title: "Welcome doormat", blurb: "A cheerful mat for the front door.", low: 15, high: 30, dept: "home", recipients: ["family","anyone"], bestFor: "New homeowners", search: "welcome door mat", amazonDept: H },
  { id: "bird-feeder", title: "Bird feeder", blurb: "Winter visitors at the window.", low: 15, high: 35, dept: "home", recipients: ["family","anyone"], bestFor: "Grandparents", search: "window bird feeder", amazonDept: H },
  { id: "weighted-blanket", title: "Weighted blanket", blurb: "A heavy, calming blanket for sleep.", low: 40, high: 80, dept: "home", recipients: ["family","teen"], bestFor: "Restless sleepers", search: "weighted blanket", amazonDept: H, ages: ["teen","adult"] },
  { id: "umbrella", title: "Compact umbrella", blurb: "Fits in a bag; opens with one button.", low: 15, high: 30, dept: "home", recipients: ["anyone","coworker","teen"], bestFor: "Commuters", search: "compact travel umbrella", amazonDept: H },
  { id: "tabletop-tree", title: "Tabletop Christmas tree", blurb: "A small lit tree for a desk or shelf.", low: 20, high: 40, dept: "home", recipients: ["anyone","coworker","family"], bestFor: "Small spaces", search: "tabletop christmas tree lights", amazonDept: H },
  { id: "party-game", title: "Party card game", blurb: "Quick, loud fun for a group.", low: 15, high: 25, dept: "toys", recipients: ["teen","family","anyone"], bestFor: "Game nights", search: "party card game adults", amazonDept: T, ages: ["teen","adult"] },
  { id: "trivia", title: "Trivia game", blurb: "Questions for the whole family.", low: 15, high: 30, dept: "toys", recipients: ["family","teen","anyone"], bestFor: "Family nights", search: "family trivia game", amazonDept: T, ages: ["9-12","teen","adult"] },
  { id: "chess", title: "Chess set", blurb: "A folding board with all the pieces.", low: 15, high: 35, dept: "toys", recipients: ["family","teen","kid","anyone"], bestFor: "Thinkers", search: "folding chess set", amazonDept: T, ages: ["6-8","9-12","teen","adult"] },
  { id: "puzzle-1000", title: "1000-piece puzzle", blurb: "A big winter puzzle for the table.", low: 15, high: 25, dept: "toys", recipients: ["family","anyone"], bestFor: "Slow afternoons", search: "1000 piece puzzle winter", amazonDept: T, ages: ["teen","adult"] },
  { id: "play-dough", title: "Play dough set", blurb: "Bright colors and cutting tools.", low: 10, high: 20, dept: "toys", recipients: ["kid"], bestFor: "Preschoolers", search: "play dough set kids", amazonDept: T, ages: ["3-5","6-8"] },
  { id: "wooden-blocks", title: "Wooden blocks", blurb: "A classic set for building.", low: 20, high: 40, dept: "toys", recipients: ["kid"], bestFor: "Toddlers", search: "wooden building blocks toddler", amazonDept: T, ages: ["0-2","3-5"] },
  { id: "stacking-toy", title: "Stacking toy", blurb: "Rings or cups to stack and sort.", low: 10, high: 20, dept: "toys", recipients: ["kid"], bestFor: "Babies", search: "baby stacking toy", amazonDept: T, ages: ["0-2"] },
  { id: "picture-books", title: "Picture book set", blurb: "A few bedtime favorites.", low: 15, high: 30, dept: "toys", recipients: ["kid","family"], bestFor: "Bedtime stories", search: "picture book set toddlers", amazonDept: BK, ages: ["0-2","3-5","6-8"] },
  { id: "dollhouse", title: "Dollhouse", blurb: "Rooms, furniture and little people.", low: 40, high: 90, dept: "toys", recipients: ["kid"], bestFor: "Pretend play", search: "wooden dollhouse kids", amazonDept: T, ages: ["3-5","6-8"] },
  { id: "marble-run", title: "Marble run", blurb: "Build tracks and watch marbles race.", low: 25, high: 45, dept: "toys", recipients: ["kid","family"], bestFor: "Builders", search: "marble run kids", amazonDept: T, ages: ["6-8","9-12"] },
  { id: "science-kit", title: "Crystal growing kit", blurb: "Grow your own crystals in a week.", low: 15, high: 25, dept: "toys", recipients: ["kid"], bestFor: "Curious kids", search: "crystal growing kit", amazonDept: T, ages: ["6-8","9-12"] },
  { id: "drawing-tablet", title: "Drawing tablet for kids", blurb: "An LCD pad to doodle and erase.", low: 10, high: 20, dept: "toys", recipients: ["kid"], bestFor: "Car rides", search: "lcd writing tablet kids", amazonDept: T, ages: ["3-5","6-8","9-12"] },
  { id: "sled", title: "Snow sled", blurb: "Fast fun on the first snowy day.", low: 20, high: 45, dept: "toys", recipients: ["kid","family","teen"], bestFor: "Snow days", search: "snow sled kids", amazonDept: SP, ages: ["3-5","6-8","9-12","teen"] },
  { id: "scooter", title: "Kick scooter", blurb: "Folding scooter with light-up wheels.", low: 35, high: 70, dept: "toys", recipients: ["kid"], bestFor: "Active kids", search: "kids scooter light up wheels", amazonDept: SP, ages: ["3-5","6-8","9-12"] },
  { id: "robot-kit", title: "Build-a-robot kit", blurb: "Snap together and code a little robot.", low: 30, high: 60, dept: "toys", recipients: ["kid","teen"], bestFor: "Future engineers", search: "robot building kit kids coding", amazonDept: T, ages: ["9-12","teen"] },
  { id: "magnet-tiles", title: "Magnetic tiles", blurb: "Click together into towers and shapes.", low: 30, high: 60, dept: "toys", recipients: ["kid"], bestFor: "Builders", search: "magnetic tiles building set", amazonDept: T, ages: ["3-5","6-8"] },
  { id: "bubble-machine", title: "Bubble machine", blurb: "Hundreds of bubbles a minute.", low: 15, high: 25, dept: "toys", recipients: ["kid"], bestFor: "Backyard fun", search: "bubble machine kids", amazonDept: T, ages: ["0-2","3-5","6-8"] },
  { id: "frisbee-set", title: "Outdoor games set", blurb: "Flying disc, ball and cones.", low: 15, high: 30, dept: "toys", recipients: ["kid","teen","family"], bestFor: "Park days", search: "outdoor games set kids", amazonDept: SP, ages: ["6-8","9-12","teen"] },
  { id: "face-masks", title: "Sheet mask set", blurb: "A week of relaxing face masks.", low: 10, high: 20, dept: "selfcare", recipients: ["anyone","teen","coworker"], bestFor: "Pampering", search: "sheet mask variety pack", amazonDept: B, ages: ["teen","adult"] },
  { id: "lip-balm", title: "Lip balm set", blurb: "A few flavors for dry winter lips.", low: 8, high: 15, dept: "selfcare", recipients: ["anyone","teen","coworker","kid"], bestFor: "Stocking stuffers", search: "lip balm gift set", amazonDept: B, ages: ["6-8","9-12","teen","adult"] },
  { id: "shower-steamers", title: "Shower steamers", blurb: "Eucalyptus or lavender for the shower.", low: 12, high: 25, dept: "selfcare", recipients: ["anyone","coworker","family"], bestFor: "A spa morning", search: "shower steamers aromatherapy", amazonDept: B },
  { id: "journal", title: "Guided journal", blurb: "Prompts for a calmer year.", low: 12, high: 25, dept: "selfcare", recipients: ["anyone","teen","coworker"], bestFor: "Reflective types", search: "guided journal", amazonDept: BK, ages: ["teen","adult"] },
  { id: "yoga-mat", title: "Yoga mat", blurb: "Thick, grippy mat for stretching.", low: 20, high: 40, dept: "selfcare", recipients: ["anyone","teen","family"], bestFor: "Morning stretches", search: "yoga mat thick", amazonDept: SP, ages: ["teen","adult"] },
  { id: "heating-pad", title: "Microwave heating pad", blurb: "Warm comfort for sore shoulders.", low: 15, high: 30, dept: "selfcare", recipients: ["family","anyone"], bestFor: "Grandparents", search: "microwavable heating pad", amazonDept: B },
  { id: "foot-soak", title: "Foot soak set", blurb: "Salts and a scrub for tired feet.", low: 15, high: 25, dept: "selfcare", recipients: ["anyone","family","coworker"], bestFor: "Hard-working feet", search: "foot soak gift set", amazonDept: B },
  { id: "earbuds", title: "Wireless earbuds", blurb: "Budget-friendly earbuds with a case.", low: 20, high: 50, dept: "gadgets", recipients: ["teen","anyone","coworker"], bestFor: "Teens and commuters", search: "wireless earbuds", amazonDept: E, ages: ["teen","adult"] },
  { id: "smart-plug", title: "Smart plug", blurb: "Turn lamps on from a phone.", low: 10, high: 25, dept: "gadgets", recipients: ["anyone","coworker","family"], bestFor: "Tech tinkerers", search: "smart plug", amazonDept: E },
  { id: "key-finder", title: "Bluetooth tracker", blurb: "Find keys or a bag with a phone.", low: 20, high: 35, dept: "gadgets", recipients: ["anyone","family","coworker"], bestFor: "People who lose keys", search: "bluetooth key finder tracker", amazonDept: E },
  { id: "instant-camera", title: "Instant camera", blurb: "Prints photos on the spot.", low: 50, high: 90, dept: "gadgets", recipients: ["teen","family"], bestFor: "Teens and parties", search: "instant camera", amazonDept: E, ages: ["9-12","teen","adult"] },
  { id: "kids-headphones", title: "Kids' headphones", blurb: "Volume-limited, comfy and colorful.", low: 15, high: 30, dept: "gadgets", recipients: ["kid"], bestFor: "Road trips", search: "kids headphones volume limited", amazonDept: E, ages: ["3-5","6-8","9-12"] },
  { id: "led-strip", title: "LED light strip", blurb: "Color-changing lights for a room.", low: 15, high: 30, dept: "gadgets", recipients: ["teen","kid"], bestFor: "Bedroom glow-ups", search: "led strip lights bedroom", amazonDept: E, ages: ["9-12","teen"] },
  { id: "usb-hand-warmer", title: "Rechargeable hand warmer", blurb: "Warm hands, then charge a phone.", low: 15, high: 30, dept: "gadgets", recipients: ["anyone","coworker","family","teen"], bestFor: "Cold commutes", search: "rechargeable hand warmer", amazonDept: E },
  { id: "desk-lamp", title: "LED desk lamp", blurb: "Dimmable light for homework or work.", low: 20, high: 40, dept: "gadgets", recipients: ["teen","coworker","anyone"], bestFor: "Desks", search: "led desk lamp dimmable", amazonDept: E, ages: ["9-12","teen","adult"] },
  { id: "walkie-talkies", title: "Walkie-talkies", blurb: "Two radios for backyard missions.", low: 20, high: 35, dept: "gadgets", recipients: ["kid"], bestFor: "Adventurers", search: "walkie talkies kids", amazonDept: E, ages: ["6-8","9-12"] },
];

export function bandOf(idea: Pick<CatalogIdea, "low" | "high">): BudgetBand {
  const mid = (idea.low + idea.high) / 2;
  return mid < 15 ? "under15" : mid < 25 ? "15to25" : mid < 50 ? "25to50" : "50plus";
}

/** "about $15–25" (a typical range, never a live price). */
export function priceBand(idea: Pick<CatalogIdea, "low" | "high">): string {
  return idea.high >= 100 ? "about $" + idea.low + "+" : "about $" + idea.low + "–" + idea.high;
}

/** The band a spending limit falls in (the default filter on a card with a limit). */
export function bandForLimit(limit: number | string | null | undefined): BudgetBand | null {
  const n = limit === null || limit === undefined || limit === "" ? NaN : Number(limit);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n <= 15 ? "under15" : n <= 25 ? "15to25" : n <= 50 ? "25to50" : "50plus";
}

export type CatalogFilter = { band: BudgetBand | "limit" | "all"; recipient: Recipient; limit: number | null };

/**
 * Ideas for a filter, best first: within the limit, popular seasonal picks first,
 * then those that fit the price best (closest to the limit without going over).
 */
export function catalogFor(f: CatalogFilter): CatalogIdea[] {
  const fitsBand = (i: CatalogIdea) => {
    if (f.band === "all") return true;
    if (f.band === "limit") return f.limit === null || i.low <= f.limit;
    const b = BANDS.find((x) => x.id === f.band) as (typeof BANDS)[number];
    const mid = (i.low + i.high) / 2;
    return mid >= b.min && mid < b.max;
  };
  const fitsWho = (i: CatalogIdea) => f.recipient === "anyone" || i.recipients.includes(f.recipient);
  const score = (i: CatalogIdea) => (i.popular ? 100 : 0) + (f.limit ? 50 - Math.min(50, Math.abs(f.limit - i.high)) : 0);
  return CATALOG.filter((i) => fitsBand(i) && fitsWho(i)).sort((a, b) => score(b) - score(a) || a.low - b.low);
}

/** The picture for an idea (an illustration of the kind of gift, never a specific product). */
export function ideaImage(id: string): string {
  // v6.12: newer ideas use a simple illustration of their kind of gift (one per department).
  if (!PHOTO_IDS.has(id)) {
    const dept = CATALOG.find((i) => i.id === id)?.dept ?? "home";
    return "/gifts/kind-" + dept + ".svg";
  }
  return "/gifts/" + id + ".webp";
}

/** Ideas with their own picture in public/gifts (v6.9-v6.11). */
const PHOTO_IDS = new Set(["cocoa-set","holiday-mug","insulated-tumbler","cookie-cutters","pour-over","tea-sampler","cast-iron","spice-set","milk-frother","dutch-oven","cozy-socks","slippers","beanie-gloves","scarf","family-pajamas","ugly-sweater","plush-robe","touch-gloves","throw-blanket","candle","string-lights","photo-frame","digital-frame","succulent","diffuser","heated-throw","ornament","card-game","jigsaw","family-board-game","building-set","art-kit","plush","stem-kit","fidget-puzzle","cookie-tin","chocolate-box","popcorn-tin","hot-sauce","coffee-sampler","peppermint-bark","bath-set","sleep-mask","hand-cream","neck-massager","power-bank","mini-speaker","phone-stand","book-light","wireless-charger","rc-car"]);

/**
 * v6.10 price chips for the gift browser: the party's budget first (the default),
 * then a few simple ranges. An idea fits a range when its typical price (the middle of
 * its low-high range) does, so "Under $25" never shows a $20-35 idea.
 */
export type PriceChip = "limit" | "under15" | "under25" | "25to50" | "all";

export function priceChips(limit: number | null, limitLabel?: string | null): { id: PriceChip; label: string }[] {
  const chips: { id: PriceChip; label: string }[] = [];
  if (limit) chips.push({ id: "limit", label: "Up to " + (limitLabel || "$" + limit) });
  if (!limit || limit > 15) chips.push({ id: "under15", label: "Under $15" });
  if (!limit || limit > 25) chips.push({ id: "under25", label: "Under $25" });
  chips.push({ id: "25to50", label: "$25–50" });
  chips.push({ id: "all", label: "Any price" });
  return chips;
}

export function fitsPrice(idea: Pick<CatalogIdea, "low" | "high">, chip: PriceChip, limit: number | null): boolean {
  if (chip === "all") return true;
  const mid = (idea.low + idea.high) / 2;
  if (chip === "limit") return limit === null || mid <= limit;
  if (chip === "under15") return mid <= 15;
  if (chip === "under25") return mid <= 25;
  return mid >= 25 && mid <= 50;
}

/** Ideas for the browser, best first (popular, then closest to the budget). */
export function browseCatalog(f: { price: PriceChip; dept: CatalogDept | "all"; recipient: Recipient; limit: number | null; age?: AgeBand | "all"; sort?: CatalogSort }): CatalogIdea[] {
  const score = (i: CatalogIdea) => (i.popular ? 100 : 0) + (f.limit ? 50 - Math.min(50, Math.abs(f.limit - i.high)) : 0);
  const mid = (i: CatalogIdea) => (i.low + i.high) / 2;
  const age = f.age ?? "all";
  return CATALOG.filter(
    (i) =>
      fitsPrice(i, f.price, f.limit) &&
      (f.dept === "all" || i.dept === f.dept) &&
      (f.recipient === "anyone" || i.recipients.includes(f.recipient)) &&
      (age === "all" || agesOf(i).includes(age)),
  ).sort((a, b) =>
    f.sort === "low" ? mid(a) - mid(b) || a.low - b.low : f.sort === "high" ? mid(b) - mid(a) || b.high - a.high : score(b) - score(a) || a.low - b.low,
  );
}

export function catalogIdea(id: string | null | undefined): CatalogIdea | null {
  return CATALOG.find((i) => i.id === id) ?? null;
}

/** Default "who for" from the occasion: work-ish cards start on Coworker. */
export function defaultRecipient(category: string | null | undefined): Recipient {
  return category && /office|work/.test(category) ? "coworker" : "anyone";
}
